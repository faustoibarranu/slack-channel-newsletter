export interface GenerationStatus {
  status: 'idle' | 'running' | 'complete' | 'error' | 'no_messages';
  phase: string | null;
  error: string | null;
}
