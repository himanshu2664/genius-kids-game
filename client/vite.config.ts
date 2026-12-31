import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, fs: { allow: ['..'] } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
