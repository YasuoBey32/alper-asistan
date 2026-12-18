import { defineConfig } from 'vite';

// Geliştirmede /api isteklerini Express sunucusuna yönlendirir.
export default defineConfig({
  server: {
    port: 5173,
    proxy: { '/api': { target: `http://127.0.0.1:${process.env.ALPER_PORT || 3001}`, changeOrigin: true } },
  },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
