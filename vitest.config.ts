import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Some tests read the whole of dist/, and two start a browser. On a busy
    // machine the default of 5 s is too short for them.
    testTimeout: 20_000,
  },
});
