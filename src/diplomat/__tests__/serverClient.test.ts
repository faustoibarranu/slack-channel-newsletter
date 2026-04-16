import { describe, it, expect, vi } from 'vitest';
import { listItems, fetchItem, addItem, removeItem } from '../serverClient';
import type { ServerClient } from '@/protocols';
import type { ItemResponse } from '@/wire';

function mockServerClient(overrides: Partial<ServerClient> = {}): ServerClient {
  return {
    getItems: vi.fn().mockResolvedValue([]),
    getItem: vi.fn().mockResolvedValue(null),
    createItem: vi.fn().mockResolvedValue({ id: 'new', created_at: '2026-01-01', updated_at: '2026-01-01' }),
    deleteItem: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('diplomat/serverClient', () => {
  it('listItems fetches and converts wire to model', async () => {
    const wireItems: ItemResponse[] = [
      { id: '1', created_at: '2026-01-01', updated_at: '2026-01-02' },
      { id: '2', created_at: '2026-02-01', updated_at: '2026-02-02' },
    ];
    const sc = mockServerClient({ getItems: vi.fn().mockResolvedValue(wireItems) });

    const result = await listItems(sc);

    expect(result).toEqual([
      { id: '1', createdAt: '2026-01-01', updatedAt: '2026-01-02' },
      { id: '2', createdAt: '2026-02-01', updatedAt: '2026-02-02' },
    ]);
    expect(sc.getItems).toHaveBeenCalledOnce();
  });

  it('fetchItem converts wire to model', async () => {
    const wire: ItemResponse = { id: '5', created_at: '2026-01-01', updated_at: '2026-01-02', name: 'Test' };
    const sc = mockServerClient({ getItem: vi.fn().mockResolvedValue(wire) });

    const result = await fetchItem('5', sc);

    expect(result).toEqual({ id: '5', createdAt: '2026-01-01', updatedAt: '2026-01-02', name: 'Test' });
    expect(sc.getItem).toHaveBeenCalledWith('5', undefined);
  });

  it('fetchItem returns null when not found', async () => {
    const sc = mockServerClient({ getItem: vi.fn().mockResolvedValue(null) });

    const result = await fetchItem('missing', sc);

    expect(result).toBeNull();
  });

  it('addItem converts wire response to model', async () => {
    const wire: ItemResponse = { id: 'x', created_at: '2026-01-01', updated_at: '2026-01-01', title: 'New' };
    const sc = mockServerClient({ createItem: vi.fn().mockResolvedValue(wire) });

    const result = await addItem({ title: 'New' }, sc);

    expect(result).toEqual({ id: 'x', createdAt: '2026-01-01', updatedAt: '2026-01-01', title: 'New' });
    expect(sc.createItem).toHaveBeenCalledWith({ title: 'New' }, undefined);
  });

  it('removeItem delegates to serverClient.deleteItem', async () => {
    const sc = mockServerClient();

    await removeItem('7', sc);

    expect(sc.deleteItem).toHaveBeenCalledWith('7', undefined);
  });
});
