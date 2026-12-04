import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' keeps every path relative, so the built site works from any folder or static host
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5180 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
