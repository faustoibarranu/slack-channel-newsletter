export interface Channel {
  channelId: string;
  channelName: string;
  channelDescription: string;
  promptHints: string;
  createdAt: string;
  editionCount?: number;
  lastGenerated?: string | null;
  latestItemCount?: number;
  latestCategories?: string[];
  latestOpeningNote?: string;
}
