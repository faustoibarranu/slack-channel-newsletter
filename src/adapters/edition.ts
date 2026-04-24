import type { EditionResponse, EditionsListResponse } from '@/wire';
import type { Edition, EditionsList } from '@/models';

export function wireToEdition(wire: EditionResponse): Edition {
  return {
    channelId: wire.channel_id,
    editionNumber: wire.edition_number,
    generatedAt: wire.generated_at,
    itemCount: wire.item_count,
    categories: wire.categories,
    htmlContent: wire.html_content,
    openingNote: wire.opening_note,
    slackTimestamp: wire.slack_timestamp,
  };
}

export function wireToEditionsList(wire: EditionsListResponse): EditionsList {
  return {
    channel: wire.channel,
    editions: wire.editions.map((e) => ({
      channelId: e.channel_id,
      editionNumber: e.edition_number,
      generatedAt: e.generated_at,
      itemCount: e.item_count,
      categories: e.categories,
      openingNote: e.opening_note,
      slackTimestamp: e.slack_timestamp,
    })),
  };
}
