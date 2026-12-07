import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Complaint, ComplaintCategory, ComplaintStatus, Project, EmergencyService, WardBoundaryCollection,
} from '../../types';
import { api } from '../../services/api';
import { escapeHtml, wardShort } from '../../utils/display';
import { AlertTriangle, RefreshCw, Compass, X } from 'lucide-react';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';

interface LiveCivicMapProps {
  /** When set, the map is locked to this ward and only fetches/shows its data. */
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

// Selected ward = clear cyan; every other ward stays neutral.
const SELECTED_COLOR = '#19A7CE';
const NEUTRAL_STROKE = '#94A3B8';
const NEUTRAL_FILL = '#CBD5E1';
const PENDING_STROKE = '#D99123';

const STATUS_COLOR: Record<ComplaintStatus, string> = {
  SUBMITTED: '#D64545',
  UNDER_REVIEW: '#D64545',
  VERIFIED_BY_OFFICER: '#D99123',
  APPROVED_BY_NAGAR_SEVAK: '#D99123',
  REOPENED: '#D64545',
  REWORK: '#D64545',
  ASSIGNED: '#D99123',
  IN_PROGRESS: '#D99123',
  WORK_COMPLETED_PENDING_VERIFICATION: '#D99123',
  ON_HOLD: '#64748B',
  REJECTED: '#64748B',
  RESOLVED: '#16865C',
  CLOSED: '#16865C',
};

const STATUS_OPTIONS: ComplaintStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'VERIFIED_BY_OFFICER',
  'ASSIGNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'WORK_COMPLETED_PENDING_VERIFICATION',
  'REWORK',
  'RESOLVED',
  'REOPENED',
  'CLOSED',
  'REJECTED',
];

const CATEGORY_GLYPH: Record<ComplaintCategory, string> = {
  ROADS_POTHOLES: 'RD',
  GARBAGE_WASTE: 'GB',
  STREETLIGHTS: 'SL',
  WATER_LEAKAGE: 'WA',
  DRAINAGE: 'DR',
  SANITATION: 'SN',
  PUBLIC_PROPERTY: 'PP',
  ELECTRICITY: 'EL',
  HEALTH: 'HL',
  OTHER: '!',
};

const CATEGORY_OPTIONS = Object.keys(CATEGORY_GLYPH) as ComplaintCategory[];

const humanize = (value: string) =>
  value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const markerIcon = (color: string, label: string) =>
  L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="background-color:${color};width:28px;height:28px;border-radius:50%;border:2px solid white;box-shadow:0 0 10px ${color};display:flex;align-items:center;justify-content:center;color:white;font-size:${label.length > 1 ? 9 : 12}px;font-weight:bold;">${escapeHtml(label)}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const popup = (lines: Array<[string, string]>) =>
  `<div style="color:#0f172a;font-family:system-ui;max-width:240px;">${lines
    .map(([style, text]) => `<div style="${style}">${escapeHtml(text)}</div>`)
    .join('')}</div>`;

const selectClass =
  'px-2 py-1 rounded-lg text-xs font-semibold bg-card-muted text-fg border border-line outline-none focus:border-primary max-w-[200px]';

export const LiveCivicMap: React.FC<LiveCivicMapProps> = ({ wardId, title }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef<string | null>(null);
  const lastBoundsRef = useRef<L.LatLngBounds | null>(null);

  const [boundaries, setBoundaries] = useState<WardBoundaryCollection | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyService[]>([]);
  const [failed, setFailed] = useState<LayerKey[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [showComplaints, setShowComplaints] = useState<boolean>(true);
  const [showProjects, setShowProjects] = useState<boolean>(true);
  const [showEmergency, setShowEmergency] = useState<boolean>(true);

  const [pickedWardId, setPickedWardId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<ComplaintCategory | 'ALL'>('ALL');

  // A locked ward (prop) always wins over the user's own pick.
  const activeWardId = wardId || pickedWardId;
  const locked = !!wardId;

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

  useAutoRefresh(loadMapData);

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
    // Bars above the map appear/disappear as data loads, which resizes the map. Re-measure
    // and re-centre on the current ward/city so the highlighted ward never drifts off-screen.
    const container = mapContainerRef.current;
    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          map.invalidateSize({ animate: false });
          const b = lastBoundsRef.current;
          if (b && b.isValid()) map.fitBounds(b, { padding: [16, 16], animate: false });
        })
      : null;
    observer?.observe(container);
    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
      fittedRef.current = null;
      lastBoundsRef.current = null;
    };
  }, []);

  // Status/category filters apply to every count and marker on the map.
  const filteredComplaints = useMemo(
    () =>
      complaints.filter(
        (c) =>
          (statusFilter === 'ALL' || c.status === statusFilter) &&
          (categoryFilter === 'ALL' || c.category === categoryFilter),
      ),
    [complaints, statusFilter, categoryFilter],
  );

  // Complaint count per ward, from real records only.
  const countByWard = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of filteredComplaints) m.set(c.ward_id, (m.get(c.ward_id) || 0) + 1);
    return m;
  }, [filteredComplaints]);

  const visibleComplaints = useMemo(
    () => (activeWardId ? filteredComplaints.filter((c) => c.ward_id === activeWardId) : filteredComplaints),
    [filteredComplaints, activeWardId],
  );

  const complaintsWithCoords = visibleComplaints.filter((c) => c.latitude !== null && c.longitude !== null);
  const complaintsWithoutCoords = visibleComplaints.length - complaintsWithCoords.length;
  const hasBoundaries = !!boundaries && boundaries.features.length > 0;

  const sortedWards = useMemo(
    () => [...(boundaries?.features || [])].sort((a, b) => a.properties.ward_number - b.properties.ward_number),
    [boundaries],
  );
  const selectedFeature = activeWardId
    ? boundaries?.features.find((f) => f.properties.ward_id === activeWardId) || null
    : null;

  // Draw layers.
  useEffect(() => {
    const map = mapRef.current;
    const overlay = overlayRef.current;
    if (!map || !overlay) return;
    overlay.clearLayers();
    const bounds = L.latLngBounds([]);

    if (boundaries) {
      let selectedLayer: L.GeoJSON | null = null;
      for (const f of boundaries.features) {
        const id = f.properties.ward_id;
        const pending = f.properties.verification_status === 'NEEDS_OFFICIAL_VERIFICATION';
        const selected = !!activeWardId && id === activeWardId;
        const count = countByWard.get(id) || 0;
        const layer = L.geoJSON(f as any, {
          style: selected
            ? { color: SELECTED_COLOR, weight: 3, fillColor: SELECTED_COLOR, fillOpacity: 0.35, opacity: 1 }
            : {
                color: pending ? PENDING_STROKE : NEUTRAL_STROKE,
                weight: 1,
                dashArray: pending ? '6 4' : undefined,
                fillColor: NEUTRAL_FILL,
                fillOpacity: activeWardId ? 0.04 : 0.1,
                opacity: activeWardId ? 0.5 : 0.9,
              },
        });
        layer.bindTooltip(
          escapeHtml(
            `Ward ${f.properties.ward_number} - ${f.properties.name} • ${count} complaint${count === 1 ? '' : 's'}${pending ? ' (pending official verification)' : ''}`,
          ),
          { sticky: true },
        );
        if (!locked) {
          layer.on('click', () => setPickedWardId((cur) => (cur === id ? null : id)));
        }
        layer.addTo(overlay);
        if (selected) selectedLayer = layer;
        if (!activeWardId || selected) bounds.extend(layer.getBounds());
      }
      // Keep the highlighted ward above the neutral ones.
      if (selectedLayer) selectedLayer.bringToFront();
    }

    if (showComplaints) {
      for (const c of complaintsWithCoords) {
        const color = STATUS_COLOR[c.status] || '#64748B';
        const isRoad = c.category === 'ROADS_POTHOLES';
        L.circle([c.latitude!, c.longitude!], {
          radius: isRoad ? 90 : 60,
          color,
          weight: isRoad ? 3 : 2,
          fillColor: color,
          fillOpacity: isRoad ? 0.28 : 0.18,
          interactive: false,
        }).addTo(overlay);
        L.marker([c.latitude!, c.longitude!], { icon: markerIcon(color, CATEGORY_GLYPH[c.category] || '!') })
          .bindPopup(
            popup([
              ['font-size:10px;font-weight:bold;color:#245B91;', `${c.tracking_number} • ${wardShort(c.ward_number)}`],
              ['font-size:12px;font-weight:bold;margin-top:2px;', c.title],
              ['font-size:11px;color:#475569;margin:4px 0;', c.address || ''],
              ['font-size:10px;color:#475569;', `Category: ${humanize(c.category)}`],
              [`font-size:10px;font-weight:bold;color:${color};`, `Status: ${humanize(c.status)}${c.is_gps_verified ? ' • GPS verified' : ''}`],
            ])
          )
          .addTo(overlay);
        if (!hasBoundaries) bounds.extend([c.latitude!, c.longitude!]);
      }
    }

    if (showProjects) {
      for (const p of projects) {
        if (p.latitude == null || p.longitude == null) continue;
        L.marker([p.latitude, p.longitude], { icon: markerIcon('#245B91', 'P') })
          .bindPopup(
            popup([
              ['font-size:10px;font-weight:bold;color:#245B91;', `${p.code} • ${p.status}`],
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
        if (/\[DEMO\]/i.test(e.name)) continue;
        if (e.latitude == null || e.longitude == null) continue;
        L.marker([e.latitude, e.longitude], { icon: markerIcon('#e11d48', '+') })
          .bindPopup(
            popup([
              ['font-size:10px;font-weight:bold;color:#e11d48;', e.category.toUpperCase()],
              ['font-size:12px;font-weight:bold;margin-top:2px;', e.name],
            ])
          )
          .addTo(overlay);
      }
    }

    // Fit to the selected ward (or the whole city) once per selection.
    const fitKey = `${activeWardId || 'all'}:${hasBoundaries}`;
    if (bounds.isValid()) lastBoundsRef.current = bounds;
    if (bounds.isValid() && fittedRef.current !== fitKey) {
      map.invalidateSize({ animate: false });
      map.fitBounds(bounds, { padding: [16, 16] });
      fittedRef.current = fitKey;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundaries, visibleComplaints, countByWard, projects, emergencies, showComplaints, showProjects, showEmergency, activeWardId, locked]);

  const nothingToShow = !isLoading && !hasBoundaries && complaintsWithCoords.length === 0;
  const selectedCount = activeWardId ? countByWard.get(activeWardId) || 0 : 0;

  return (
    <div className="relative rounded-3xl overflow-hidden border border-primary/30 shadow-2xl bg-card flex flex-col h-[560px]">
      <div className="p-4 bg-page/80 backdrop-blur-md border-b border-line flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-primary/15 text-primary border border-primary/30">
            <Compass className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-xs font-bold text-fg uppercase tracking-wider">{title || 'Ward & Civic Issues Map'}</h4>
            <span className="text-[10px] text-fg-muted">
              OpenStreetMap • ward boundaries: VVCMC Ward Formation 2022
              {complaintsWithoutCoords > 0 && ` • ${complaintsWithoutCoords} complaint(s) without GPS not shown`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowComplaints(!showComplaints)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showComplaints ? 'bg-danger/15 text-danger border border-danger/40' : 'bg-card-muted text-fg-muted'}`}
          >
            <span className="w-2 h-2 rounded-full bg-danger" />
            Civic Issues ({complaintsWithCoords.length})
          </button>
          <button
            onClick={() => setShowProjects(!showProjects)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showProjects ? 'bg-primary/15 text-primary border border-primary/40' : 'bg-card-muted text-fg-muted'}`}
          >
            <span className="w-2 h-2 rounded-full bg-primary" />
            Projects ({projects.length})
          </button>
          <button
            onClick={() => setShowEmergency(!showEmergency)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showEmergency ? 'bg-danger/15 text-danger border border-danger/40' : 'bg-card-muted text-fg-muted'}`}
          >
            <span className="w-2 h-2 rounded-full bg-danger" />
            Emergency ({emergencies.length})
          </button>
          <button onClick={loadMapData} title="Reload map data" className="p-1.5 rounded-lg bg-card-muted text-fg-secondary hover:text-fg">
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters: ward, status, category */}
      <div className="px-4 py-2 bg-page/70 border-b border-line flex flex-wrap items-center gap-2 z-10">
        {!locked && (
          <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Ward
            <select
              aria-label="Select ward"
              value={activeWardId || ''}
              onChange={(e) => setPickedWardId(e.target.value || null)}
              className={selectClass}
            >
              <option value="">All wards</option>
              {sortedWards.map((f) => (
                <option key={f.properties.ward_id} value={f.properties.ward_id}>
                  {`Ward ${f.properties.ward_number} - ${f.properties.name} (${countByWard.get(f.properties.ward_id) || 0})`}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          Status
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ComplaintStatus | 'ALL')}
            className={selectClass}
          >
            <option value="ALL">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{humanize(s)}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          Category
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ComplaintCategory | 'ALL')}
            className={selectClass}
          >
            <option value="ALL">All categories</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>{humanize(c)}</option>
            ))}
          </select>
        </label>
        {(statusFilter !== 'ALL' || categoryFilter !== 'ALL') && (
          <button
            onClick={() => { setStatusFilter('ALL'); setCategoryFilter('ALL'); }}
            className="px-2 py-1 rounded-lg text-[10px] font-bold bg-card-muted text-fg-secondary hover:text-fg"
          >
            Clear filters
          </button>
        )}
        <div className="flex flex-wrap items-center gap-3 ml-auto text-[10px] text-fg-muted">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#D64545' }} />Open</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#D99123' }} />In progress</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#16865C' }} />Resolved</span>
        </div>
      </div>

      {selectedFeature && (
        <div className="px-4 py-2 border-b border-line flex items-center justify-between gap-2 z-10 text-xs" style={{ background: 'rgba(25,167,206,0.12)' }}>
          <span className="text-fg">
            <span className="font-bold" style={{ color: SELECTED_COLOR }}>Ward {selectedFeature.properties.ward_number}</span>
            {' - '}{selectedFeature.properties.name}
            {' • '}<span className="font-bold">{selectedCount}</span> complaint{selectedCount === 1 ? '' : 's'}
            {selectedFeature.properties.population !== null && ` • Population (Census 2011): ${selectedFeature.properties.population.toLocaleString()}`}
            {selectedFeature.properties.verification_status === 'NEEDS_OFFICIAL_VERIFICATION' && ' • Pending official verification'}
          </span>
          {!locked && (
            <button onClick={() => setPickedWardId(null)} className="p-1 rounded hover:bg-card-muted text-fg-secondary" title="Clear selected ward">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {failed.length > 0 && (
        <div className="px-4 py-2 bg-danger/15 border-b border-danger/40 text-xs text-danger flex items-center justify-between gap-2 z-10">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Could not load {failed.map((k) => LAYER_LABELS[k]).join(', ')}. The map may be incomplete.
          </span>
          <button onClick={loadMapData} className="px-2 py-0.5 rounded bg-danger/15 hover:bg-danger/15 font-bold">Retry</button>
        </div>
      )}

      <div className="relative w-full flex-1">
        <div ref={mapContainerRef} className="absolute inset-0 z-0" />
        {isLoading && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center gap-2 bg-page/60 text-xs text-primary">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading ward boundaries and map data…
          </div>
        )}
        {nothingToShow && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center bg-page/85 text-xs text-fg-muted text-center p-6">
            No ward boundaries or located complaints are available yet.
          </div>
        )}
      </div>
    </div>
  );
};
