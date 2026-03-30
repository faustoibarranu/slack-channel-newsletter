import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      diplomat: path.resolve(__dirname, 'src/diplomat'),
      protocols: path.resolve(__dirname, 'src/protocols'),
      infra: path.resolve(__dirname, 'src/infra'),
      adapters: path.resolve(__dirname, 'src/adapters'),
      models: path.resolve(__dirname, 'src/models'),
      wire: path.resolve(__dirname, 'src/wire'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.{js,ts}'],
    environmentMatchGlobs: [
      ['server/**', 'node'],
    ],
    css: false,
  },
});
