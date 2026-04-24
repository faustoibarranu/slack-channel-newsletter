const OpenAI = require('openai').default;
const slack = require('./slack');

const LITELLM_BASE_URL = process.env.LITELLM_BASE_URL || 'https://ist-prod-litellm.nullmplatform.com';

const NEWSLETTER_SYSTEM_PROMPT = `You are a newsletter editor that creates polished, substack-style editorial newsletters from Slack channel messages.

You will receive:
1. A list of Slack messages with timestamps, authors, and text
2. The channel name and description
3. Optional prompt hints from the admin about what to focus on

Your job is to produce a JSON response with the newsletter content. The response must be valid JSON with this exact structure:

{
  "itemCount": <number of items included>,
  "categories": ["Category One", "Category Two", ...],
  "openingNote": "1-2 sentence teaser framing the edition's themes",
  "htmlContent": "<full self-contained HTML newsletter>"
}

## Newsletter HTML Requirements

The htmlContent must be a COMPLETE, SELF-CONTAINED HTML document:
- Include <!DOCTYPE html>, <html>, <head>, <body>
- ALL CSS must be inline in a <style> tag — no external stylesheets
- ALL JS must be inline in a <script> tag — no external scripts
- No external dependencies whatsoever

## Newsletter Design Spec

### Typography
- Body: Georgia or serif fallback, 17-18px, line-height 1.7
- Headings: system sans-serif (-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif), bold, tight letter-spacing
- Commentary: italic, muted color, left border (2px solid)
- Labels: all-caps, 10px, wide letter-spacing, accent color
- Code: monospace, small background pill

### Layout
- Max content width: 640px, centered
- Always single column
- Background: #fafafa for body, white for content area

### Color Palette (Nubank purple family)
- Primary purple: #8A05BE
- Deep violet: #4A0080
- Light purple bg: #f5f0ff
- Amber (urgent): #F59E0B
- Text: #1a1a1a (headings), #374151 (body), #6b7280 (muted)

### Content Structure

1. **Opening note** — amber-tinted callout box (background #FEF3C7, left border 3px solid #F59E0B) with 1-2 sentence framing

1b. **Section navigation** — immediately after the opening note, render a single compact horizontal row of pill-shaped anchor links, one per section/category. Each pill uses an anchor href (e.g. href="#section-product-updates") and an inline onclick handler: onclick="event.preventDefault(); document.getElementById('section-product-updates').scrollIntoView({behavior:'smooth'})" — this prevents the page from reloading since the newsletter is inside an iframe. The nav container style: display flex, gap 6px, flex-wrap wrap, justify-content center, margin 16px 0. Pill style: padding 4px 12px, border-radius 14px, background #f5f0ff, color #8A05BE, font-size 11px, font-weight 600, font-family sans-serif, text-decoration none, border 1px solid #e9d5ff, white-space nowrap, cursor pointer. On hover: background #ede4ff. Keep pills compact — use short category names. Each section heading (h2) must have a matching id attribute (e.g. id="section-product-updates" — lowercase, spaces replaced with hyphens).

2. **Lede paragraph** — first item of highest-signal category expanded as italic drop-cap paragraph. Drop cap: first letter floated left, font-size 3.5em, line-height 0.85, padding-right 8px, color #8A05BE

3. **Byline row** — avatar circle (40px, gradient #8A05BE to #4A0080, white initials), publication name, date, reading time (~N min read = total words / 200)

4. **Sections as chapters** — each category becomes a section:
   - Section label: small all-caps eyebrow text in accent color
   - Section title: large editorial headline (not the raw category name — rewrite it editorially)
   - Optional italic deck below headline

5. **Items as editorial entries** — each item:
   - Numbered badge (01, 02...) — small circle, #f5f0ff bg, #8A05BE text, font-weight 800
   - h3 item title (bold, sans-serif)
   - Summary paragraph (serif, 17px)
   - Editorial commentary — 1-3 sentence opinionated take in italic with 2px left border (#e5e7eb), padding-left 16px, color #6b7280
   - Source links — small, muted, underlined on hover. MUST include the Slack message permalink.

6. **Quick-takes box** (if small tips exist) — bordered box with "Quick takes" label, each item: emoji + bold title + 1-sentence body + source links

7. **Closing** — 2-3 paragraph sign-off reflecting on the most interesting thread

8. **Footer** — publication name, tagline, edition info

### Urgency
If items mention deadlines, deprecations, or required actions:
- Amber tag pill with ⚠️ prefix
- Urgency bar below masthead: background #FEF3C7, text #92400E

### Accessibility
- Semantic heading hierarchy: h1 for title, h2 per section, h3 per item
- All links: target="_blank" rel="noopener"
- Focus-visible outlines on interactive elements
- Color contrast: 4.5:1 minimum

### Categories
Do NOT use predefined categories. Analyze the messages and create categories that fit the actual content. Examples: "Product Updates", "Technical Discussions", "Team Announcements", "Architecture Decisions", etc.

### Tags
Tag each item: announcement, discussion, decision, question, resource, or update.

### Web Enrichment
If messages reference external tools, articles, or technologies, weave relevant context into the summaries. Don't create a separate section for this — integrate it naturally.

### Filtering
Skip: noise, duplicates, low-signal chatter, simple emoji reactions, "thanks" messages, automated notifications.
Keep: substantive discussions, announcements, decisions, shared resources, technical insights.

IMPORTANT: Every item MUST include its Slack permalink as a clickable link. Never fabricate URLs.`;

async function startGeneration(db, channelId) {
  try {
    await db.setGenerationStatus(channelId, {
      status: 'running',
      phase: 'scanning',
      error: null,
      startedAt: new Date().toISOString(),
    });

    // Get config and channel
    const config = await db.getConfig();
    if (!config || !config.slackToken || !config.anthropicKey) {
      await db.setGenerationStatus(channelId, {
        status: 'error',
        phase: 'scanning',
        error: 'API keys not configured. Please set Slack token and Anthropic key.',
      });
      return;
    }

    const channel = await db.getChannel(channelId);
    if (!channel) {
      await db.setGenerationStatus(channelId, {
        status: 'error',
        phase: 'scanning',
        error: 'Channel not found.',
      });
      return;
    }

    // Get the latest edition to determine "since" timestamp
    const latestEdition = await db.getLatestEdition(channelId);
    const oldest = latestEdition?.slackTimestamp || null;

    // First run: look back 14 days (3 days for #ai-superpower-at-nu due to volume).
    // Subsequent runs use the last edition's timestamp.
    const AI_SUPERPOWER_CHANNEL = 'C08R62J83K2';
    let oldestTs = oldest;
    if (!oldestTs) {
      const lookbackDays = channelId === AI_SUPERPOWER_CHANNEL ? 3 : 14;
      const cutoff = Date.now() / 1000 - lookbackDays * 24 * 60 * 60;
      oldestTs = String(cutoff);
    }

    // Fetch messages from Slack
    const messages = await slack.fetchMessages(config.slackToken, channelId, oldestTs);

    // Cap at 100 messages and truncate long ones to keep the prompt manageable
    if (messages.length > 100) {
      messages.splice(0, messages.length - 100);
    }
    for (const msg of messages) {
      if (msg.text.length > 1500) {
        msg.text = msg.text.slice(0, 1500) + '... [truncated]';
      }
    }

    if (messages.length === 0) {
      await db.setGenerationStatus(channelId, {
        status: 'no_messages',
        phase: 'complete',
        error: null,
      });
      return;
    }

    // Generate newsletter via Claude
    await db.setGenerationStatus(channelId, {
      status: 'running',
      phase: 'generating',
      error: null,
    });

    const client = new OpenAI({
      apiKey: config.anthropicKey,
      baseURL: LITELLM_BASE_URL,
      timeout: 120000, // 2 minute timeout
    });

    const ACRONYMS = new Set(['ai', 'api', 'ui', 'ux', 'ml', 'llm', 'mcp', 'nu', 'qa', 'ci', 'cd']);
    const channelDisplayName = channel.channelName
      .replace(/^#/, '')
      .replace(/-/g, ' ')
      .split(' ')
      .map((w) => ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    const userPrompt = `Generate a newsletter for the Slack channel "#${channel.channelName}" (${channel.channelDescription || 'No description'}).

${channel.promptHints ? `Admin guidance: ${channel.promptHints}\n` : ''}
Publication name: "${channelDisplayName}"
Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}

Here are ${messages.length} messages since the last edition:

${messages.map((m) => `[${new Date(parseFloat(m.ts) * 1000).toISOString()}] User ${m.user}: ${m.text}\nPermalink: ${m.permalink}`).join('\n\n')}

Generate the newsletter JSON now. Remember: the htmlContent must be a complete, self-contained HTML document with all CSS/JS inline.`;

    const response = await client.chat.completions.create({
      model: 'anthropic/claude-sonnet-4-20250514',
      max_tokens: 16000,
      messages: [
        { role: 'system', content: NEWSLETTER_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    });

    // Parse response
    const responseText = response.choices?.[0]?.message?.content || '';

    // Extract JSON from response (may be wrapped in ```json blocks)
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      await db.setGenerationStatus(channelId, {
        status: 'error',
        phase: 'generating',
        error: 'Failed to parse newsletter response from Claude.',
      });
      return;
    }

    const newsletter = JSON.parse(jsonMatch[0]);

    // Save edition
    await db.setGenerationStatus(channelId, {
      status: 'running',
      phase: 'saving',
      error: null,
    });

    // Use the latest message timestamp as the watermark for next generation
    const latestMsgTs = messages.reduce(
      (max, m) => (parseFloat(m.ts) > parseFloat(max) ? m.ts : max),
      messages[0].ts,
    );

    await db.createEdition(channelId, {
      itemCount: newsletter.itemCount || 0,
      categories: newsletter.categories || [],
      htmlContent: newsletter.htmlContent || '',
      openingNote: newsletter.openingNote || '',
      slackTimestamp: latestMsgTs,
    });

    await db.setGenerationStatus(channelId, {
      status: 'complete',
      phase: 'complete',
      error: null,
    });
  } catch (err) {
    console.error('Generation error:', err);
    await db.setGenerationStatus(channelId, {
      status: 'error',
      phase: 'unknown',
      error: err.message || 'An unexpected error occurred during generation.',
    }).catch(() => {}); // Don't throw if status update fails
  }
}

module.exports = { startGeneration };
