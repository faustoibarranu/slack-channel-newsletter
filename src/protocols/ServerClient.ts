import type { ItemResponse } from '@/wire';

export interface ServerClient {
  getItems(signal?: AbortSignal): Promise<ItemResponse[]>;
  getItem(id: string, signal?: AbortSignal): Promise<ItemResponse | null>;
  createItem(data: Record<string, unknown>, signal?: AbortSignal): Promise<ItemResponse>;
  deleteItem(id: string, signal?: AbortSignal): Promise<void>;
}
