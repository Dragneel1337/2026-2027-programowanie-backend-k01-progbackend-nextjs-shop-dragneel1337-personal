import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createProductRepository } from '../support/in-memory-product-repository';
import { createPrismaProductRepository } from '@/app/lib/prisma-product-repository';
import type { Product, ProductCriteria } from '@/app/lib/product-types';
import {
  createPrisma,
  insertCategories,
  insertProducts,
  LAB06_FIXTURE,
  resetData,
  resolveTestDatabase,
} from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
const repository = createPrismaProductRepository(prisma);

function toDomain(fixture: (typeof LAB06_FIXTURE)[number]): Product {
  return {
    id: fixture.id,
    code: `TST${String(fixture.id).padStart(7, '0')}`,
    name: fixture.name,
    type: fixture.type,
    price: fixture.price ?? 10000,
    amount: fixture.amount,
    description: `Opis ${fixture.name}`,
    date: fixture.date,
    image: `/images/${fixture.type}.webp`,
  };
}

const ids = (products: Product[]) => products.map((p) => p.id);

describe('repozytorium Prisma', () => {
  beforeAll(async () => {
    await resetData(prisma);
    const categoryIds = await insertCategories(prisma);
    await insertProducts(prisma, categoryIds, LAB06_FIXTURE);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('sortuje po nazwie bajtami UTF-8, a remisy rozstrzyga po id', async () => {
    expect(ids(await repository.getProducts({ sort: 'name' }))).toEqual([1, 2, 5, 3, 4, 7, 8, 6]);
  });

  it('sortuje od najnowszych, a remisy rozstrzyga po id', async () => {
    expect(ids(await repository.getProducts({ sort: 'newest' }))).toEqual([5, 6, 3, 1, 2, 7, 8, 4]);
  });

  it('laczy filtry kategorii i dostepnosci z sortowaniem', async () => {
    expect(ids(await repository.getProducts({ type: 'cpu', sort: 'name' }))).toEqual([1, 2, 6]);
    expect(ids(await repository.getProducts({ stock: 'unavailable', sort: 'name' }))).toEqual([4, 7]);
    expect(ids(await repository.getProducts({ type: 'gpu', stock: 'available', sort: 'newest' }))).toEqual([3]);
    expect(ids(await repository.getProducts({ type: 'ram', stock: 'unavailable', sort: 'newest' }))).toEqual([4]);
  });

  it('zwraca pusty wynik, gdy nic nie pasuje', async () => {
    expect(await repository.getProducts({ type: 'disk', stock: 'unavailable', sort: 'name' })).toEqual([]);
  });

  it('ogranicza liczbe wynikow po sortowaniu, bez zmiany kolejnosci', async () => {
    expect(ids(await repository.getProducts({ sort: 'newest', limit: 3 }))).toEqual([5, 6, 3]);
    expect(ids(await repository.getProducts({ stock: 'available', sort: 'newest', limit: 2 }))).toEqual([5, 6]);
    expect(ids(await repository.getProducts({ sort: 'name', limit: 100 }))).toEqual([1, 2, 5, 3, 4, 7, 8, 6]);
  });

  it('odrzuca nieprawidlowy limit zamiast zmieniac kierunek lub zakres wyniku', async () => {
    for (const limit of [0, -1, 1.5, Number.NaN, 2147483648]) {
      await expect(repository.getProducts({ limit }), String(limit)).rejects.toThrow(RangeError);
    }
  });

  it('daje te same wyniki co adapter pamieciowy dla wszystkich kombinacji kryteriow', async () => {
    const memory = createProductRepository(() => LAB06_FIXTURE.map(toDomain));
    const types: ProductCriteria['type'][] = [undefined, 'cpu', 'gpu', 'ram', 'disk'];
    const stocks: ProductCriteria['stock'][] = [undefined, 'available', 'unavailable'];
    const sorts: ProductCriteria['sort'][] = ['name', 'newest'];

    for (const type of types) {
      for (const stock of stocks) {
        for (const sort of sorts) {
          const criteria: ProductCriteria = { type, stock, sort };
          expect(await repository.getProducts(criteria), JSON.stringify(criteria)).toEqual(
            await memory.getProducts(criteria),
          );
        }
      }
    }
  });

  it('zwraca model domenowy z kategoria jako type, cena w groszach i data z milisekundami', async () => {
    expect(await repository.getProductById(1)).toEqual(toDomain(LAB06_FIXTURE[0]));
    expect((await repository.getProductById(3))?.date).toBe('2026-03-01T10:00:00.124Z');
  });

  it('obsluguje produkt o stanie zero, nieznane ID i ID spoza zakresu', async () => {
    expect((await repository.getProductById(7))?.amount).toBe(0);
    expect(await repository.getProductById(9999)).toBeNull();
    expect(await repository.getProductById(0)).toBeNull();
    expect(await repository.getProductById(-1)).toBeNull();
    expect(await repository.getProductById(2147483648)).toBeNull();
    expect(await repository.getProductById(1.5)).toBeNull();
  });
});
