import { describe, expect, it } from 'vitest';
import { toSafeNumber } from '@/app/lib/money';
import { parseOrderId, parseOrderPage, parseRequestKey } from '@/app/lib/order-validation';

describe('parseRequestKey', () => {
  it('akceptuje UUID i zwraca go malymi literami', () => {
    expect(parseRequestKey('3F6C1D52-7A4E-4B8E-9C10-2D5A8E7B9F01')).toBe('3f6c1d52-7a4e-4b8e-9c10-2d5a8e7b9f01');
  });

  it.each([undefined, null, 5, '', 'abc', '3f6c1d52-7a4e-4b8e-9c10-2d5a8e7b9f0', '3f6c1d52-7a4e-4b8e-9c10-2d5a8e7b9f011', ' 3f6c1d52-7a4e-4b8e-9c10-2d5a8e7b9f01', '3f6c1d52-7a4e-4b8e-9c10-2d5a8e7b9fzz'])(
    'odrzuca %j',
    (value) => {
      expect(parseRequestKey(value)).toBeNull();
    },
  );
});

describe('parseOrderId', () => {
  it.each([
    ['1', 1],
    ['2147483647', 2147483647],
    [7, 7],
  ])('akceptuje %j', (value, expected) => {
    expect(parseOrderId(value)).toBe(expected);
  });

  it.each(['0', '-1', '1.5', '01', '2147483648', '1e3', ' 1', '', 'abc', null, undefined, Number.NaN, 1.5])(
    'odrzuca %j',
    (value) => {
      expect(parseOrderId(value)).toBeNull();
    },
  );
});

describe('parseOrderPage', () => {
  it('brak parametru oznacza pierwsza strone', () => {
    expect(parseOrderPage(undefined)).toBe(1);
  });

  it.each([
    ['1', 1],
    ['25', 25],
    ['1000000', 1000000],
  ])('akceptuje %j', (value, expected) => {
    expect(parseOrderPage(value)).toBe(expected);
  });

  it.each(['0', '-2', '1.5', '01', '1000001', '99999999', 'abc', '', ['1', '2']])('odrzuca %j', (value) => {
    expect(parseOrderPage(value)).toBeNull();
  });
});

describe('toSafeNumber', () => {
  it('zamienia wartosci w bezpiecznym zakresie', () => {
    expect(toSafeNumber(BigInt(0))).toBe(0);
    expect(toSafeNumber(BigInt(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('odrzuca wartosci poza bezpiecznym zakresem', () => {
    expect(() => toSafeNumber(BigInt(Number.MAX_SAFE_INTEGER) + BigInt(1))).toThrow(RangeError);
  });
});
