import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false, // shared Postgres/Redis state — tests truncate between each other
    testTimeout: 15000,
  },
});
