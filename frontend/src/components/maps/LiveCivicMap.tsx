import React, { useEffect, useRef, useState } from 'react';
import { Complaint, Project, EmergencyService, CleaningSchedule } from '../../types';
import { api } from '../../services/api';
import { StatusBadge } from '../common/StatusBadge';
import {
  MapPin, Layers, ShieldAlert, Building2, Trash2,
  PhoneCall, Eye, RefreshCw, Compass
} from 'lucide-react';

interface LiveCivicMapProps {
  centerLat?: number;
  centerLon?: number;
  zoom?: number;
  onSelectComplaint?: (complaint: Complaint) => void;
  onSelectProject?: (project: Project) => void;
}

export const LiveCivicMap: React.FC<LiveCivicMapProps> = ({
  centerLat = 19.0760,
  centerLon = 72.8777,
  zoom = 13,
  onSelectComplaint,
  onSelectProject,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyService[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filter Toggles
  const [showComplaints, setShowComplaints] = useState<boolean>(true);
  const [showProjects, setShowProjects] = useState<boolean>(true);
  const [showEmergency, setShowEmergency] = useState<boolean>(true);

  // Load Data
  const loadMapData = async () => {
    setIsLoading(true);
    try {
      const [c, p, e] = await Promise.all([
        api.getComplaints().catch(() => []),
        api.getProjects().catch(() => []),
        api.getEmergencyServices().catch(() => []),
      ]);
      setComplaints(c);
      setProjects(p);
      setEmergencies(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMapData();
  }, []);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Check if Leaflet (window.L) is available
    const L = (window as any).L;
    if (!L) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLon],
        zoom: zoom,
        zoomControl: true,
      });

      // Standard OpenStreetMap tiles (free, no API key needed)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Clear existing markers
    map.eachLayer((layer: any) => {
      if (layer instanceof L.Marker || layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    // Custom Icon Factory
    const createCustomIcon = (color: string, label: string) => {
      return L.divIcon({
        className: 'custom-div-icon',
        html: `
          <div style="background-color: ${color}; width: 28px; height: 28px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 12px ${color}; display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: bold;">
            ${label}
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
    };

    // Render Complaints Markers
    if (showComplaints) {
      complaints.forEach((c) => {
        if (c.latitude && c.longitude) {
          const color = c.status === 'RESOLVED' ? '#10b981' : '#ef4444';
          const icon = createCustomIcon(color, '⚠️');
          const marker = L.marker([c.latitude, c.longitude], { icon }).addTo(map);

          marker.bindPopup(`
            <div style="color: #0f172a; font-family: system-ui; max-width: 220px;">
              <div style="font-size: 10px; font-weight: bold; color: #0284c7;">${c.tracking_number} • WARD #${c.ward_number || 12}</div>
              <div style="font-size: 12px; font-weight: bold; margin-top: 2px;">${c.title}</div>
              <div style="font-size: 11px; color: #475569; margin: 4px 0;">${c.address || ''}</div>
              <div style="font-size: 10px; font-weight: bold; color: ${color};">Status: ${c.status}</div>
            </div>
          `);
        }
      });
    }

    // Render Project Markers
    if (showProjects) {
      projects.forEach((p) => {
        if (p.latitude && p.longitude) {
          const icon = createCustomIcon('#06b6d4', '🏗️');
          const marker = L.marker([p.latitude, p.longitude], { icon }).addTo(map);

          marker.bindPopup(`
            <div style="color: #0f172a; font-family: system-ui; max-width: 220px;">
              <div style="font-size: 10px; font-weight: bold; color: #06b6d4;">${p.code} • ${p.status}</div>
              <div style="font-size: 12px; font-weight: bold; margin-top: 2px;">${p.title}</div>
              <div style="font-size: 11px; color: #475569; margin: 4px 0;">Progress: <b>${p.progress_pct}%</b></div>
            </div>
          `);
        }
      });
    }

    // Render Emergency Centers
    if (showEmergency) {
      emergencies.forEach((e) => {
        if (e.latitude && e.longitude) {
          const icon = createCustomIcon('#e11d48', '🚑');
          const marker = L.marker([e.latitude, e.longitude], { icon }).addTo(map);

          marker.bindPopup(`
            <div style="color: #0f172a; font-family: system-ui; max-width: 220px;">
              <div style="font-size: 10px; font-weight: bold; color: #e11d48;">${e.category.toUpperCase()}</div>
              <div style="font-size: 12px; font-weight: bold; margin-top: 2px;">${e.name}</div>
              <div style="font-size: 12px; font-weight: bold; color: #0f172a; margin-top: 4px;">📞 ${e.helpline_number}</div>
            </div>
          `);
        }
      });
    }
  }, [complaints, projects, emergencies, showComplaints, showProjects, showEmergency, centerLat, centerLon]);

  return (
    <div className="relative rounded-3xl overflow-hidden border border-cyan-500/30 shadow-2xl bg-slate-900 flex flex-col h-[520px]">
      {/* Top Map Control Bar */}
      <div className="p-4 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            <Compass className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Smart City GIS Telemetry Map
            </h4>
            <span className="text-[10px] text-slate-400">OpenStreetMap Real-time Layers</span>
          </div>
        </div>

        {/* Filter Toggles */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowComplaints(!showComplaints)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showComplaints
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'bg-slate-800 text-slate-500'
              }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Civic Issues ({complaints.length})
          </button>

          <button
            onClick={() => setShowProjects(!showProjects)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showProjects
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
              : 'bg-slate-800 text-slate-500'
              }`}
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            Projects ({projects.length})
          </button>

          <button
            onClick={() => setShowEmergency(!showEmergency)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${showEmergency
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-slate-800 text-slate-500'
              }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Emergency ({emergencies.length})
          </button>

          <button
            onClick={loadMapData}
            title="Refresh map telemetry"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Map Viewport */}
      <div ref={mapContainerRef} className="w-full flex-1 z-0" />
    </div>
  );
};
