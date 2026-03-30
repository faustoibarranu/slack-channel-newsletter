import type { ServerClient, Item } from 'protocols';

export async function listItems(serverClient: ServerClient): Promise<Item[]> {
  return serverClient.getItems();
}

export async function fetchItem(id: string, serverClient: ServerClient): Promise<Item | null> {
  return serverClient.getItem(id);
}

export async function addItem(
  data: Record<string, unknown>,
  serverClient: ServerClient,
): Promise<Item> {
  return serverClient.createItem(data);
}

export async function removeItem(id: string, serverClient: ServerClient): Promise<void> {
  return serverClient.deleteItem(id);
}
