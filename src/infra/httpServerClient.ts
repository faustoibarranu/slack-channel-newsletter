import { api } from '@/config';
import type { ServerClient } from '@/protocols';
import type { ChannelResponse } from '@/wire/in/channelResponse';
import type { ConfigResponse } from '@/wire/in/configResponse';
import type { EditionResponse, EditionsListResponse } from '@/wire/in/editionResponse';
import type { GenerationStatusResponse } from '@/wire/in/generationStatusResponse';
import type { LoginResponse } from '@/wire/in/loginResponse';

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

const SESSION_TOKEN_KEY = 'admin_token';

let adminToken: string | null = null;

export function setAdminToken(token: string | null): void {
  adminToken = token;
  if (token) {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  }
}

export function getAdminToken(): string | null {
  if (adminToken) return adminToken;
  const stored = sessionStorage.getItem(SESSION_TOKEN_KEY);
  if (stored) adminToken = stored;
  return adminToken;
}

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

async function requestOnce<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(api(path), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as Record<string, string>).error ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json();
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const signal = init?.signal ?? null;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    let retryable = true;
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(init?.headers as Record<string, string>),
      };

      const res = await fetch(api(path), {
        ...init,
        headers,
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

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  try {
    return await request<T>(path, { ...init, headers });
  } catch (err) {
    // If session expired (server restarted), clear stale token and redirect to login
    if (err instanceof Error && err.message.includes('Invalid or expired session')) {
      setAdminToken(null);
      window.location.href = window.location.pathname.replace(/\/admin.*/, '/admin/login');
    }
    throw err;
  }
}

export function createServerClient(): ServerClient {
  return {
    // Public
    getChannels: (signal) => request<ChannelResponse[]>('/channels', { signal }),
    getEditions: (channelId, signal) =>
      request<EditionsListResponse>(`/channels/${channelId}/editions`, { signal }),
    getEdition: (channelId, editionNumber, signal) =>
      request<EditionResponse>(`/channels/${channelId}/editions/${editionNumber}`, { signal }),

    // Admin auth
    adminLogin: (password, signal) =>
      request<LoginResponse>('/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
        signal,
      }),
    adminLogout: (signal) =>
      adminRequest<void>('/admin/logout', { method: 'POST', signal }),

    // Admin config
    getConfig: (signal) => adminRequest<ConfigResponse>('/admin/config', { signal }),
    saveConfig: (data, signal) =>
      adminRequest<ConfigResponse>('/admin/config', {
        method: 'PUT',
        body: JSON.stringify(data),
        signal,
      }),

    // Admin channels
    getAdminChannels: (signal) =>
      adminRequest<ChannelResponse[]>('/admin/channels', { signal }),
    addChannel: (data, signal) =>
      adminRequest<ChannelResponse>('/admin/channels', {
        method: 'POST',
        body: JSON.stringify(data),
        signal,
      }),
    updateChannel: (channelId, data, signal) =>
      adminRequest<ChannelResponse>(`/admin/channels/${channelId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
        signal,
      }),
    deleteChannel: (channelId, signal) =>
      adminRequest<void>(`/admin/channels/${channelId}`, {
        method: 'DELETE',
        signal,
      }),

    // Admin generation
    triggerGeneration: (channelId, signal) =>
      adminRequest<void>(`/admin/channels/${channelId}/generate`, {
        method: 'POST',
        signal,
      }),
    getGenerationStatus: (channelId, signal) => {
      const token = getAdminToken();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      return requestOnce<GenerationStatusResponse>(
        `/admin/channels/${channelId}/generate/status`,
        { signal, headers },
      );
    },

    // Admin database
    exportDatabase: async (signal) => {
      const token = getAdminToken();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(api('/admin/db/export'), { signal, headers });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as Record<string, string>).error ?? `HTTP ${res.status}`);
      }
      return res.blob();
    },
    importDatabase: (data, signal) =>
      adminRequest<{ imported: number }>('/admin/db/import', {
        method: 'POST',
        body: JSON.stringify(data),
        signal,
      }),
  };
}
