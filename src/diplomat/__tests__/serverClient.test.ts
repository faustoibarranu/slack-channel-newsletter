import { describe, it, expect, vi } from 'vitest';
import { listItems, fetchItem, addItem, removeItem } from '../serverClient';
import type { ServerClient, Item } from 'protocols';

function mockServerClient(overrides: Partial<ServerClient> = {}): ServerClient {
  return {
    getItems: vi.fn().mockResolvedValue([]),
    getItem: vi.fn().mockResolvedValue(null),
    createItem: vi.fn().mockResolvedValue({ id: 'new' }),
    deleteItem: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('diplomat/serverClient', () => {
  it('listItems delegates to serverClient.getItems', async () => {
    const items: Item[] = [{ id: '1' }, { id: '2' }];
    const sc = mockServerClient({ getItems: vi.fn().mockResolvedValue(items) });

    const result = await listItems(sc);

    expect(result).toEqual(items);
    expect(sc.getItems).toHaveBeenCalledOnce();
  });

  it('fetchItem delegates to serverClient.getItem', async () => {
    const item: Item = { id: '5', name: 'Test' };
    const sc = mockServerClient({ getItem: vi.fn().mockResolvedValue(item) });

    const result = await fetchItem('5', sc);

    expect(result).toEqual(item);
    expect(sc.getItem).toHaveBeenCalledWith('5');
  });

  it('addItem delegates to serverClient.createItem', async () => {
    const created: Item = { id: 'x', title: 'New' };
    const sc = mockServerClient({ createItem: vi.fn().mockResolvedValue(created) });

    const result = await addItem({ title: 'New' }, sc);

    expect(result).toEqual(created);
    expect(sc.createItem).toHaveBeenCalledWith({ title: 'New' });
  });

  it('removeItem delegates to serverClient.deleteItem', async () => {
    const sc = mockServerClient();

    await removeItem('7', sc);

    expect(sc.deleteItem).toHaveBeenCalledWith('7');
  });
});
