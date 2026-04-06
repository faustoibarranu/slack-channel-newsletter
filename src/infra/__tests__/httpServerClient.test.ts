import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createServerClient } from '../httpServerClient';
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
    json: () => Promise.resolve(data),
  });
}

function emptyResponse(status = 204) {
  return Promise.resolve({
    ok: true,
    status,
    json: () => Promise.resolve({}),
  });
}

let client: ServerClient;

beforeEach(() => {
  vi.clearAllMocks();
  client = createServerClient();
});

describe('createServerClient', () => {
  describe('getItems', () => {
    it('fetches items list', async () => {
      const items = [{ id: '1', name: 'A', created_at: '2026-01-01', updated_at: '2026-01-01' }];
      mockFetch.mockReturnValue(jsonResponse(items));

      const result = await client.getItems();

      expect(result).toEqual(items);
      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items', {
        headers: { 'Content-Type': 'application/json' },
      });
    });
  });

  describe('getItem', () => {
    it('fetches single item', async () => {
      const item = { id: '42', name: 'B', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockFetch.mockReturnValue(jsonResponse(item));

      const result = await client.getItem('42');

      expect(result).toEqual(item);
      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items/42', {
        headers: { 'Content-Type': 'application/json' },
      });
    });
  });

  describe('createItem', () => {
    it('posts new item', async () => {
      const created = { id: 'new', name: 'C', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockFetch.mockReturnValue(jsonResponse(created, 201));

      const result = await client.createItem({ name: 'C' });

      expect(result).toEqual(created);
      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items', {
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        body: JSON.stringify({ name: 'C' }),
      });
    });
  });

  describe('deleteItem', () => {
    it('sends DELETE request', async () => {
      mockFetch.mockReturnValue(emptyResponse());

      await client.deleteItem('99');

      expect(mockFetch).toHaveBeenCalledWith('/test-app/api/items/99', {
        headers: { 'Content-Type': 'application/json' },
        method: 'DELETE',
      });
    });
  });

  describe('error handling', () => {
    it('throws on non-ok response with error body', async () => {
      mockFetch.mockReturnValue(
        Promise.resolve({
          ok: false,
          status: 500,
          json: () => Promise.resolve({ error: 'Server error' }),
        }),
      );

      await expect(client.getItems()).rejects.toThrow('Server error');
    });

    it('throws generic message when error body is unparseable', async () => {
      mockFetch.mockReturnValue(
        Promise.resolve({
          ok: false,
          status: 502,
          json: () => Promise.reject(new Error('not json')),
        }),
      );

      await expect(client.getItems()).rejects.toThrow('HTTP 502');
    });
  });
});
