// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const db = {
  getConfig: vi.fn(),
  saveConfig: vi.fn(),
  getAllChannels: vi.fn(),
  getChannel: vi.fn(),
  createChannel: vi.fn(),
  updateChannel: vi.fn(),
  deleteChannel: vi.fn(),
  getEditions: vi.fn(),
  getLatestEdition: vi.fn(),
  createEdition: vi.fn(),
  getGenerationStatus: vi.fn(),
  setGenerationStatus: vi.fn(),
  deleteGenerationStatus: vi.fn(),
  getChannelsWithLatestEdition: vi.fn(),
  close: vi.fn(),
};

// Mock slack and generate modules (CJS modules need dynamic import mocking)
vi.mock('../slack', () => ({
  testAuth: vi.fn().mockResolvedValue({ ok: true }),
  resolveChannel: vi.fn().mockResolvedValue({ id: 'C123', name: 'test-channel', description: 'Test' }),
  fetchMessages: vi.fn().mockResolvedValue([]),
}));

vi.mock('../generate', () => ({
  startGeneration: vi.fn(),
}));

const { createApp, BASE_PATH } = await import('../app');
const app = createApp(db);

beforeEach(() => {
  vi.clearAllMocks();
});

// Helper: login and get a real token
async function getAdminToken(): Promise<string> {
  const res = await request(app)
    .post(`${BASE_PATH}/api/admin/login`)
    .send({ password: 'slack-newsletter' });
  return res.body.token;
}

describe('Health checks', () => {
  it('GET / returns 200', async () => {
    await request(app).get('/').expect(200);
  });

  it('GET /health returns 200', async () => {
    await request(app).get('/health').expect(200);
  });
});

describe('Public API', () => {
  it('GET /api/channels returns channel list', async () => {
    db.getChannelsWithLatestEdition.mockResolvedValue([
      { channelId: 'C123', channelName: 'test', lastGenerated: '2026-01-01' },
    ]);
    const res = await request(app).get(`${BASE_PATH}/api/channels`).expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].channel_name).toBe('test');
  });

  it('GET /api/channels/:id/editions returns editions without htmlContent', async () => {
    db.getChannel.mockResolvedValue({ channelId: 'C123', channelName: 'test' });
    db.getEditions.mockResolvedValue([
      { editionNumber: 1, generatedAt: '2026-01-01', itemCount: 5, htmlContent: '<html></html>' },
    ]);
    const res = await request(app).get(`${BASE_PATH}/api/channels/C123/editions`).expect(200);
    expect(res.body.editions).toHaveLength(1);
    expect(res.body.editions[0].htmlContent).toBeUndefined();
  });
});

describe('Admin auth', () => {
  it('POST /api/admin/login succeeds with correct password', async () => {
    const res = await request(app)
      .post(`${BASE_PATH}/api/admin/login`)
      .send({ password: 'slack-newsletter' })
      .expect(200);
    expect(res.body.token).toBeTruthy();
    expect(typeof res.body.token).toBe('string');
  });

  it('POST /api/admin/login fails with wrong password', async () => {
    await request(app)
      .post(`${BASE_PATH}/api/admin/login`)
      .send({ password: 'wrong' })
      .expect(401);
  });

  it('Admin routes require authentication', async () => {
    await request(app).get(`${BASE_PATH}/api/admin/config`).expect(401);
    await request(app).get(`${BASE_PATH}/api/admin/channels`).expect(401);
  });
});

describe('Admin API (authenticated)', () => {
  let token: string;

  beforeEach(async () => {
    token = await getAdminToken();
  });

  it('GET /api/admin/config returns masked config', async () => {
    db.getConfig.mockResolvedValue({ slackToken: 'xoxb-123', anthropicKey: 'sk-ant-456' });
    const res = await request(app)
      .get(`${BASE_PATH}/api/admin/config`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.slack_token_set).toBe(true);
    expect(res.body.anthropic_key_set).toBe(true);
  });

  it('GET /api/admin/channels returns channels with counts', async () => {
    db.getAllChannels.mockResolvedValue([{ channelId: 'C123', channelName: 'test' }]);
    db.getEditions.mockResolvedValue([{ editionNumber: 1, generatedAt: '2026-01-01' }]);
    const res = await request(app)
      .get(`${BASE_PATH}/api/admin/channels`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body[0].edition_count).toBe(1);
  });

  it('POST /api/admin/channels requires channelNameOrId', async () => {
    await request(app)
      .post(`${BASE_PATH}/api/admin/channels`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(400);
  });

  it('POST /api/admin/channels requires Slack token configured', async () => {
    db.getConfig.mockResolvedValue(null);
    await request(app)
      .post(`${BASE_PATH}/api/admin/channels`)
      .set('Authorization', `Bearer ${token}`)
      .send({ channelNameOrId: '#test-channel' })
      .expect(400);
  });

  it('DELETE /api/admin/channels/:id removes a channel', async () => {
    db.deleteChannel.mockResolvedValue(undefined);
    await request(app)
      .delete(`${BASE_PATH}/api/admin/channels/C123`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    expect(db.deleteChannel).toHaveBeenCalledWith('C123');
  });

  it('POST /api/admin/channels/:id/generate returns 202', async () => {
    db.getChannel.mockResolvedValue({ channelId: 'C123' });
    db.getGenerationStatus.mockResolvedValue(null);
    await request(app)
      .post(`${BASE_PATH}/api/admin/channels/C123/generate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(202);
  });

  it('GET /api/admin/channels/:id/generate/status returns idle when no status', async () => {
    db.getGenerationStatus.mockResolvedValue(null);
    const res = await request(app)
      .get(`${BASE_PATH}/api/admin/channels/C123/generate/status`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.status).toBe('idle');
  });
});
