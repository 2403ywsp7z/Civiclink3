import { useState, useCallback } from 'react';

export interface GeoLocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  timestamp: string | null;
  /** Reverse-geocoded address (OpenStreetMap Nominatim); null if unavailable */
  address: string | null;
  isLoading: boolean;
  error: string | null;
  isPermissionGranted: boolean;
}

const EMPTY_STATE: GeoLocationState = {
  // No default coordinates: a location exists only after the device reports one.
  latitude: null,
  longitude: null,
  accuracy: null,
  timestamp: null,
  address: null,
  isLoading: false,
  error: null,
  isPermissionGranted: false,
};

export const useGeolocation = () => {
  const [geoState, setGeoState] = useState<GeoLocationState>(EMPTY_STATE);

  const requestLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setGeoState((prev) => ({
        ...prev,
        error: 'Geolocation is not supported by your browser. Enter the address manually.',
        isLoading: false,
      }));
      return;
    }

    setGeoState((prev) => ({ ...prev, isLoading: true, error: null }));

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const timestamp = new Date(pos.timestamp).toISOString();

        // Reverse geocoding via OpenStreetMap Nominatim (usage policy:
        // https://operations.osmfoundation.org/policies/nominatim/ - one request per user action).
        let resolvedAddress: string | null = null;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`
          );
          if (res.ok) {
            const data = await res.json();
            resolvedAddress = data.display_name || null;
          }
        } catch {
          resolvedAddress = null; // address lookup is optional; coordinates are still real
        }

        setGeoState({
          latitude,
          longitude,
          accuracy: Math.round(accuracy),
          timestamp,
          address: resolvedAddress,
          isLoading: false,
          error: null,
          isPermissionGranted: true,
        });
      },
      (err) => {
        let msg = 'Failed to retrieve GPS location. Enter the address manually instead.';
        if (err.code === 1) msg = 'Location permission was denied. Enter the address manually instead.';
        else if (err.code === 2) msg = 'GPS position unavailable. Enter the address manually instead.';
        else if (err.code === 3) msg = 'GPS request timed out. Try again or enter the address manually.';

        setGeoState({ ...EMPTY_STATE, error: msg });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  const clearLocation = useCallback(() => setGeoState(EMPTY_STATE), []);

  return {
    ...geoState,
    requestLocation,
    clearLocation,
  };
};
