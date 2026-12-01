import path from 'node:path';

export const sharedResolve = {
  alias: {
    'server-only': path.resolve(import.meta.dirname, 'tests/support/server-only.ts'),
    '@': path.resolve(import.meta.dirname),
  },
};
