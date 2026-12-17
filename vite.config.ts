import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * `@` points at `./src`. Resolved with `import.meta.url` directly so this config
 * needs no Node type definitions (keeps the dependency list lean).
 * `decodeURIComponent` is required because the project path contains a space.
 */
const srcDir = decodeURIComponent(new URL('./src', import.meta.url).pathname).replace(
  /^\/([A-Za-z]:)/,
  '$1',
);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});