import type { ServerClient } from '@/protocols';
import type { Item } from '@/models';
import { wireToItem } from '@/adapters';

export async function listItems(
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Item[]> {
  const wire = await serverClient.getItems(signal);
  return wire.map(wireToItem);
}

export async function fetchItem(
  id: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Item | null> {
  const wire = await serverClient.getItem(id, signal);
  return wire ? wireToItem(wire) : null;
}

export async function addItem(
  data: Record<string, unknown>,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Item> {
  const wire = await serverClient.createItem(data, signal);
  return wireToItem(wire);
}

export async function removeItem(
  id: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<void> {
  return serverClient.deleteItem(id, signal);
}
