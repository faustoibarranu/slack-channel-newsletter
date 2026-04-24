const express = require('express');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { login, logout, requireAdmin } = require('./auth');
const slack = require('./slack');
const { startGeneration } = require('./generate');

const BASE_PATH = process.env.BASE_PATH || '/slack-channel-newsletter';

// --- Serialization helpers (DB camelCase → API snake_case) ---

function serializeChannel(ch) {
  return {
    channel_id: ch.channelId,
    channel_name: ch.channelName,
    channel_description: ch.channelDescription || '',
    prompt_hints: ch.promptHints || '',
    created_at: ch.createdAt,
    edition_count: ch.editionCount ?? 0,
    last_generated: ch.lastGenerated ?? null,
    latest_item_count: ch.latestItemCount ?? null,
    latest_categories: ch.latestCategories ?? [],
    latest_opening_note: ch.latestOpeningNote ?? '',
  };
}

function serializeEdition(ed) {
  return {
    channel_id: ed.channelId,
    edition_number: ed.editionNumber,
    generated_at: ed.generatedAt,
    item_count: ed.itemCount ?? 0,
    categories: ed.categories ?? [],
    html_content: ed.htmlContent,
    opening_note: ed.openingNote ?? '',
    slack_timestamp: ed.slackTimestamp ?? '',
  };
}

function createApp(db) {
  const app = express();

  app.use(express.json({ limit: '10mb' }));

  // Health checks (outside BASE_PATH)
  app.get('/health', (_req, res) => res.sendStatus(200));
  app.get('/', (_req, res) => res.sendStatus(200));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use(limiter);

  // ===== PUBLIC API =====

  // List channels with latest edition metadata (for landing page)
  app.get(`${BASE_PATH}/api/channels`, async (_req, res) => {
    try {
      const channels = await db.getChannelsWithLatestEdition();
      res.json(channels.map(serializeChannel));
    } catch (err) {
      console.error('GET /api/channels error:', err);
      res.status(500).json({ error: 'Failed to fetch channels' });
    }
  });

  // Get editions for a channel (up to 5)
  app.get(`${BASE_PATH}/api/channels/:channelId/editions`, async (req, res) => {
    try {
      const editions = await db.getEditions(req.params.channelId);
      const channel = await db.getChannel(req.params.channelId);
      res.json({
        channel: channel ? {
          channelId: channel.channelId,
          channelName: channel.channelName,
          channelDescription: channel.channelDescription || '',
          promptHints: channel.promptHints || '',
        } : null,
        editions: editions.map((ed) => {
          const s = serializeEdition(ed);
          delete s.html_content; // Strip from list
          return s;
        }),
      });
    } catch (err) {
      console.error('GET /api/channels/:id/editions error:', err);
      res.status(500).json({ error: 'Failed to fetch editions' });
    }
  });

  // Get a single edition's HTML content
  app.get(`${BASE_PATH}/api/channels/:channelId/editions/:editionNumber`, async (req, res) => {
    try {
      const editions = await db.getEditions(req.params.channelId);
      const edition = editions.find(
        (e) => e.editionNumber === parseInt(req.params.editionNumber, 10),
      );
      if (!edition) return res.status(404).json({ error: 'Edition not found' });
      res.json(serializeEdition(edition));
    } catch (err) {
      console.error('GET /api/channels/:id/editions/:num error:', err);
      res.status(500).json({ error: 'Failed to fetch edition' });
    }
  });

  // ===== ADMIN API =====

  // Login
  app.post(`${BASE_PATH}/api/admin/login`, (req, res) => {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: 'Password is required' });
    const token = login(password);
    if (!token) return res.status(401).json({ error: 'Incorrect password' });
    res.json({ token });
  });

  // Logout
  app.post(`${BASE_PATH}/api/admin/logout`, requireAdmin, (req, res) => {
    const token = req.headers.authorization?.slice(7);
    if (token) logout(token);
    res.sendStatus(204);
  });

  // Get API config (masked)
  app.get(`${BASE_PATH}/api/admin/config`, requireAdmin, async (_req, res) => {
    try {
      const config = await db.getConfig();
      res.json({
        slack_token_set: !!(config && config.slackToken),
        anthropic_key_set: !!(config && config.anthropicKey),
        updated_at: config?.updatedAt || null,
      });
    } catch (err) {
      console.error('GET /api/admin/config error:', err);
      res.status(500).json({ error: 'Failed to fetch config' });
    }
  });

  // Save API config
  app.put(`${BASE_PATH}/api/admin/config`, requireAdmin, async (req, res) => {
    try {
      const { slackToken, anthropicKey } = req.body;
      const updates = {};

      if (slackToken !== undefined) {
        try {
          await slack.testAuth(slackToken);
          updates.slackToken = slackToken;
        } catch (slackErr) {
          return res.status(400).json({ error: 'Invalid Slack token: ' + slackErr.message });
        }
      }

      if (anthropicKey !== undefined) {
        updates.anthropicKey = anthropicKey;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No configuration provided' });
      }

      await db.saveConfig(updates);
      const current = await db.getConfig();
      res.json({
        slack_token_set: !!current?.slackToken,
        anthropic_key_set: !!current?.anthropicKey,
      });
    } catch (err) {
      console.error('PUT /api/admin/config error:', err);
      res.status(500).json({ error: 'Failed to save config' });
    }
  });

  // List admin channels (with edition counts)
  app.get(`${BASE_PATH}/api/admin/channels`, requireAdmin, async (_req, res) => {
    try {
      const channels = await db.getAllChannels();
      const enriched = [];
      for (const ch of channels) {
        const editions = await db.getEditions(ch.channelId);
        const latest = editions.length > 0 ? editions[0] : null;
        enriched.push(serializeChannel({
          ...ch,
          editionCount: editions.length,
          lastGenerated: latest?.generatedAt || null,
        }));
      }
      res.json(enriched);
    } catch (err) {
      console.error('GET /api/admin/channels error:', err);
      res.status(500).json({ error: 'Failed to fetch channels' });
    }
  });

  // Add channel
  app.post(`${BASE_PATH}/api/admin/channels`, requireAdmin, async (req, res) => {
    try {
      const { channelNameOrId, promptHints } = req.body;
      if (!channelNameOrId) {
        return res.status(400).json({ error: 'Channel name or ID is required' });
      }

      const config = await db.getConfig();
      if (!config || !config.slackToken) {
        return res.status(400).json({ error: 'Slack token not configured' });
      }

      // Resolve channel via Slack API
      let resolved;
      try {
        resolved = await slack.resolveChannel(config.slackToken, channelNameOrId);
      } catch (slackErr) {
        const slackError = slackErr.data?.error || slackErr.message || 'Unknown Slack error';
        const needed = slackErr.data?.needed ? ` (needed: ${slackErr.data.needed})` : '';
        console.error('Slack resolveChannel error:', JSON.stringify(slackErr.data || slackErr.message));
        return res.status(400).json({ error: `Slack API error: ${slackError}${needed}` });
      }
      if (!resolved) {
        return res.status(404).json({
          error: 'Channel not found. Try entering the channel ID instead (open channel details in Slack → copy the ID starting with C).',
        });
      }

      // Check if already added
      const existing = await db.getChannel(resolved.id);
      if (existing) {
        return res.status(409).json({ error: 'Channel already configured' });
      }

      const channel = await db.createChannel({
        channelId: resolved.id,
        channelName: resolved.name,
        channelDescription: resolved.description,
        promptHints: promptHints || '',
      });

      res.status(201).json(serializeChannel(channel));
    } catch (err) {
      console.error('POST /api/admin/channels error:', err);
      res.status(500).json({ error: 'Failed to add channel: ' + err.message });
    }
  });

  // Update channel
  app.put(`${BASE_PATH}/api/admin/channels/:channelId`, requireAdmin, async (req, res) => {
    try {
      const { promptHints } = req.body;
      const updated = await db.updateChannel(req.params.channelId, { promptHints });
      if (!updated) return res.status(404).json({ error: 'Channel not found' });
      res.json(serializeChannel(updated));
    } catch (err) {
      console.error('PUT /api/admin/channels/:id error:', err);
      res.status(500).json({ error: 'Failed to update channel' });
    }
  });

  // Delete channel
  app.delete(`${BASE_PATH}/api/admin/channels/:channelId`, requireAdmin, async (req, res) => {
    try {
      await db.deleteChannel(req.params.channelId);
      res.sendStatus(204);
    } catch (err) {
      console.error('DELETE /api/admin/channels/:id error:', err);
      res.status(500).json({ error: 'Failed to delete channel' });
    }
  });

  // Trigger newsletter generation
  app.post(`${BASE_PATH}/api/admin/channels/:channelId/generate`, requireAdmin, async (req, res) => {
    try {
      const channel = await db.getChannel(req.params.channelId);
      if (!channel) return res.status(404).json({ error: 'Channel not found' });

      // Check if generation is already in progress
      const status = await db.getGenerationStatus(req.params.channelId);
      if (status && status.status === 'running') {
        return res.status(409).json({ error: 'Generation already in progress' });
      }

      // Fire and forget — generation runs in background
      startGeneration(db, req.params.channelId);

      res.status(202).json({ message: 'Generation started' });
    } catch (err) {
      console.error('POST /api/admin/channels/:id/generate error:', err);
      res.status(500).json({ error: 'Failed to start generation' });
    }
  });

  // Poll generation status
  app.get(`${BASE_PATH}/api/admin/channels/:channelId/generate/status`, requireAdmin, async (req, res) => {
    try {
      const status = await db.getGenerationStatus(req.params.channelId);
      if (!status) return res.json({ status: 'idle', phase: null, error: null });
      res.json(status);
    } catch (err) {
      console.error('GET /api/admin/channels/:id/generate/status error:', err);
      res.status(500).json({ error: 'Failed to fetch generation status' });
    }
  });

  // ===== DATABASE EXPORT / IMPORT =====

  // Export entire database as JSON
  app.get(`${BASE_PATH}/api/admin/db/export`, requireAdmin, async (_req, res) => {
    try {
      const items = await db.exportAll();
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      res.setHeader('Content-Disposition', `attachment; filename=backup-${timestamp}.json`);
      res.json(items);
    } catch (err) {
      console.error('GET /api/admin/db/export error:', err);
      res.status(500).json({ error: 'Failed to export database' });
    }
  });

  // Import database from JSON
  app.post(`${BASE_PATH}/api/admin/db/import`, requireAdmin, async (req, res) => {
    try {
      const items = req.body;
      if (!Array.isArray(items)) {
        return res.status(400).json({ error: 'Request body must be a JSON array' });
      }
      // Validate each item has PK and SK
      for (const item of items) {
        if (!item.PK || !item.SK) {
          return res.status(400).json({ error: 'Each item must have PK and SK fields' });
        }
      }
      const count = await db.importAll(items);
      res.json({ imported: count });
    } catch (err) {
      console.error('POST /api/admin/db/import error:', err);
      res.status(500).json({ error: 'Failed to import database' });
    }
  });

  // ===== STATIC + SPA =====

  app.use(BASE_PATH, express.static(path.join(__dirname, '../dist')));

  app.get(`${BASE_PATH}/*`, (_req, res) => {
    res.sendFile(path.join(__dirname, '../dist/index.html'));
  });

  app.get(BASE_PATH, (_req, res) => {
    res.redirect(301, `${BASE_PATH}/`);
  });

  return app;
}

module.exports = { createApp, BASE_PATH };
