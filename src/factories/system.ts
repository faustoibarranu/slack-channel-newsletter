import type { System } from '@/system';
import { createServerClient } from '@/infra/httpServerClient';

export function makeSystem(): System {
  const serverClient = createServerClient();
  return { serverClient };
}
