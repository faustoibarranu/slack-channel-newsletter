const { WebClient } = require('@slack/web-api');

async function testAuth(token) {
  const client = new WebClient(token);
  const result = await client.auth.test();
  return { ok: result.ok, team: result.team, user: result.user };
}

async function resolveChannel(token, nameOrId) {
  const client = new WebClient(token);

  // Strip leading # if present
  const cleaned = nameOrId.replace(/^#/, '').trim();

  // If it looks like a channel ID (starts with C), try direct lookup
  if (/^C[A-Z0-9]+$/i.test(cleaned)) {
    console.log(`Resolving channel by ID: ${cleaned}`);
    try {
      const info = await client.conversations.info({ channel: cleaned });
      if (info.ok && info.channel) {
        return {
          id: info.channel.id,
          name: info.channel.name,
          description: info.channel.purpose?.value || info.channel.topic?.value || '',
        };
      }
    } catch (err) {
      console.log(`conversations.info failed for ${cleaned}: ${err.data?.error || err.message}`);
      // If channel_not_found, fall through to name search
      if (err.data?.error !== 'channel_not_found') throw err;
    }
  }

  // Search by name — paginate through all public channels
  const name = cleaned.toLowerCase();
  let cursor;
  let pages = 0;

  console.log(`Resolving channel by name: "${name}"`);

  do {
    let result;
    try {
      result = await client.conversations.list({
        types: 'public_channel',
        limit: 200,
        cursor,
        exclude_archived: true,
      });
    } catch (err) {
      console.error(`conversations.list failed on page ${pages + 1}: ${err.data?.error || err.message}`);
      throw err;
    }

    const match = (result.channels || []).find((c) => c.name === name);
    if (match) {
      console.log(`Found channel "${name}" on page ${pages + 1}: ${match.id}`);
      return {
        id: match.id,
        name: match.name,
        description: match.purpose?.value || match.topic?.value || '',
      };
    }
    cursor = result.response_metadata?.next_cursor;
    pages++;
  } while (cursor);

  console.log(`Channel "${name}" not found after searching ${pages} page(s)`);
  return null;
}

async function fetchMessages(token, channelId, oldest) {
  const client = new WebClient(token);
  const messages = [];
  let cursor;

  // Subtypes to skip
  const skipSubtypes = new Set([
    'bot_message', 'channel_join', 'channel_leave', 'channel_topic',
    'channel_purpose', 'channel_name', 'channel_archive', 'channel_unarchive',
    'pinned_item', 'unpinned_item', 'file_share',
  ]);

  do {
    const result = await client.conversations.history({
      channel: channelId,
      oldest: oldest || undefined,
      limit: 200,
      cursor,
    });

    for (const msg of result.messages || []) {
      if (msg.subtype && skipSubtypes.has(msg.subtype)) continue;
      if (msg.bot_id && !msg.user) continue;

      messages.push({
        ts: msg.ts,
        user: msg.user || 'unknown',
        text: msg.text || '',
        permalink: buildPermalink(channelId, msg.ts),
      });
    }

    cursor = result.response_metadata?.next_cursor;
  } while (cursor);

  messages.sort((a, b) => parseFloat(a.ts) - parseFloat(b.ts));
  return messages;
}

function buildPermalink(channelId, ts) {
  const tsNoDot = ts.replace('.', '');
  return `https://nubank.slack.com/archives/${channelId}/p${tsNoDot}`;
}

module.exports = { testAuth, resolveChannel, fetchMessages };
