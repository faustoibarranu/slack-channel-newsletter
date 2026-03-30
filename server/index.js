const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const BASE_PATH = process.env.BASE_PATH || '/template-app';
const PORT = process.env.PORT || 3001;

app.use(express.json());

// --- Health checks (outside BASE_PATH, required by ALB) ---

app.get('/health', (_req, res) => res.sendStatus(200));
app.get('/', (_req, res) => res.sendStatus(200));

// --- API routes under BASE_PATH ---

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

// --- Static files + SPA fallback under BASE_PATH ---

app.use(BASE_PATH, express.static(path.join(__dirname, '../dist')));

app.get(`${BASE_PATH}/*`, (_req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// Redirect bare path to trailing slash
app.get(BASE_PATH, (_req, res) => {
  res.redirect(301, `${BASE_PATH}/`);
});

// --- Start server ---

const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`App available at http://localhost:${PORT}${BASE_PATH}/`);
});

// --- Graceful shutdown ---

function shutdown(signal) {
  console.log(`${signal} received — shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
