import { betterAuth } from 'better-auth';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import type { PrismaClient } from '@/generated/prisma/client';
import { createAuthOptions } from '@/app/lib/auth-options';

export const SESSION_COOKIE = 'better-auth.session_token';
export const TEST_PASSWORD = 'Test-password-123!';

export function createSignUpAuth(prisma: PrismaClient) {
  return betterAuth({
    ...createAuthOptions(),
    emailAndPassword: { enabled: true },
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
  });
}

export type SignUpAuth = ReturnType<typeof createSignUpAuth>;

export interface TestAccount {
  userId: string;
  cookie: string;
}

export function cookieFrom(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0])
    .join('; ');
}

export async function signUp(auth: SignUpAuth, prisma: PrismaClient, label: string): Promise<TestAccount> {
  const email = `${label}@example.test`;
  const response = await auth.api.signUpEmail({
    body: { name: `Konto ${label}`, email, password: TEST_PASSWORD },
    asResponse: true,
  });
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { userId: user.id, cookie: cookieFrom(response) };
}

export function stubAuthEnv(vi: { stubEnv(name: string, value: string): unknown }, databaseUrl: string): void {
  vi.stubEnv('BETTER_AUTH_SECRET', 'integration-test-secret-with-32-plus-chars');
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('GITHUB_CLIENT_ID', 'integration-client-id');
  vi.stubEnv('GITHUB_CLIENT_SECRET', 'integration-client-secret');
  vi.stubEnv('DATABASE_URL', databaseUrl);
}
