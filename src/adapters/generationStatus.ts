import type { GenerationStatusResponse } from '@/wire';
import type { GenerationStatus } from '@/models';

export function wireToGenerationStatus(wire: GenerationStatusResponse): GenerationStatus {
  return {
    status: wire.status,
    phase: wire.phase,
    error: wire.error,
  };
}
