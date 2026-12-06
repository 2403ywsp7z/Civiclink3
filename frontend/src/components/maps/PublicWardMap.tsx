import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api } from '../../services/api';
import type { WardBoundaryCollection } from '../../types';
import { LoadErrorBanner } from '../common/LoadErrorBanner';
import { RefreshCw } from 'lucide-react';

export const PublicWardMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [data, setData] = useState<WardBoundaryCollection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const verifiedFeatures = useMemo(
    () => (data?.features || []).filter((feature) => feature.properties.verification_status === 'VERIFIED_NAME_PRESENT'),
    [data],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.getWardBoundaries()
      .then((collection) => { if (active) { setData(collection); setError(null); } })
      .catch(() => { if (active) setError('Ward boundaries could not be loaded. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || verifiedFeatures.length === 0) return;
    const map = L.map(container, { scrollWheelZoom: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    const group = L.geoJSON(verifiedFeatures as any, {
      style: { color: '#087f8c', weight: 2, fillColor: '#18a6b3', fillOpacity: 0.13 },
      onEachFeature: (feature, layer) => {
        const properties = feature.properties as { ward_number?: number; name?: string };
        layer.bindTooltip(`Ward ${properties.ward_number ?? ''} · ${properties.name ?? ''}`);
      },
    });
    group.addTo(map);
    const bounds = group.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
    return () => { map.remove(); };
  }, [verifiedFeatures]);

  return (
    <div>
      {error && <LoadErrorBanner message={error} onRetry={() => { setError(null); setLoading(true); api.getWardBoundaries().then(setData).catch(() => setError('Ward boundaries could not be loaded. Please try again.')).finally(() => setLoading(false)); }} />}
      {loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><RefreshCw className="h-4 w-4 animate-spin" /> Loading ward map…</p>}
      {!loading && !error && verifiedFeatures.length === 0 && <div className="rounded-2xl border border-line bg-card p-6 text-sm text-fg-secondary">Verified ward boundary data is not available yet.</div>}
      <div ref={containerRef} className={`${verifiedFeatures.length ? 'mt-3' : 'hidden'} h-[360px] w-full rounded-2xl border border-line bg-card`} aria-label="Verified municipal ward boundaries" />
      {verifiedFeatures.length > 0 && <p className="mt-2 text-xs text-fg-muted">Ward formation data is from the municipality's published GIS source. Map tiles © OpenStreetMap contributors.</p>}
    </div>
  );
};
