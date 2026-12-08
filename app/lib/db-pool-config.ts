export const DEFAULT_POOL_MAX = 5;
export const MAX_POOL_MAX = 50;
export const POOL_IDLE_TIMEOUT_MS = 5000;
export const POOL_CONNECTION_TIMEOUT_MS = 10000;

export interface PoolSettings {
  connectionString: string;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
}

const POOL_MAX_PATTERN = /^[1-9][0-9]*$/;

export function parsePoolMax(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_POOL_MAX;
  }
  const value = raw.trim();
  if (!POOL_MAX_PATTERN.test(value) || Number(value) > MAX_POOL_MAX) {
    throw new RangeError(`DATABASE_POOL_MAX must be an integer between 1 and ${MAX_POOL_MAX}`);
  }
  return Number(value);
}

export function poolSettingsFromEnv(env: Record<string, string | undefined>): PoolSettings {
  const connectionString = env.DATABASE_URL;
  if (connectionString === undefined || connectionString.trim() === '') {
    throw new Error('DATABASE_URL is not set');
  }
  return {
    connectionString,
    max: parsePoolMax(env.DATABASE_POOL_MAX),
    idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
  };
}
