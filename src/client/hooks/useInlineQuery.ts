import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

export interface UseInlineQueryOptions<T> {
  /** Value rendered before the first response arrives. */
  initialData: T;
  /** Called only for the latest request; stale failures are ignored. */
  onError?: (error: unknown) => void;
  /** Delay the request (e.g. search-as-you-type). */
  debounceMs?: number;
}

export interface InlineQueryResult<T> {
  data: T;
  /** True only until the first request settles. Use it for the initial skeleton. */
  initialLoading: boolean;
  /** True while a follow-up request is in flight. Keep the previous data mounted. */
  refreshing: boolean;
  /** Re-run the current query without changing filters. */
  reload: () => void;
  /** Replace the cached value locally (e.g. after a successful mutation). */
  setData: (data: T) => void;
}

/**
 * Fetches one data slice and keeps the previous value visible while a filter,
 * search or page change is loading. Only the latest request can update state,
 * so fast typing or rapid filter changes cannot apply an out-of-order response.
 *
 * The surrounding page stays mounted; callers render `initialLoading` in the
 * target region only, and use `refreshing` for a subtle inline indicator.
 */
export function useInlineQuery<T>(
  query: () => Promise<T>,
  deps: ReadonlyArray<unknown>,
  { initialData, onError, debounceMs = 0 }: UseInlineQueryOptions<T>
): InlineQueryResult<T> {
  const [data, setData] = useState<T>(initialData);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const requestId = useRef(0);
  const queryRef = useRef(query);
  const onErrorRef = useRef(onError);
  queryRef.current = query;
  onErrorRef.current = onError;

  useEffect(() => {
    const id = ++requestId.current;
    let cancelled = false;

    const run = async () => {
      setRefreshing(true);
      try {
        const result = await queryRef.current();
        if (cancelled || id !== requestId.current) return;
        setData(result);
      } catch (error) {
        if (cancelled || id !== requestId.current) return;
        onErrorRef.current?.(error);
      } finally {
        if (!cancelled && id === requestId.current) {
          setHasLoaded(true);
          setRefreshing(false);
        }
      }
    };

    if (debounceMs > 0) {
      const timer = setTimeout(run, debounceMs);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [...deps, reloadToken, debounceMs]);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  return {
    data,
    initialLoading: !hasLoaded,
    refreshing,
    reload,
    setData,
  };
}
