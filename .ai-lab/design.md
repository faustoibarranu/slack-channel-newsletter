# Slack Channel Newsletter — Design Doc

## App Name
Slack Channel Newsletter

## Description
Turn Slack channels into substack-style editorial newsletters. Admin configures channels and generates newsletters on demand via Claude (Anthropic API). Public reader view with channel cards landing page and date-navigable newsletter editions.

## Screens

### 1. Landing Page (User — default view)
- Grid of channel cards, one per channel with at least one edition
- Each card: channel name, latest edition date, item count, category pills, 1-sentence teaser
- Cards ordered by most recent edition date
- Empty state: "No newsletters yet. Check back soon."
- Subtle "Admin" link in footer

### 2. Newsletter Reader (User)
- Dark masthead with publication name (channel name title-cased), tagline, issue metadata
- Date picker: horizontal pill row (up to 5 editions), cookie-persisted selection
- "Back to channels" link top-left
- Editorial content: opening note, lede paragraph (drop-cap), byline, sections as chapters, numbered items with editorial commentary, quick-takes box, closing, footer
- Slack message links open in new tab
- Back-to-top floating button
- Max width 640px, single column, serif body text

### 3. Admin Login
- Simple password prompt (hardcoded: "slack-newsletter")
- Session-level auth (clears on tab close)
- Generic error on failure

### 4. Admin Dashboard
- **API Configuration**: Slack token + Anthropic key (masked inputs, saved indicator, Slack token validation)
- **Channel Management**: list with name, hints, last generated, edition count, actions (Generate/Edit/Remove). Add channel form with name + prompt hints. Remove with confirmation.
- **Newsletter Generation**: manual trigger per channel, progress indicator (scanning → generating → saving), background completion, edge case handling (no new messages, invalid tokens)

## Data Model
- **APIConfig**: slackToken, anthropicKey (single record)
- **Channel**: channelId, channelName, promptHints, createdAt
- **Edition**: channelId, editionNumber, generatedAt, itemCount, categories, htmlContent, slackTimestamp (max 5 per channel)

## Key Features
- Newsletter HTML is self-contained (all CSS/JS inline, no external deps)
- Claude generates emergent categories (not predefined)
- Web enrichment woven into summaries
- Urgency system for time-sensitive items
- WCAG 2.1 AA accessibility
- Nubank purple color palette

## Full Spec
See `docs/slack-channel-newsletter-spec.md` for complete functional and design specification.
