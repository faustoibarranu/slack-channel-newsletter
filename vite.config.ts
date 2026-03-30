import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const basePath = process.env.VITE_BASE_PATH || '/template-app';

export default defineConfig({
  plugins: [react()],
  base: `${basePath}/`,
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
  server: {
    port: 5173,
    proxy: {
      [`${basePath}/api`]: {
        target: 'http://localhost:3001',
      },
    },
  },
});
