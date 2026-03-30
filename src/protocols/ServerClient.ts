export interface Item {
  id: string;
  [key: string]: unknown;
}

export interface ServerClient {
  getItems(): Promise<Item[]>;
  getItem(id: string): Promise<Item | null>;
  createItem(data: Record<string, unknown>): Promise<Item>;
  deleteItem(id: string): Promise<void>;
}
