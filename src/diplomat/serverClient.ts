import type { ServerClient } from '@/protocols';
import type { Item } from '@/models';
import { wireToItem } from '@/adapters';

export async function listItems(serverClient: ServerClient): Promise<Item[]> {
  const wire = await serverClient.getItems();
  return wire.map(wireToItem);
}

export async function fetchItem(id: string, serverClient: ServerClient): Promise<Item | null> {
  const wire = await serverClient.getItem(id);
  return wire ? wireToItem(wire) : null;
}

export async function addItem(
  data: Record<string, unknown>,
  serverClient: ServerClient,
): Promise<Item> {
  const wire = await serverClient.createItem(data);
  return wireToItem(wire);
}

export async function removeItem(id: string, serverClient: ServerClient): Promise<void> {
  return serverClient.deleteItem(id);
}
