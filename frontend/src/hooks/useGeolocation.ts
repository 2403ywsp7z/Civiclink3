import { useState, useCallback } from 'react';

export interface GeoLocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  timestamp: string | null;
  address: string | null;
  landmark: string | null;
  isLoading: boolean;
  error: string | null;
  isPermissionGranted: boolean;
}

export const useGeolocation = () => {
  const [geoState, setGeoState] = useState<GeoLocationState>({
    latitude: 19.0760, // Default Mumbai Central Zone coordinates
    longitude: 72.8777,
    accuracy: null,
    timestamp: null,
    address: 'Central Civic Corridor, Ward 12',
    landmark: 'Opposite Municipal Garden',
    isLoading: false,
    error: null,
    isPermissionGranted: false,
  });

  const requestLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setGeoState((prev) => ({
        ...prev,
        error: 'Geolocation is not supported by your browser.',
        isLoading: false,
      }));
      return;
    }

    setGeoState((prev) => ({ ...prev, isLoading: true, error: null }));

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const timestamp = new Date(pos.timestamp).toISOString();

        // Attempt reverse geocoding via OpenStreetMap Nominatim
        let resolvedAddress = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`
          );
          if (res.ok) {
            const data = await res.json();
            resolvedAddress = data.display_name || resolvedAddress;
          }
        } catch (err) {
          // fallback
        }

        setGeoState({
          latitude,
          longitude,
          accuracy: Math.round(accuracy),
          timestamp,
          address: resolvedAddress,
          landmark: '',
          isLoading: false,
          error: null,
          isPermissionGranted: true,
        });
      },
      (err) => {
        let msg = 'Failed to retrieve GPS location.';
        if (err.code === 1) msg = 'Location permission was denied. You can still set location on the map manually.';
        else if (err.code === 2) msg = 'GPS position unavailable. Please adjust manually.';
        else if (err.code === 3) msg = 'GPS request timed out.';

        setGeoState((prev) => ({
          ...prev,
          isLoading: false,
          error: msg,
          isPermissionGranted: false,
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  const setManualLocation = useCallback((lat: number, lon: number, address?: string, landmark?: string) => {
    setGeoState((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lon,
      address: address || prev.address,
      landmark: landmark !== undefined ? landmark : prev.landmark,
      timestamp: new Date().toISOString(),
      error: null,
    }));
  }, []);

  return {
    ...geoState,
    requestLocation,
    setManualLocation,
  };
};
