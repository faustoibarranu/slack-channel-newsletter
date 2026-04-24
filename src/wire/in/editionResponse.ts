export interface EditionResponse {
  channel_id: string;
  edition_number: number;
  generated_at: string;
  item_count: number;
  categories: string[];
  html_content?: string;
  opening_note: string;
  slack_timestamp: string;
}

export interface EditionsListResponse {
  channel: ChannelInEditionsResponse | null;
  editions: Omit<EditionResponse, 'html_content'>[];
}

interface ChannelInEditionsResponse {
  channelId: string;
  channelName: string;
  channelDescription: string;
  promptHints: string;
}
