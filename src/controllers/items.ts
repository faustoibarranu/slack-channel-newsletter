import type { ServerClient } from '@/protocols';
import type { Item } from '@/models/Item';
import { listItems, addItem, removeItem } from '@/diplomat/serverClient';

export async function createItemAndReturn(
  data: Record<string, unknown>,
  serverClient: ServerClient,
): Promise<Item> {
  return addItem(data, serverClient);
}

export async function deleteItemAndRefresh(
  id: string,
  serverClient: ServerClient,
): Promise<Item[]> {
  await removeItem(id, serverClient);
  return listItems(serverClient);
}
