import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeServerError, logServerError, redactSecrets } from '@/app/lib/server-log';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('redactSecrets', () => {
  it('ukrywa connection string z haslem', () => {
    const text = 'connect failed for postgresql://shop_app:S3cret@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=verify-full now';
    const redacted = redactSecrets(text);
    expect(redacted).toBe('connect failed for [connection-string] now');
    expect(redacted).not.toContain('S3cret');
  });

  it('ukrywa wiele adresow i schemat postgres://', () => {
    expect(redactSecrets("a postgres://u:p@h/db b 'postgresql://x:y@z/w'")).toBe("a [connection-string] b '[connection-string]'");
  });

  it('zostawia zwykly tekst bez zmian', () => {
    expect(redactSecrets('Unique constraint failed on the fields: (`userId`)')).toBe(
      'Unique constraint failed on the fields: (`userId`)',
    );
  });
});

describe('describeServerError', () => {
  it('zapisuje operacje, typ, kod Prisma i skrocony komunikat bez sekretow', () => {
    const error = Object.assign(new Error('Timed out\n fetching postgresql://a:b@host/db'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2024',
    });
    expect(describeServerError('cart.mutation', error)).toEqual({
      operation: 'cart.mutation',
      type: 'PrismaClientKnownRequestError',
      code: 'P2024',
      message: 'Timed out fetching [connection-string]',
    });
  });

  it('obsluguje wartosci niebedace bledem i ogranicza dlugosc', () => {
    expect(describeServerError('x', 'tekst')).toEqual({ operation: 'x', type: 'string', message: 'tekst' });
    expect(describeServerError('x', new Error('a'.repeat(1000))).message).toHaveLength(300);
  });

  it('ignoruje kod, ktory nie jest tekstem', () => {
    const error = Object.assign(new Error('boom'), { code: 42 });
    expect(describeServerError('x', error)).not.toHaveProperty('code');
  });
});

describe('logServerError', () => {
  it('wypisuje jeden wpis JSON bez hasla i bez stosu wywolan', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    logServerError('order.checkout', new Error('password authentication failed postgresql://u:topsecret@h/db'));

    expect(spy).toHaveBeenCalledTimes(1);
    const output = spy.mock.calls[0].join(' ');
    expect(output).toContain('"operation":"order.checkout"');
    expect(output).not.toContain('topsecret');
    expect(output).not.toContain('    at ');
  });
});
