import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Complaint, Project, EmergencyService, WardBoundaryCollection } from '../../types';
import { api } from '../../services/api';
import { escapeHtml, wardShort } from '../../utils/display';
import { AlertTriangle, RefreshCw, Compass } from 'lucide-react';

interface LiveCivicMapProps {
  /** When set, the map focuses on this ward and only shows its complaints. */
  wardId?: string | null;
  title?: string;
}

type LayerKey = 'wards' | 'complaints' | 'projects' | 'emergency';

const LAYER_LABELS: Record<LayerKey, string> = {
  wards: 'ward boundaries',
  complaints: 'complaints',
  projects: 'projects',
  emergency: 'emergency services',
};

const markerIcon = (color: string, label: string) =>
  L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="background-color:${color};width:26px;height:26px;border-radius:50%;border:2px solid white;box-shadow:0 0 10px ${color};display:flex;align-items:center;justify-content:center;color:white;font-size:11px;font-weight:bold;">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

const popup = (lines: Array<[string, string]>) =>
  `<div style="color:#0f172a;font-family:system-ui;max-width:240px;">${lines
    .map(([style, text]) => `<div style="${style}">${escapeHtml(text)}</div>`)
    .join('')}</div>`;

export const LiveCivicMap: React.FC<LiveCivicMapProps> = ({ wardId, title }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef<string | null>(null);

  const [boundaries, setBoundaries] = useState<WardBoundaryCollection | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyService[]>([]);
  const [failed, setFailed] = useState<LayerKey[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [showComplaints, setShowComplaints] = useState<boolean>(true);
  const [showProjects, setShowProjects] = useState<boolean>(true);
  const [showEmergency, setShowEmergency] = useState<boolean>(true);

  const loadMapData = async () => {
    setIsLoading(true);
    const errors: LayerKey[] = [];
    const guard = <T,>(key: LayerKey, p: Promise<T>, fallback: T) =>
      p.catch(() => {
        errors.push(key);
        return fallback;
      });
    const [b, c, p, e] = await Promise.all([
      guard('wards', api.getWardBoundaries(), null as WardBoundaryCollection | null),
      guard('complaints', api.getComplaints(wardId ? { ward_id: wardId } : {}), [] as Complaint[]),
      guard('projects', api.getProjects(wardId ? { ward_id: wardId } : {}), [] as Project[]),
      guard('emergency', api.getEmergencyServices(), [] as EmergencyService[]),
    ]);
    setBoundaries(b);
    setComplaints(c);
    setProjects(p);
    setEmergencies(e);
    setFailed(errors);
    setIsLoading(false);
  };

  useEffect(() => {
    loadMapData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wardId]);

  // Create the map once; tiles are OpenStreetMap (no API key).
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { zoomControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    overlayRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
      fittedRef.current = null;
    };
  }, []);

  const complaintsWithCoords = complaints.filter((c) => c.latitude !== null && c.longitude !== null);
  const complaintsWithoutCoords = complaints.length - complaintsWithCoords.length;
  const hasBoundaries = !!boundaries && boundaries.features.length > 0;

  // Draw layers.
  useEffect(() => {
    const map = mapRef.current;
    const overlay = overlayRef.current;
    if (!map || !overlay) return;
    overlay.clearLayers();
    const bounds = L.latLngBounds([]);

    if (boundaries) {
      for (const f of boundaries.features) {
        const pending = f.properties.verification_status === 'NEEDS_OFFICIAL_VERIFICATION';
        const focused = !wardId || f.properties.ward_id === wardId;
        const layer = L.geoJSON(f as any, {
          style: {
            color: pending ? '#f59e0b' : '#22d3ee',
            weight: focused ? 2 : 1,
            dashArray: pending ? '6 4' : undefined,
            fillOpacity: focused ? 0.08 : 0.02,
            opacity: focused ? 0.9 : 0.35,
          },
        });
        layer.bindTooltip(
          escapeHtml(`Ward ${f.properties.ward_number}${pending ? ' (pending official verification)' : ''}`),
          { sticky: true }
        );
        layer.bindPopup(
          popup([
            ['font-size:10px;font-weight:bold;color:#0284c7;', `WARD #${f.properties.ward_number}`],
            ['font-size:12px;font-weight:bold;margin-top:2px;', f.properties.name],
            [
              'font-size:11px;color:#475569;margin-top:4px;',
              f.properties.population !== null
                ? `Population (Census 2011): ${f.properties.population.toLocaleString()}`
                : 'Population: Data unavailable',
            ],
            ...(pending ? ([['font-size:10px;font-weight:bold;color:#b45309;margin-top:4px;', 'Pending official verification']] as Array<[string, string]>) : []),
          ])
        );
        layer.addTo(overlay);
        if (focused) bounds.extend(layer.getBounds());
      }
    }

    if (showComplaints) {
      for (const c of complaintsWithCoords) {
        const color = c.status === 'RESOLVED' || c.status === 'CLOSED' ? '#10b981' : '#ef4444';
        L.marker([c.latitude!, c.longitude!], { icon: markerIcon(color, '!') })
          .bindPopup(
            popup([
              ['font-size:10px;font-weight:bold;color:#0284c7;', `${c.tracking_number} • ${wardShort(c.ward_number)}`],
              ['font-size:12px;font-weight:bold;margin-top:2px;', c.title],
              ['font-size:11px;color:#475569;margin:4px 0;', c.address || ''],
              [`font-size:10px;font-weight:bold;color:${color};`, `Status: ${c.status}`],
            ])
          )
          .addTo(overlay);
        if (!hasBoundaries) bounds.extend([c.latitude!, c.longitude!]);
      }
    }

    if (showProjects) {
      for (const p of projects) {
        if (p.latitude == null || p.longitude == null) continue;
        L.marker([p.latitude, p.longitude], { icon: markerIcon('#06b6d4', 'P') })
          .bindPopup(
            popup([
              ['font-size:10px;font-weight:bold;color:#06b6d4;', `${p.code} • ${p.status}`],
              ['font-size:12px;font-weight:bold;margin-top:2px;', p.title],
              ['font-size:11px;color:#475569;margin:4px 0;', `Progress: ${p.progress_pct}%`],
            ])
          )
          .addTo(overlay);
        if (!hasBoundaries) bounds.extend([p.latitude, p.longitude]);
      }
    }

    if (showEmergency) {
      for (const e of emergencies) {
        if (e.latitude == null || e.longitude == null) continue;
        L.marker([e.latitude, e.longitude], { icon: markerIcon('#e11d48', '+') })
          .bindPopup(
            popup([
              ['font-size:10px;font-weight:bold;color:#e11d48;', e.category.toUpperCase()],
              ['font-size:12px;font-weight:bold;margin-top:2px;', e.name],
              ['font-size:12px;font-weight:bold;margin-top:4px;', `Phone: ${e.helpline_number}`],
            ])
          )
          .addTo(overlay);
      }
    }

    // Fit to the real ward bounds (or the data) once per ward selection.
    const fitKey = `${wardId || 'all'}:${hasBoundaries}`;
    if (bounds.isValid() && fittedRef.current !== fitKey) {
      map.fitBounds(bounds, { padding: [16, 16] });
      fittedRef.current = fitKey;
    }
  }, [boundaries, complaints, projects, emergencies, showComplaints, showProjects, showEmergency, wardId]);

  const nothingToShow = !isLoading && !hasBoundaries && complaintsWithCoords.length === 0;

  return (
    <div className="relative rounded-3xl overflow-hidden border border-cyan-500/30 shadow-2xl bg-slate-900 flex flex-col h-[520px]">
      <div className="p-4 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            <Compass className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">{title || 'Ward & Civic Issues Map'}</h4>
            <span className="text-[10px] text-slate-400">
              OpenStreetMap • ward boundaries: VVCMC Ward Formation 2022
              {complaintsWithoutCoords > 0 && ` • ${complaintsWithoutCoords} complaint(s) without GPS not shown`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowComplaints(!showComplaints)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showComplaints ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-slate-800 text-slate-500'}`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Civic Issues ({complaintsWithCoords.length})
          </button>
          <button
            onClick={() => setShowProjects(!showProjects)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showProjects ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-slate-800 text-slate-500'}`}
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            Projects ({projects.length})
          </button>
          <button
            onClick={() => setShowEmergency(!showEmergency)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showEmergency ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-slate-800 text-slate-500'}`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            Emergency ({emergencies.length})
          </button>
          <button onClick={loadMapData} title="Reload map data" className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white">
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {failed.length > 0 && (
        <div className="px-4 py-2 bg-rose-950/70 border-b border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-2 z-10">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Could not load {failed.map((k) => LAYER_LABELS[k]).join(', ')}. The map may be incomplete.
          </span>
          <button onClick={loadMapData} className="px-2 py-0.5 rounded bg-rose-900 hover:bg-rose-800 font-bold">Retry</button>
        </div>
      )}

      <div className="relative w-full flex-1">
        <div ref={mapContainerRef} className="absolute inset-0 z-0" />
        {isLoading && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center gap-2 bg-slate-950/60 text-xs text-cyan-300">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading ward boundaries and map data…
          </div>
        )}
        {nothingToShow && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center bg-slate-950/85 text-xs text-slate-400 text-center p-6">
            No ward boundaries or located complaints are available yet.
          </div>
        )}
      </div>
    </div>
  );
};
