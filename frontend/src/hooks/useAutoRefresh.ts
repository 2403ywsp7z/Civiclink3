import { useEffect, useRef } from 'react';

/** Refresh live data while a dashboard is open, pausing in hidden tabs. */
export function useAutoRefresh(refresh: () => void | Promise<void>, intervalMs = 15000): void {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (!document.hidden) void refreshRef.current();
    };
    const timer = window.setInterval(refreshIfVisible, intervalMs);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [intervalMs]);
}
