import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    assetsInlineLimit: 4096
  },
  worker: {
    format: 'es'
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/p': 'http://localhost:3000'
    }
  }
});
