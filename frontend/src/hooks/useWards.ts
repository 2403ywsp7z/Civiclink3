import { useEffect, useState } from 'react';
import { api, isAbortError } from '../services/api';
import type { Ward } from '../types';

/** Ward list for filters and forms (cached by the API client; aborted on unmount). */
export function useWards(): { wards: Ward[]; error: string | null } {
  const [wards, setWards] = useState<Ward[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    api.withSignal(ctrl.signal).getWards()
      .then(setWards)
      .catch((e) => { if (!isAbortError(e)) setError(e instanceof Error ? e.message : 'Unknown error'); });
    return () => ctrl.abort();
  }, []);
  return { wards, error };
}
