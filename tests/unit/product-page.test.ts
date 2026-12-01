import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getProductById: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('@/app/lib/products', () => ({
  productRepository: { getProductById: mocks.getProductById, getProducts: vi.fn() },
}));

vi.mock('@/app/components/AddToCartButton', () => ({
  default: () => null,
}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
}));

vi.mock('next/server', () => ({
  connection: vi.fn(async () => undefined),
}));

import ProductPage, { generateMetadata } from '@/app/product-list/[id]/page';

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  mocks.getProductById.mockReset();
  mocks.notFound.mockClear();
});

describe('brak produktu', () => {
  it.each(['abc', '12abc', '0', '-1', '01', '2147483648'])(
    'dla błędnego id %j wywołuje notFound() bez odczytu repozytorium',
    async (id) => {
      await expect(ProductPage(params(id))).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mocks.getProductById).not.toHaveBeenCalled();
    },
  );

  it('dla nieznanego poprawnego id wywołuje notFound()', async () => {
    mocks.getProductById.mockResolvedValue(null);
    await expect(ProductPage(params('9999'))).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('awaria repozytorium', () => {
  it('podczas odczytu szczegółów pozostaje awarią i nie udaje braku produktu', async () => {
    mocks.getProductById.mockRejectedValue(new Error('repo down'));
    await expect(ProductPage(params('5'))).rejects.toThrow('repo down');
    expect(mocks.notFound).not.toHaveBeenCalled();
  });

  it('podczas generateMetadata pozostaje awarią i nie udaje braku produktu', async () => {
    mocks.getProductById.mockRejectedValue(new Error('repo down'));
    await expect(generateMetadata(params('5'))).rejects.toThrow('repo down');
    expect(mocks.notFound).not.toHaveBeenCalled();
  });
});
