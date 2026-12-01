import { describe, expect, it } from 'vitest';
import { createProductRepository } from '../support/in-memory-product-repository';
import type { Product } from '@/app/lib/product-types';

function makeProduct(overrides: Partial<Product> & { id: number }): Product {
  return {
    code: `CODE${String(overrides.id).padStart(6, '0')}`,
    name: `Produkt ${overrides.id}`,
    type: 'cpu',
    price: 1000,
    amount: 5,
    description: 'Opis',
    date: '2026-10-01T10:00:00.000Z',
    image: '/images/cpu.webp',
    ...overrides,
  };
}

function frozenRepo(products: Product[]) {
  products.forEach((item) => Object.freeze(item));
  const frozen = Object.freeze(products);
  return { repo: createProductRepository(() => frozen), frozen };
}

describe('zapytania repozytorium bez mutowania danych wejściowych', () => {
  it('sortuje po nazwie, a remisy rozstrzyga po id', async () => {
    const { repo, frozen } = frozenRepo(
      [
        [2, 'ALFA'],
        [1, 'alfa'],
        [3, 'Beta'],
        [4, 'Zeta'],
        [5, 'Alfa'],
        [6, 'Łącznik'],
      ].map(([id, name]) => makeProduct({ id: id as number, name: name as string })),
    );
    const before = frozen.map((p) => p.id);

    const result = await repo.getProducts({ sort: 'name' });

    expect(result.map((p) => p.id)).toEqual([1, 2, 5, 3, 4, 6]);
    expect(frozen.map((p) => p.id)).toEqual(before);
  });

  it('sortuje od najnowszych, a remisy rozstrzyga po id', async () => {
    const { repo, frozen } = frozenRepo([
      makeProduct({ id: 4, date: '2026-01-01T00:00:00.000Z' }),
      makeProduct({ id: 3, date: '2026-03-01T00:00:00.000Z' }),
      makeProduct({ id: 2, date: '2026-03-01T00:00:00.000Z' }),
      makeProduct({ id: 1, date: '2025-12-31T23:59:59.999Z' }),
    ]);

    const result = await repo.getProducts({ sort: 'newest' });

    expect(result.map((p) => p.id)).toEqual([2, 3, 4, 1]);
    expect(frozen.map((p) => p.id)).toEqual([4, 3, 2, 1]);
  });

  it('łączy filtry kategorii i dostępności z sortowaniem', async () => {
    const { repo } = frozenRepo([
      makeProduct({ id: 1, type: 'cpu', amount: 5 }),
      makeProduct({ id: 2, type: 'gpu', amount: 0 }),
      makeProduct({ id: 3, type: 'gpu', amount: 2 }),
      makeProduct({ id: 4, type: 'ram', amount: 0 }),
    ]);

    const result = await repo.getProducts({ type: 'gpu', stock: 'available', sort: 'newest' });

    expect(result.map((p) => p.id)).toEqual([3]);
  });

  it('ucina wynik do limitu po sortowaniu', async () => {
    const { repo } = frozenRepo([
      makeProduct({ id: 1, date: '2026-01-01T00:00:00.000Z' }),
      makeProduct({ id: 2, date: '2026-03-01T00:00:00.000Z' }),
      makeProduct({ id: 3, date: '2026-02-01T00:00:00.000Z' }),
    ]);

    const result = await repo.getProducts({ sort: 'newest', limit: 2 });

    expect(result.map((p) => p.id)).toEqual([2, 3]);
  });

  it('dla kombinacji bez wyników zwraca pustą tablicę', async () => {
    const { repo } = frozenRepo([makeProduct({ id: 1, type: 'cpu', amount: 5 })]);

    await expect(repo.getProducts({ type: 'cpu', stock: 'unavailable' })).resolves.toEqual([]);
  });

  it('zwraca produkt ze stanem zero oraz null dla nieznanego id', async () => {
    const { repo } = frozenRepo([makeProduct({ id: 7, amount: 0 })]);

    expect((await repo.getProductById(7))?.amount).toBe(0);
    await expect(repo.getProductById(999)).resolves.toBeNull();
  });
});

describe('awaria źródła danych', () => {
  const failing = createProductRepository(() => {
    throw new Error('disk failure');
  });

  it('odrzuca Promise zamiast zwracać pustą listę lub null', async () => {
    await expect(failing.getProducts({})).rejects.toThrow('disk failure');
    await expect(failing.getProductById(1)).rejects.toThrow('disk failure');
  });
});
