import { defineConfig } from 'vitest/config';

// Firestore rules tests. Run with `npm run test:rules`, which starts the emulator.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts'],
    testTimeout: 20000,
    fileParallelism: false,
  },
});
