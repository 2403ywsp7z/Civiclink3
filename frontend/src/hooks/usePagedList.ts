import { useCallback, useEffect, useState } from 'react';
import { api, isAbortError } from '../services/api';

export interface PagedListState<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  isLoading: boolean;
  error: string | null;
  setPage: (page: number) => void;
  reload: () => void;
}

/**
 * Loads one page of a paginated endpoint (limit/offset + X-Total-Count).
 * Each new request aborts the previous one, so fast paging or filter changes
 * never show stale results. Changing `params` returns to page 1.
 */
export function usePagedList<T>(
  endpoint: string,
  params: Record<string, string | undefined> = {},
  pageSize = 20,
  /** When false nothing is fetched (e.g. the tab is not visible). */
  enabled = true,
): PagedListState<T> {
  const paramsKey = JSON.stringify(params);
  // The page is remembered per filter set, so a filter change shows page 1 in
  // the same render (no extra request for the old page with the new filter).
  const queryKey = `${endpoint}|${paramsKey}`;
  const [pageState, setPageState] = useState({ key: queryKey, page: 1 });
  const page = pageState.key === queryKey ? pageState.page : 1;
  const setPage = useCallback((p: number) => setPageState({ key: queryKey, page: p }), [queryKey]);
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    setIsLoading(true);
    setError(null);
    api.withSignal(ctrl.signal)
      .getPage<T>(endpoint, { limit: pageSize, offset: (page - 1) * pageSize }, JSON.parse(paramsKey))
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setIsLoading(false);
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        setItems([]);
        setTotal(0);
        setError(err instanceof Error ? err.message : 'Unknown error');
        setIsLoading(false);
      });
    return () => ctrl.abort();
  }, [endpoint, paramsKey, page, pageSize, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { items, total, page, pageSize, pageCount, isLoading, error, setPage, reload };
}
