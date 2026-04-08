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
        manualChunks(id) {
          if (id.includes('@ant-design/icons')) return 'antd-icons';
          if (id.includes('node_modules/antd/')) return 'antd';
          if (id.includes('react-dom') || id.includes('react-router-dom') || id.includes('node_modules/react/')) return 'vendor';
          if (id.includes('i18next') || id.includes('react-i18next')) return 'i18n';
        },
      },
    },
  },
});
