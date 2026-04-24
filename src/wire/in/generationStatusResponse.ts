export interface GenerationStatusResponse {
  status: 'idle' | 'running' | 'complete' | 'error' | 'no_messages';
  phase: string | null;
  error: string | null;
  channel_id?: string;
  started_at?: string;
}
