export interface ChannelResponse {
  channel_id: string;
  channel_name: string;
  channel_description: string;
  prompt_hints: string;
  created_at: string;
  edition_count?: number;
  last_generated?: string | null;
  latest_item_count?: number;
  latest_categories?: string[];
  latest_opening_note?: string;
}
