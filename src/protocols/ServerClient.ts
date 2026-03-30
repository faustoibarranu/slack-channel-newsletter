import type { ItemResponse } from '@/wire';

export interface ServerClient {
  getItems(): Promise<ItemResponse[]>;
  getItem(id: string): Promise<ItemResponse | null>;
  createItem(data: Record<string, unknown>): Promise<ItemResponse>;
  deleteItem(id: string): Promise<void>;
}
