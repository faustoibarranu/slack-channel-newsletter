import { useState, useCallback } from 'react';
import { RateLimitError } from '@/infra/httpServerClient';

export interface UseApiResult<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  rateLimited: boolean;
  execute: (...args: unknown[]) => Promise<T | undefined>;
}

export function useApi<T>(
  apiFn: (...args: unknown[]) => Promise<T>,
): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [rateLimited, setRateLimited] = useState(false);

  const execute = useCallback(
    async (...args: unknown[]): Promise<T | undefined> => {
      setLoading(true);
      setError(null);
      setRateLimited(false);

      try {
        const result = await apiFn(...args);
        setData(result);
        return result;
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        setError(e);
        if (e instanceof RateLimitError) setRateLimited(true);
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    [apiFn],
  );

  return { data, loading, error, rateLimited, execute };
}
