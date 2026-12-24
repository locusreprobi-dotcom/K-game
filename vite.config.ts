import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client', base: './',
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  server: { port: 5173, proxy: { '/ws': { target: 'ws://localhost:3000', ws: true } }, fs: { allow: ['..'] } },
});
