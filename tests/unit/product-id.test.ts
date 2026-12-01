import { describe, expect, it } from 'vitest';
import { parseProductId } from '@/app/lib/product-id';

describe('walidacja identyfikatora produktu', () => {
  it.each([
    ['1', 1],
    ['25', 25],
    ['2147483647', 2147483647],
  ])('akceptuje poprawny identyfikator %s', (raw, expected) => {
    expect(parseProductId(raw)).toBe(expected);
  });

  it.each(['abc', '12abc', '0', '-1', '01', '2147483648', '9007199254740993'])(
    'odrzuca niepoprawny identyfikator %j',
    (raw) => {
      expect(parseProductId(raw)).toBeNull();
    },
  );
});
