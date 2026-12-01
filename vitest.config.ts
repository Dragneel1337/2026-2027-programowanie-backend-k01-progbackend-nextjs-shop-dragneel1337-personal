import { defineConfig } from 'vitest/config';
import { sharedResolve } from './vitest.shared';

export default defineConfig({
  resolve: sharedResolve,
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
  },
});
