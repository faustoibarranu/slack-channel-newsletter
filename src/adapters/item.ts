import type { ItemResponse } from '@/wire';
import type { Item } from '@/models';

export function wireToItem(wire: ItemResponse): Item {
  return {
    id: wire.id,
    createdAt: wire.created_at,
    updatedAt: wire.updated_at,
    ...Object.fromEntries(
      Object.entries(wire).filter(
        ([k]) => !['id', 'created_at', 'updated_at'].includes(k),
      ),
    ),
  };
}
