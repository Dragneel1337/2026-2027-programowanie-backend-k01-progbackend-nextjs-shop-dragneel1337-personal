import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createCartRepository } from '@/app/lib/cart-repository';
import type { CartOperationResult } from '@/app/lib/cart-types';
import { createPrisma, createTestUser, resolveTestDatabase, seedCartCatalog } from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
const repository = createCartRepository(prisma);

const A = 'user-a';
const B = 'user-b';

beforeAll(async () => {
  await seedCartCatalog(prisma);
});

beforeEach(async () => {
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.user.deleteMany();
  await createTestUser(prisma, A);
  await createTestUser(prisma, B);
});

afterAll(async () => {
  await prisma.$disconnect();
});

const successes = (results: CartOperationResult[]) => results.filter((result) => result.ok).length;

async function setStock(productId: number, amount: number) {
  await prisma.product.update({ where: { id: productId }, data: { amount } });
}

async function quantityOf(userId: string, productId: number): Promise<number | null> {
  const item = await prisma.cartItem.findFirst({ where: { productId, cart: { userId } } });
  return item?.quantity ?? null;
}

describe('rownolegle addProduct tego samego produktu przez tego samego uzytkownika', () => {
  it('dwa dodania przy wystarczajacym stanie daja +2 i jedna pozycje', async () => {
    await setStock(1, 5);
    const results = await Promise.all([repository.addProduct(A, 1), repository.addProduct(A, 1)]);

    expect(successes(results)).toBe(2);
    expect(await quantityOf(A, 1)).toBe(2);
    expect(await prisma.cartItem.count()).toBe(1);
    expect(await prisma.cart.count()).toBe(1);
  });

  it('przy jednej wolnej sztuce dokladnie jedno zadanie konczy sie powodzeniem', async () => {
    for (let round = 0; round < 15; round += 1) {
      await prisma.cartItem.deleteMany();
      await prisma.cart.deleteMany();
      await setStock(2, 1);

      const results = await Promise.all([repository.addProduct(A, 2), repository.addProduct(A, 2)]);

      expect(successes(results), `runda ${round}`).toBe(1);
      expect(results.find((result) => !result.ok)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
      expect(await quantityOf(A, 2)).toBe(1);
      expect(await prisma.cartItem.count()).toBe(1);
    }
  });

  it('przy 98 sztukach w koszyku dwa dodania daja 99 i jedno powodzenie', async () => {
    await setStock(4, 200);
    await repository.addProduct(A, 4);
    const item = await prisma.cartItem.findFirstOrThrow({ where: { productId: 4, cart: { userId: A } } });
    await repository.setQuantity(A, item.id, 98);

    const results = await Promise.all([repository.addProduct(A, 4), repository.addProduct(A, 4)]);

    expect(successes(results)).toBe(1);
    expect(results.find((result) => !result.ok)).toEqual({ ok: false, code: 'LIMIT_REACHED' });
    expect(await quantityOf(A, 4)).toBe(99);
  });

  it('wyscig tworzenia koszyka nowego uzytkownika daje jeden koszyk i jedna pozycje', async () => {
    await setStock(1, 5);
    const results = await Promise.all(Array.from({ length: 6 }, () => repository.addProduct(A, 1)));

    expect(successes(results)).toBe(5);
    expect(await prisma.cart.count({ where: { userId: A } })).toBe(1);
    expect(await prisma.cartItem.count()).toBe(1);
    expect(await quantityOf(A, 1)).toBe(5);
  });

  it('wiele rownoleglych dodan przy stanie N daje dokladnie N sukcesow i nie przekracza stanu', async () => {
    await setStock(1, 3);
    const results = await Promise.all(Array.from({ length: 10 }, () => repository.addProduct(A, 1)));

    expect(successes(results)).toBe(3);
    expect(await quantityOf(A, 1)).toBe(3);
    expect(await prisma.cartItem.count()).toBe(1);
  });
});

describe('polityka braku rezerwacji', () => {
  it('dwoch roznych uzytkownikow moze dodac ostatnia sztuke do swoich koszykow', async () => {
    await setStock(2, 1);
    const results = await Promise.all([repository.addProduct(A, 2), repository.addProduct(B, 2)]);

    expect(successes(results)).toBe(2);
    expect(await quantityOf(A, 2)).toBe(1);
    expect(await quantityOf(B, 2)).toBe(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: 2 } })).amount).toBe(1);
  });
});
