import { describe, expect, it } from 'vitest';
import {
  DEFAULT_POOL_MAX,
  POOL_CONNECTION_TIMEOUT_MS,
  POOL_IDLE_TIMEOUT_MS,
  parsePoolMax,
  poolSettingsFromEnv,
} from '@/app/lib/db-pool-config';
import { describeTarget } from '@/scripts/db-target';

describe('parsePoolMax', () => {
  it.each([
    [undefined, DEFAULT_POOL_MAX],
    ['', DEFAULT_POOL_MAX],
    ['  ', DEFAULT_POOL_MAX],
    ['1', 1],
    ['10', 10],
    [' 7 ', 7],
    ['50', 50],
  ])('%j daje %i', (raw, expected) => {
    expect(parsePoolMax(raw)).toBe(expected);
  });

  it.each(['0', '-1', '1.5', '05', '51', 'abc', '1e2'])('odrzuca %j', (raw) => {
    expect(() => parsePoolMax(raw)).toThrow(RangeError);
  });
});

describe('poolSettingsFromEnv', () => {
  it('buduje ustawienia puli z limitami czasu', () => {
    expect(poolSettingsFromEnv({ DATABASE_URL: 'postgresql://u:p@h/db', DATABASE_POOL_MAX: '3' })).toEqual({
      connectionString: 'postgresql://u:p@h/db',
      max: 3,
      idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
    });
  });

  it('wymaga DATABASE_URL', () => {
    expect(() => poolSettingsFromEnv({})).toThrow('DATABASE_URL is not set');
    expect(() => poolSettingsFromEnv({ DATABASE_URL: ' ' })).toThrow('DATABASE_URL is not set');
  });
});

describe('describeTarget', () => {
  it('maskuje haslo i rozpoznaje adres pooled Neon', () => {
    const target = describeTarget(
      'postgresql://shop_app:Very%2FSecret@ep-cool-name-123-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=verify-full',
    );
    expect(target).toEqual({
      host: 'ep-cool-name-123-pooler.eu-central-1.aws.neon.tech',
      port: '5432',
      database: 'neondb',
      user: 'shop_app',
      sslmode: 'verify-full',
      pooled: true,
      masked: 'postgresql://shop_app:***@ep-cool-name-123-pooler.eu-central-1.aws.neon.tech:5432/neondb?sslmode=verify-full',
    });
    expect(JSON.stringify(target)).not.toContain('Secret');
  });

  it('adres direct i lokalny bez sslmode', () => {
    expect(describeTarget('postgresql://admin:admin@localhost:5433/computer_shop')).toMatchObject({
      host: 'localhost',
      port: '5433',
      pooled: false,
      sslmode: '(brak)',
      masked: 'postgresql://admin:***@localhost:5433/computer_shop?sslmode=(brak)',
    });
  });

  it('odrzuca inny schemat', () => {
    expect(() => describeTarget('mysql://u:p@h/db')).toThrow();
  });
});
