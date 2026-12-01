import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuthOptions } from '@/app/lib/auth-options';
import { requireAuthSecret, requireEnv } from '@/app/lib/env';

const SECRET = 'unit-test-secret-with-at-least-32-chars!!';

beforeEach(() => {
  vi.stubEnv('BETTER_AUTH_SECRET', SECRET);
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('GITHUB_CLIENT_ID', 'client-id');
  vi.stubEnv('GITHUB_CLIENT_SECRET', 'client-secret');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('konfiguracja Better Auth', () => {
  it('uzywa GitHuba ze zmiennych srodowiskowych i zakresu user:email bez uprawnien do repozytoriow', () => {
    const options = createAuthOptions();
    expect(options.socialProviders.github).toEqual({
      clientId: 'client-id',
      clientSecret: 'client-secret',
      scope: ['user:email'],
    });
    expect(options.socialProviders.github.scope.some((scope) => scope.includes('repo'))).toBe(false);
    expect(options.baseURL).toBe('http://localhost:3000');
    expect(options.secret).toBe(SECRET);
  });

  it('wylacza cookieCache sesji, aby odczyt sesji sprawdzal aktualny stan bazy', () => {
    expect(createAuthOptions().session.cookieCache.enabled).toBe(false);
  });

  it('nie wylacza zabezpieczen CSRF ani sprawdzania pochodzenia zadan', () => {
    const options: Record<string, unknown> = createAuthOptions();
    const advanced = (options.advanced ?? {}) as Record<string, unknown>;
    expect(advanced.disableCSRFCheck).not.toBe(true);
    expect(advanced.disableOriginCheck).not.toBe(true);
    expect(options.disableCSRFCheck).not.toBe(true);
    expect(options.disableOriginCheck).not.toBe(true);
  });

  it.each(['BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'])(
    'zglasza brak zmiennej %s zamiast go maskowac',
    (name) => {
      vi.stubEnv(name, '');
      expect(() => createAuthOptions()).toThrow(name);
    },
  );

  it('odrzuca zbyt krotki sekret', () => {
    vi.stubEnv('BETTER_AUTH_SECRET', 'za-krotki');
    expect(() => requireAuthSecret()).toThrow('at least 32');
  });

  it('requireEnv odrzuca wartosci zlozone tylko z bialych znakow', () => {
    vi.stubEnv('GITHUB_CLIENT_ID', '   ');
    expect(() => requireEnv('GITHUB_CLIENT_ID')).toThrow('GITHUB_CLIENT_ID');
  });
});
