import { useCallback, useEffect, useRef, useState } from 'react';

/** Charge des données asynchrones avec état de chargement, erreur et rafraîchissement. */
export function useLoader<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const call = useRef(0);

  const load = useCallback(async (isRefresh = false) => {
    const id = ++call.current;
    isRefresh ? setRefreshing(true) : setLoading(true);
    try {
      const r = await fn();
      if (id === call.current) {
        setData(r);
        setError(null);
      }
    } catch (e) {
      if (id === call.current) setError(e instanceof Error ? e.message : 'Erreur inconnue');
    } finally {
      if (id === call.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
  }, [load]);

  return { data, setData, error, loading, refreshing, refresh: () => load(true), reload: () => load() };
}
