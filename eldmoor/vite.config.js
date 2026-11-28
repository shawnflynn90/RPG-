import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  server: { host: true, port: 5180 },
  preview: { host: true, port: 4180 },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
    // the single-file build inlines every texture as a data URI
    assetsInlineLimit: mode === 'single' ? 100000000 : 0,
  },
}));
