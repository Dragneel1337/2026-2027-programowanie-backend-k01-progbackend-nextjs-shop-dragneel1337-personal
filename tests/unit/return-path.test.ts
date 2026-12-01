import { describe, expect, it } from 'vitest';
import { safeReturnPath } from '@/app/lib/return-path';

describe('safeReturnPath', () => {
  it.each(['/basket', '/', '/about', '/order-history', '/product-list', '/product-list/5'])(
    'przepuszcza znana sciezke %s',
    (path) => {
      expect(safeReturnPath(path)).toBe(path);
    },
  );

  it.each([
    'https://evil.example/basket',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'javascript:alert(1)',
    'basket',
    '/basket?next=https://evil.example',
    '/basket#x',
    '/api/auth/sign-out',
    '/product-list/abc',
    '/product-list/05',
    '/product-list/5/image',
    ' /basket',
    '/basket ',
    '',
    null,
    undefined,
    42,
    {},
  ])('zastepuje %j sciezka domyslna', (raw) => {
    expect(safeReturnPath(raw)).toBe('/basket');
  });

  it('uzywa podanej sciezki zapasowej', () => {
    expect(safeReturnPath('https://evil.example', '/about')).toBe('/about');
  });
});
