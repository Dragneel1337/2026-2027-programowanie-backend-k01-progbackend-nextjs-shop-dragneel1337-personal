import type { BetterAuthOptions } from 'better-auth';
import { requireAuthSecret, requireEnv } from './env';

export const GITHUB_SCOPES = ['user:email'];

export function createAuthOptions() {
  return {
    secret: requireAuthSecret(),
    baseURL: requireEnv('BETTER_AUTH_URL'),
    socialProviders: {
      github: {
        clientId: requireEnv('GITHUB_CLIENT_ID'),
        clientSecret: requireEnv('GITHUB_CLIENT_SECRET'),
        scope: GITHUB_SCOPES,
      },
    },
    session: {
      cookieCache: { enabled: false },
    },
  } satisfies BetterAuthOptions;
}
