import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const basePath = process.env.VITE_BASE_PATH || '/template-app';

export default defineConfig({
  plugins: [react()],
  base: `${basePath}/`,
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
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
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'antd-icons': ['@ant-design/icons'],
          vendor: ['react', 'react-dom', 'react-router-dom'],
          antd: ['antd'],
          i18n: ['i18next', 'react-i18next'],
        },
      },
    },
  },
});
