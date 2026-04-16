import { api } from '@/config';
import type { ServerClient } from '@/protocols';
import type { ItemResponse } from '@/wire';

export class RateLimitError extends Error {
  retryAfter: number;
  constructor(retryAfter: number) {
    super('Too many requests');
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

const MAX_RETRIES = 5;
const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 30000;
const DEFAULT_RETRY_AFTER_S = 5;

function abortError(signal: AbortSignal): Error {
  return (signal.reason as Error) ?? new DOMException('Aborted', 'AbortError');
}

function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError(signal));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(abortError(signal));
      },
      { once: true },
    );
  });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const signal = init?.signal ?? null;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    let retryable = true;
    try {
      const res = await fetch(api(path), {
        headers: { 'Content-Type': 'application/json' },
        ...init,
      });

      if (res.status === 429) {
        const retryAfter = parseInt(
          res.headers.get('Retry-After') || String(DEFAULT_RETRY_AFTER_S),
          10,
        );
        if (attempt < MAX_RETRIES - 1) {
          await sleep(retryAfter * 1000, signal);
          continue;
        }
        throw new RateLimitError(retryAfter);
      }

      if (res.status >= 500) {
        lastError = new Error(`HTTP ${res.status}`);
        if (attempt < MAX_RETRIES - 1) {
          await sleep(Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS), signal);
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        retryable = false;
        const body = await res.json().catch(() => ({}));
        throw new Error((body as Record<string, string>).error ?? `HTTP ${res.status}`);
      }

      if (res.status === 204) return undefined as unknown as T;
      return res.json();
    } catch (err) {
      if (!retryable) throw err;
      if (err instanceof RateLimitError) throw err;
      if (signal?.aborted) throw err;

      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt >= MAX_RETRIES - 1) break;
      await sleep(Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS), signal);
    }
  }
  throw lastError ?? new Error('Request failed');
}

export function createServerClient(): ServerClient {
  return {
    getItems: (signal) => request<ItemResponse[]>('/items', { signal }),
    getItem: (id, signal) => request<ItemResponse | null>(`/items/${id}`, { signal }),
    createItem: (data, signal) =>
      request<ItemResponse>('/items', {
        method: 'POST',
        body: JSON.stringify(data),
        signal,
      }),
    deleteItem: (id, signal) =>
      request<void>(`/items/${id}`, { method: 'DELETE', signal }),
  };
}
