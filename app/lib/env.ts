export function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

export const MIN_AUTH_SECRET_LENGTH = 32;

export function requireAuthSecret(): string {
  const secret = requireEnv('BETTER_AUTH_SECRET');
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(`BETTER_AUTH_SECRET must be at least ${MIN_AUTH_SECRET_LENGTH} characters long`);
  }
  return secret;
}
