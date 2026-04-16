import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createServerClient, RateLimitError } from '../httpServerClient';
import type { ServerClient } from '@/protocols';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

vi.mock('@/config', () => ({
  BASE_PATH: '/test-app',
  api: (path: string) => `/test-app/api${path}`,
}));

function jsonResponse(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: () => Promise.resolve(data),
  });
}

function emptyResponse(status = 204) {
  return Promise.resolve({
    ok: true,
    status,
    headers: new Headers(),
    json: () => Promise.resolve({}),
  });
}

function errorResponse(status: number, retryAfter?: string) {
  const headers = new Headers();
  if (retryAfter) headers.set('Retry-After', retryAfter);
  return Promise.resolve({
    ok: false,
    status,
    headers,
    json: () => Promise.resolve({ error: `HTTP ${status}` }),
  });
}

let client: ServerClient;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  client = createServerClient();
});

describe('createServerClient', () => {
  describe('getItems', () => {
    it('fetches items list', async () => {
      const items = [{ id: '1', name: 'A', created_at: '2026-01-01', updated_at: '2026-01-01' }];
      mockFetch.mockReturnValue(jsonResponse(items));

      const result = await client.getItems();

      expect(result).toEqual(items);
      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items', expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
      }));
    });
  });

  describe('getItem', () => {
    it('fetches single item', async () => {
      const item = { id: '42', name: 'B', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockFetch.mockReturnValue(jsonResponse(item));

      const result = await client.getItem('42');

      expect(result).toEqual(item);
      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items/42', expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
      }));
    });
  });

  describe('createItem', () => {
    it('posts new item', async () => {
      const created = { id: 'new', name: 'C', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockFetch.mockReturnValue(jsonResponse(created, 201));

      const result = await client.createItem({ name: 'C' });

      expect(result).toEqual(created);
      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items', expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        body: JSON.stringify({ name: 'C' }),
      }));
    });
  });

  describe('deleteItem', () => {
    it('sends DELETE request', async () => {
      mockFetch.mockReturnValue(emptyResponse());

      await client.deleteItem('99');

      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items/99', expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
        method: 'DELETE',
      }));
    });
  });

  describe('error handling', () => {
    it('throws on 4xx response with error body', async () => {
      mockFetch.mockReturnValue(
        Promise.resolve({
          ok: false,
          status: 400,
          headers: new Headers(),
          json: () => Promise.resolve({ error: 'Bad request' }),
        }),
      );

      await expect(client.getItems()).rejects.toThrow('Bad request');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('throws generic message when error body is unparseable', async () => {
      mockFetch.mockReturnValue(
        Promise.resolve({
          ok: false,
          status: 400,
          headers: new Headers(),
          json: () => Promise.reject(new Error('not json')),
        }),
      );

      await expect(client.getItems()).rejects.toThrow('HTTP 400');
    });
  });

  describe('429 retry', () => {
    it('retries on 429 then succeeds', async () => {
      mockFetch
        .mockReturnValueOnce(errorResponse(429, '1'))
        .mockReturnValueOnce(jsonResponse([{ id: '1' }]));

      const result = await client.getItems();

      expect(result).toEqual([{ id: '1' }]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('respects Retry-After header', async () => {
      mockFetch
        .mockReturnValueOnce(errorResponse(429, '2'))
        .mockReturnValueOnce(jsonResponse([]));

      const promise = client.getItems();
      await vi.advanceTimersByTimeAsync(2000);
      await promise;

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('defaults to 5s when Retry-After is missing', async () => {
      const headers = new Headers();
      mockFetch
        .mockReturnValueOnce(
          Promise.resolve({ ok: false, status: 429, headers, json: () => Promise.resolve({}) }),
        )
        .mockReturnValueOnce(jsonResponse([]));

      const promise = client.getItems();
      await vi.advanceTimersByTimeAsync(5000);
      await promise;

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('throws RateLimitError after max retries on persistent 429', async () => {
      for (let i = 0; i < 5; i++) {
        mockFetch.mockReturnValueOnce(errorResponse(429, '1'));
      }

      const promise = client.getItems().catch((e: unknown) => e);
      for (let i = 0; i < 4; i++) {
        await vi.advanceTimersByTimeAsync(1000);
      }

      const err = await promise;
      expect(err).toBeInstanceOf(RateLimitError);
      expect(mockFetch).toHaveBeenCalledTimes(5);
    });
  });

  describe('5xx retry with backoff', () => {
    it('retries on 500 then succeeds', async () => {
      mockFetch
        .mockReturnValueOnce(errorResponse(500))
        .mockReturnValueOnce(jsonResponse([{ id: '1' }]));

      const promise = client.getItems();
      await vi.advanceTimersByTimeAsync(2000);
      const result = await promise;

      expect(result).toEqual([{ id: '1' }]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('throws after max retries on persistent 500', async () => {
      for (let i = 0; i < 5; i++) {
        mockFetch.mockReturnValueOnce(errorResponse(500));
      }

      const promise = client.getItems().catch((e: unknown) => e);
      for (let i = 0; i < 4; i++) {
        await vi.advanceTimersByTimeAsync(30000);
      }

      const err = await promise;
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toBe('HTTP 500');
      expect(mockFetch).toHaveBeenCalledTimes(5);
    });
  });

  describe('network error retry', () => {
    it('retries on network error then succeeds', async () => {
      mockFetch
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockReturnValueOnce(jsonResponse([{ id: '1' }]));

      const promise = client.getItems();
      await vi.advanceTimersByTimeAsync(2000);
      const result = await promise;

      expect(result).toEqual([{ id: '1' }]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('abort signal', () => {
    it('passes signal through to fetch', async () => {
      mockFetch.mockReturnValue(jsonResponse([]));
      const controller = new AbortController();

      await client.getItems(controller.signal);

      expect(mockFetch).toHaveBeenCalledWith(
        '/test-app/api/items',
        expect.objectContaining({ signal: controller.signal }),
      );
    });
  });
});
