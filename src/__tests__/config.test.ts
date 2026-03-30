import { describe, it, expect } from 'vitest';
import { api, BASE_PATH } from '../config';

describe('config', () => {
  it('BASE_PATH is derived from Vite BASE_URL without trailing slash', () => {
    expect(typeof BASE_PATH).toBe('string');
    expect(BASE_PATH).not.toMatch(/\/$/);
  });

  it('api() prepends BASE_PATH and /api to path', () => {
    const result = api('/items');
    expect(result).toBe(`${BASE_PATH}/api/items`);
  });

  it('api() works for nested paths', () => {
    const result = api('/items/123');
    expect(result).toBe(`${BASE_PATH}/api/items/123`);
  });

  it('api() works for root path', () => {
    const result = api('/health');
    expect(result).toBe(`${BASE_PATH}/api/health`);
  });
});
