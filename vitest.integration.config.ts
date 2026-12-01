import { defineConfig } from 'vitest/config';
import { sharedResolve } from './vitest.shared';

export default defineConfig({
  resolve: sharedResolve,
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: ['tests/integration/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
