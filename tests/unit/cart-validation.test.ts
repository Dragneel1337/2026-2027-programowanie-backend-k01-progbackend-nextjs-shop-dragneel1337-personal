import { describe, expect, it } from 'vitest';
import { parseCartProductId, parseItemId, parseQuantity } from '@/app/lib/cart-validation';

const INVALID_NUMERIC_INPUT = [
  '0',
  '-1',
  '1.5',
  '1e1',
  '01',
  '+5',
  ' 5',
  '5 ',
  '0x10',
  '',
  'abc',
  'NaN',
  'Infinity',
  null,
  undefined,
  {},
  [],
  true,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  0,
  -1,
  1.5,
];

describe('parseQuantity', () => {
  it.each(['1', '2', '50', '99', 1, 99])('przyjmuje %j', (raw) => {
    expect(parseQuantity(raw)).toBe(Number(raw));
  });

  it.each([...INVALID_NUMERIC_INPUT, '100', 100, '1000', '9007199254740993', Number.MAX_SAFE_INTEGER + 2])(
    'odrzuca %j',
    (raw) => {
      expect(parseQuantity(raw)).toBeNull();
    },
  );

  it('traktuje zero jako blad zmiany ilosci', () => {
    expect(parseQuantity('0')).toBeNull();
    expect(parseQuantity(0)).toBeNull();
  });
});

describe('parseItemId', () => {
  it.each(['1', '42', '2147483647', 1, 2147483647])('przyjmuje %j', (raw) => {
    expect(parseItemId(raw)).toBe(Number(raw));
  });

  it.each([...INVALID_NUMERIC_INPUT, '2147483648', 2147483648, '99999999999999999999'])('odrzuca %j', (raw) => {
    expect(parseItemId(raw)).toBeNull();
  });
});

describe('parseCartProductId', () => {
  it.each(['1', '100', '2147483647', 7])('przyjmuje %j', (raw) => {
    expect(parseCartProductId(raw)).toBe(Number(raw));
  });

  it.each([...INVALID_NUMERIC_INPUT, '2147483648', 2147483648])('odrzuca %j', (raw) => {
    expect(parseCartProductId(raw)).toBeNull();
  });
});
