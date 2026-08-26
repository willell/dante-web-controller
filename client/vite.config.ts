import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
    port: parseInt(process.env.PORT ?? '5173'),
  },
  build: {
    outDir: 'dist',
  },
});
