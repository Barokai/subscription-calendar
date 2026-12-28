"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads a list from Supabase, or shows the example data in demo mode.
 * `mockData` and `fetchList` must keep their identity between renders, otherwise it loads forever.
 */
export function useLoadedList<T>(
  demoMode: boolean,
  mockData: T[],
  fetchList: () => Promise<T[]>,
  fallbackError: string
) {
  const [items, setItems] = useState<T[]>(demoMode ? mockData : []);
  const [loading, setLoading] = useState(!demoMode);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | undefined>(() => (demoMode ? new Date() : undefined));
  const latestRequest = useRef(0);

  // Start over in the same render when demo mode is switched, so that entries never mix.
  const [previousDemoMode, setPreviousDemoMode] = useState(demoMode);
  if (demoMode !== previousDemoMode) {
    setPreviousDemoMode(demoMode);
    setItems(demoMode ? mockData : []);
    setLoading(!demoMode);
    setError(null);
    setLoadedAt(demoMode ? new Date() : undefined);
  }

  const request = useCallback((): Promise<void> => {
    const id = ++latestRequest.current;
    // An answer that arrives after a newer request or a switch to demo mode is dropped.
    const ifLatest = (apply: () => void) => {
      if (id === latestRequest.current) {
        apply();
        setLoading(false);
        setLoadedAt(new Date());
      }
    };
    return fetchList().then(
      (data) => ifLatest(() => setItems(data)),
      (err) => {
        // The lists show their own text; the details are for development only
        if (process.env.NODE_ENV === "development") { console.error(err); }
        ifLatest(() => setError(fallbackError));
      }
    );
  }, [fetchList, fallbackError]);

  useEffect(() => {
    if (demoMode) {
      latestRequest.current++;
      return;
    }
    void request();
  }, [demoMode, request]);

  const refresh = async (): Promise<void> => {
    if (demoMode) {
      setItems(mockData);
      return;
    }
    setLoading(true);
    setError(null);
    await request();
  };

  return { items, setItems, loading, error, loadedAt, refresh };
}
