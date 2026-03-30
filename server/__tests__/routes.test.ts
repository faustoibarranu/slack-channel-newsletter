// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const db = {
  getAllItems: vi.fn(),
  getItem: vi.fn(),
  createItem: vi.fn(),
  deleteItem: vi.fn(),
};

const { createApp } = await import('../app');
const app = createApp(db);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Health checks', () => {
  it('GET / returns 200', async () => {
    await request(app).get('/').expect(200);
  });

  it('GET /health returns 200', async () => {
    await request(app).get('/health').expect(200);
  });
});

describe('GET /template-app/api/items', () => {
  it('returns items array', async () => {
    const items = [{ id: '1', name: 'Test' }];
    db.getAllItems.mockResolvedValue(items);

    const res = await request(app).get('/template-app/api/items').expect(200);
    expect(res.body).toEqual(items);
    expect(db.getAllItems).toHaveBeenCalledOnce();
  });

  it('returns 500 on db error', async () => {
    db.getAllItems.mockRejectedValue(new Error('db fail'));

    const res = await request(app).get('/template-app/api/items').expect(500);
    expect(res.body).toEqual({ error: 'Failed to fetch items' });
  });
});

describe('POST /template-app/api/items', () => {
  it('creates item and returns 201', async () => {
    const created = { id: 'abc', name: 'New', createdAt: '2026-01-01' };
    db.createItem.mockResolvedValue(created);

    const res = await request(app)
      .post('/template-app/api/items')
      .send({ name: 'New' })
      .expect(201);

    expect(res.body).toEqual(created);
    expect(db.createItem).toHaveBeenCalledWith({ name: 'New' });
  });

  it('returns 500 on db error', async () => {
    db.createItem.mockRejectedValue(new Error('db fail'));

    const res = await request(app)
      .post('/template-app/api/items')
      .send({ name: 'Fail' })
      .expect(500);

    expect(res.body).toEqual({ error: 'Failed to create item' });
  });
});

describe('GET /template-app/api/items/:id', () => {
  it('returns item when found', async () => {
    const item = { id: '123', name: 'Found' };
    db.getItem.mockResolvedValue(item);

    const res = await request(app).get('/template-app/api/items/123').expect(200);
    expect(res.body).toEqual(item);
    expect(db.getItem).toHaveBeenCalledWith('123');
  });

  it('returns 404 when not found', async () => {
    db.getItem.mockResolvedValue(null);

    const res = await request(app).get('/template-app/api/items/missing').expect(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  it('returns 500 on db error', async () => {
    db.getItem.mockRejectedValue(new Error('db fail'));

    await request(app).get('/template-app/api/items/err').expect(500);
  });
});

describe('DELETE /template-app/api/items/:id', () => {
  it('returns 204 on success', async () => {
    db.deleteItem.mockResolvedValue(undefined);

    await request(app).delete('/template-app/api/items/123').expect(204);
    expect(db.deleteItem).toHaveBeenCalledWith('123');
  });

  it('returns 500 on db error', async () => {
    db.deleteItem.mockRejectedValue(new Error('db fail'));

    await request(app).delete('/template-app/api/items/err').expect(500);
  });
});
