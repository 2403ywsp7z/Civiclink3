import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

/**
 * Binds a dashboard's internal section to the URL, so the sidebar, back
 * button and refresh all work. `segments` maps URL segment -> section id;
 * the empty segment ('') is the default section at `base`.
 */
export function useRouteSection<T extends string>(base: string, segments: Record<string, T>) {
  const { section = '' } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const current: T = segments[section] ?? segments[''];

  const setSection = useCallback(
    (next: T) => {
      const seg = Object.keys(segments).find((k) => segments[k] === next) ?? '';
      navigate(seg ? `${base}/${seg}` : base);
    },
    [base, navigate, segments],
  );

  return [current, setSection, section in segments || section === ''] as const;
}
