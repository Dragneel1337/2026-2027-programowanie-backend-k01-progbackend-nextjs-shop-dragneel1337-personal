import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { computeNameSortKey } from '@/app/lib/name-sort-key';
import { validateProducts } from '@/app/lib/product-validation';
import { createPrisma, resetData, resolveTestDatabase, runTsx } from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
const source = validateProducts(
  JSON.parse(readFileSync(path.resolve(import.meta.dirname, '..', '..', 'prisma', 'data', 'products.json'), 'utf-8')),
);

async function snapshot() {
  const products = await prisma.product.findMany({ orderBy: { id: 'asc' }, include: { category: true } });
  return products.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    nameSortKey: p.nameSortKey,
    price: p.price,
    amount: p.amount,
    date: p.date.toISOString(),
    category: p.category.code,
  }));
}

describe('seed', () => {
  beforeAll(async () => {
    await resetData(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('dwukrotne uruchomienie daje ten sam katalog bez duplikatow', async () => {
    runTsx('prisma/seed.ts', [], database.url);
    const first = await snapshot();
    const categoriesFirst = await prisma.category.findMany({ orderBy: { id: 'asc' } });

    runTsx('prisma/seed.ts', [], database.url);
    const second = await snapshot();
    const categoriesSecond = await prisma.category.findMany({ orderBy: { id: 'asc' } });

    expect(first).toHaveLength(100);
    expect(categoriesFirst.map((c) => c.code)).toEqual(['cpu', 'gpu', 'ram', 'disk']);
    expect(second).toEqual(first);
    expect(categoriesSecond).toEqual(categoriesFirst);
    expect(new Set(second.map((p) => p.code)).size).toBe(100);
  });

  it('nie tworzy uzytkownikow i nie kasuje uzytkownikow, kont, sesji ani koszykow', async () => {
    expect(await prisma.user.count()).toBe(0);

    await prisma.user.create({
      data: {
        id: 'seed-test-user',
        name: 'Seed Test',
        email: 'seed-test@example.test',
        accounts: { create: { id: 'seed-test-account', accountId: '1', providerId: 'github' } },
        sessions: {
          create: {
            id: 'seed-test-session',
            token: 'seed-test-token',
            expiresAt: new Date(Date.now() + 3_600_000),
          },
        },
        cart: { create: { items: { create: { productId: 1, quantity: 2 } } } },
      },
    });

    runTsx('prisma/seed.ts', [], database.url);

    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.account.count()).toBe(1);
    expect(await prisma.session.count()).toBe(1);
    expect(await prisma.cartItem.count()).toBe(1);
    expect((await prisma.cartItem.findFirstOrThrow()).quantity).toBe(2);
  });

  it('zachowuje ID, kody, ceny, stany, daty z milisekundami i klucze nazw', async () => {
    const stored = await snapshot();
    expect(stored).toEqual(
      source.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        nameSortKey: computeNameSortKey(p.name),
        price: p.price,
        amount: p.amount,
        date: p.date,
        category: p.type,
      })),
    );
    expect(stored.filter((p) => p.amount === 0).map((p) => p.id)).toEqual(
      source.filter((p) => p.amount === 0).map((p) => p.id),
    );
  });
});
