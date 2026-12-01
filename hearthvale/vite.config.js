import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  server: { host: true, port: 5181 },
  preview: { host: true, port: 4181 },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
    // the single-file build inlines any assets as data URIs
    assetsInlineLimit: mode === 'single' ? 100000000 : 0,
  },
}));
