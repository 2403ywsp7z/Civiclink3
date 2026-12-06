import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface Coordinate { latitude: number; longitude: number }
interface ComplaintLocationPickerProps {
  center: Coordinate | null;
  value: Coordinate | null;
  onChange: (coordinate: Coordinate) => void;
}

export const ComplaintLocationPicker: React.FC<ComplaintLocationPickerProps> = ({ center, value, onChange }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !center) return;
    const map = L.map(container).setView([center.latitude, center.longitude], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => onChangeRef.current({ latitude: event.latlng.lat, longitude: event.latlng.lng }));
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
  }, [center?.latitude, center?.longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (markerRef.current) markerRef.current.setLatLng([value.latitude, value.longitude]);
    else markerRef.current = L.marker([value.latitude, value.longitude]).addTo(map);
  }, [value?.latitude, value?.longitude]);

  if (!center) return <p className="rounded-xl border border-line bg-page p-3 text-xs text-fg-muted">Choose a ward with map data or use your device location to open the map.</p>;
  return <div ref={containerRef} className="h-64 w-full rounded-xl border border-line" aria-label="Select the complaint location on the map" />;
};
