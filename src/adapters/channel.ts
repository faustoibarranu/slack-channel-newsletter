import type { ChannelResponse } from '@/wire';
import type { Channel } from '@/models';

export function wireToChannel(wire: ChannelResponse): Channel {
  return {
    channelId: wire.channel_id,
    channelName: wire.channel_name,
    channelDescription: wire.channel_description,
    promptHints: wire.prompt_hints,
    createdAt: wire.created_at,
    editionCount: wire.edition_count,
    lastGenerated: wire.last_generated,
    latestItemCount: wire.latest_item_count,
    latestCategories: wire.latest_categories,
    latestOpeningNote: wire.latest_opening_note,
  };
}
