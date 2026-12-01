import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { createAuthOptions } from './auth-options';
import { getPrisma } from './db';

function createAuth() {
  return betterAuth({
    ...createAuthOptions(),
    database: prismaAdapter(getPrisma(), { provider: 'postgresql' }),
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}
