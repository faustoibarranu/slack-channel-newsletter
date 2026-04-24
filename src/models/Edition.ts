export interface Edition {
  channelId: string;
  editionNumber: number;
  generatedAt: string;
  itemCount: number;
  categories: string[];
  htmlContent?: string;
  openingNote: string;
  slackTimestamp: string;
}

export interface EditionsList {
  channel: {
    channelId: string;
    channelName: string;
    channelDescription: string;
    promptHints: string;
  } | null;
  editions: Omit<Edition, 'htmlContent'>[];
}
