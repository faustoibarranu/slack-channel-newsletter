import { useState, useEffect, useRef, useCallback } from 'react';
import { RateLimitError } from '@/infra/httpServerClient';

const MIN_INTERVAL_MS = 3000;
const DEFAULT_INTERVAL_MS = 5000;
const MAX_BACKOFF_MS = 30000;
const DEFAULT_MAX_CONSECUTIVE_ERRORS = 10;

export interface UsePollingOptions<T> {
  fetcher: (signal: AbortSignal) => Promise<T>;
  interval?: number;
  maxConsecutiveErrors?: number;
  enabled?: boolean;
}

export interface UsePollingResult<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
  stopped: boolean;
  consecutiveErrors: number;
  reset: () => void;
}

export function usePolling<T>(options: UsePollingOptions<T>): UsePollingResult<T> {
  const {
    fetcher,
    interval = DEFAULT_INTERVAL_MS,
    maxConsecutiveErrors = DEFAULT_MAX_CONSECUTIVE_ERRORS,
    enabled = true,
  } = options;

  const safeInterval = Math.max(interval, MIN_INTERVAL_MS);

  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [consecutiveErrors, setConsecutiveErrors] = useState(0);

  const errorsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const abortInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    abortInFlight();
    errorsRef.current = 0;
    if (mountedRef.current) {
      setConsecutiveErrors(0);
      setError(null);
      setStopped(false);
    }
  }, [clearTimer, abortInFlight]);

  useEffect(() => {
    mountedRef.current = true;

    if (!enabled) {
      clearTimer();
      abortInFlight();
      return;
    }

    const poll = async () => {
      if (!mountedRef.current) return;

      abortInFlight();
      const controller = new AbortController();
      abortRef.current = controller;

      if (mountedRef.current) setLoading(true);

      try {
        const result = await fetcherRef.current(controller.signal);

        if (!mountedRef.current) return;
        errorsRef.current = 0;
        setConsecutiveErrors(0);
        setData(result);
        setError(null);
        setLoading(false);

        timerRef.current = setTimeout(poll, safeInterval);
      } catch (err) {
        if (!mountedRef.current) return;
        if (controller.signal.aborted) return;

        const e = err instanceof Error ? err : new Error(String(err));
        errorsRef.current += 1;
        const currentErrors = errorsRef.current;
        setConsecutiveErrors(currentErrors);
        setError(e);
        setLoading(false);

        if (currentErrors >= maxConsecutiveErrors) {
          setStopped(true);
          return;
        }

        const backoff = err instanceof RateLimitError
          ? err.retryAfter * 1000
          : Math.min(safeInterval * 2 ** (currentErrors - 1), MAX_BACKOFF_MS);

        timerRef.current = setTimeout(poll, backoff);
      }
    };

    poll();

    return () => {
      mountedRef.current = false;
      clearTimer();
      abortInFlight();
    };
  }, [enabled, safeInterval, maxConsecutiveErrors, clearTimer, abortInFlight]);

  return { data, error, loading, stopped, consecutiveErrors, reset };
}
