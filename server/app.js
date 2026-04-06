const express = require('express');
const path = require('path');
const rateLimit = require('express-rate-limit');

const BASE_PATH = process.env.BASE_PATH || '/template-app';

function createApp(db) {
  const app = express();

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
  });

  app.use(limiter);
  app.use(express.json());

  app.get('/health', (_req, res) => res.sendStatus(200));
  app.get('/', (_req, res) => res.sendStatus(200));

  app.get(`${BASE_PATH}/api/items`, async (_req, res) => {
    try {
      const items = await db.getAllItems();
      res.json(items);
    } catch (err) {
      console.error('GET /api/items error:', err);
      res.status(500).json({ error: 'Failed to fetch items' });
    }
  });

  app.post(`${BASE_PATH}/api/items`, async (req, res) => {
    try {
      const item = await db.createItem(req.body);
      res.status(201).json(item);
    } catch (err) {
      console.error('POST /api/items error:', err);
      res.status(500).json({ error: 'Failed to create item' });
    }
  });

  app.get(`${BASE_PATH}/api/items/:id`, async (req, res) => {
    try {
      const item = await db.getItem(req.params.id);
      if (!item) return res.status(404).json({ error: 'Not found' });
      res.json(item);
    } catch (err) {
      console.error('GET /api/items/:id error:', err);
      res.status(500).json({ error: 'Failed to fetch item' });
    }
  });

  app.delete(`${BASE_PATH}/api/items/:id`, async (req, res) => {
    try {
      await db.deleteItem(req.params.id);
      res.sendStatus(204);
    } catch (err) {
      console.error('DELETE /api/items/:id error:', err);
      res.status(500).json({ error: 'Failed to delete item' });
    }
  });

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
