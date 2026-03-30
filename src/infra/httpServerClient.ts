import { api } from '../config';
import type { ServerClient, Item } from 'protocols';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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

export function createServerClient(): ServerClient {
  return {
    getItems: () => request<Item[]>('/items'),
    getItem: (id) => request<Item | null>(`/items/${id}`),
    createItem: (data) =>
      request<Item>('/items', { method: 'POST', body: JSON.stringify(data) }),
    deleteItem: (id) =>
      request<void>(`/items/${id}`, { method: 'DELETE' }),
  };
}
