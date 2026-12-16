import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Portas fixas (strictPort): o IndexedDB é separado por origem, então
// localhost:5173 e localhost:5174 teriam bancos de experimentos diferentes.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  worker: { format: 'es' },
  // three.js + drei somam ~1,2 MB (330 KB gzip). Medir antes de dividir em pedaços.
  build: { chunkSizeWarningLimit: 1600 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
