import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createCartRepository } from '@/app/lib/cart-repository';
import { createOrderRepository } from '@/app/lib/order-repository';
import type { CheckoutResult } from '@/app/lib/order-types';
import { createPrisma, createTestUser, resolveTestDatabase, seedCartCatalog } from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
const orders = createOrderRepository(prisma);
const carts = createCartRepository(prisma);

const A = 'user-a';
const B = 'user-b';

beforeEach(async () => {
  await seedCartCatalog(prisma);
  await createTestUser(prisma, A);
  await createTestUser(prisma, B);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function fillCart(userId: string, lines: [productId: number, quantity: number][]) {
  await prisma.cart.create({
    data: {
      userId,
      items: { create: lines.map(([productId, quantity]) => ({ productId, quantity })) },
    },
  });
}

async function stockOf(productId: number): Promise<number> {
  return (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).amount;
}

const successes = (results: CheckoutResult[]) => results.filter((result) => result.ok);

describe('rownolegly checkout tego samego produktu', () => {
  it('dwa zakupy ostatniej sztuki przez roznych uzytkownikow: dokladnie jeden sie udaje', async () => {
    for (let round = 0; round < 12; round += 1) {
      await prisma.order.deleteMany();
      await prisma.cartItem.deleteMany();
      await prisma.cart.deleteMany();
      await prisma.product.update({ where: { id: 2 }, data: { amount: 1 } });
      await fillCart(A, [[2, 1]]);
      await fillCart(B, [[2, 1]]);

      const results = await Promise.all([
        orders.checkout(A, randomUUID()),
        orders.checkout(B, randomUUID()),
      ]);

      expect(successes(results), `runda ${round}`).toHaveLength(1);
      expect(results.find((result) => !result.ok)).toEqual({ ok: false, code: 'OUT_OF_STOCK', productId: 2 });
      expect(await stockOf(2)).toBe(0);
      expect(await prisma.order.count()).toBe(1);
      expect(await prisma.orderItem.aggregate({ _sum: { quantity: true } })).toMatchObject({ _sum: { quantity: 1 } });
      const loser = results[0].ok ? B : A;
      expect(await prisma.cartItem.count({ where: { cart: { userId: loser } } })).toBe(1);
    }
  });

  it('wielu kupujacych nie sprzedaje wiecej niz stan i nigdy nie schodzi ponizej zera', async () => {
    await prisma.product.update({ where: { id: 1 }, data: { amount: 5 } });
    const buyers = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
    for (const id of buyers) {
      await createTestUser(prisma, id);
      await fillCart(id, [[1, 2]]);
    }

    const results = await Promise.all(buyers.map((id) => orders.checkout(id, randomUUID())));

    expect(successes(results)).toHaveLength(2);
    expect(await stockOf(1)).toBe(1);
    expect(await prisma.order.count()).toBe(2);
  });

  it('odwrotna kolejnosc produktow w koszykach nie powoduje zakleszczenia', async () => {
    for (let round = 0; round < 10; round += 1) {
      await prisma.order.deleteMany();
      await prisma.cartItem.deleteMany();
      await prisma.cart.deleteMany();
      await prisma.product.updateMany({ where: { id: { in: [1, 4] } }, data: { amount: 50 } });
      await fillCart(A, [
        [1, 2],
        [4, 3],
      ]);
      await fillCart(B, [
        [4, 5],
        [1, 1],
      ]);

      const results = await Promise.all([orders.checkout(A, randomUUID()), orders.checkout(B, randomUUID())]);

      expect(successes(results), `runda ${round}`).toHaveLength(2);
      expect(await stockOf(1)).toBe(47);
      expect(await stockOf(4)).toBe(42);
    }
  });
});

describe('rownolegly checkout jednego uzytkownika', () => {
  it('to samo zadanie wyslane wielokrotnie tworzy jedno zamowienie', async () => {
    for (let round = 0; round < 8; round += 1) {
      await prisma.order.deleteMany();
      await prisma.cartItem.deleteMany();
      await prisma.cart.deleteMany();
      await prisma.product.update({ where: { id: 1 }, data: { amount: 5 } });
      await fillCart(A, [[1, 2]]);
      const key = randomUUID();

      const results = await Promise.all(Array.from({ length: 5 }, () => orders.checkout(A, key)));

      expect(results.every((result) => result.ok), `runda ${round}`).toBe(true);
      expect(results.filter((result) => result.ok && !result.replayed)).toHaveLength(1);
      expect(new Set(results.map((result) => result.ok && result.order.id)).size).toBe(1);
      expect(await prisma.order.count()).toBe(1);
      expect(await stockOf(1)).toBe(3);
    }
  });

  it('rozne klucze dla tego samego koszyka: jedno zamowienie, reszta dostaje pusty koszyk', async () => {
    await fillCart(A, [[1, 2]]);

    const results = await Promise.all(Array.from({ length: 4 }, () => orders.checkout(A, randomUUID())));

    expect(successes(results)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual(
      Array.from({ length: 3 }, () => ({ ok: false, code: 'EMPTY_CART' })),
    );
    expect(await stockOf(1)).toBe(3);
    expect(await prisma.order.count()).toBe(1);
  });
});

describe('checkout a rownolegla zmiana koszyka', () => {
  it('setQuantity i checkout: zamowienie zawiera dokladnie to, co zmniejszylo stan', async () => {
    for (let round = 0; round < 12; round += 1) {
      await prisma.order.deleteMany();
      await prisma.cartItem.deleteMany();
      await prisma.cart.deleteMany();
      await prisma.product.update({ where: { id: 1 }, data: { amount: 5 } });
      await fillCart(A, [[1, 2]]);
      const item = await prisma.cartItem.findFirstOrThrow({ where: { cart: { userId: A } } });

      const [checkout, change] = await Promise.all([
        orders.checkout(A, randomUUID()),
        carts.setQuantity(A, item.id, 4),
      ]);

      expect(checkout.ok, `runda ${round}`).toBe(true);
      const ordered = (await prisma.orderItem.findFirstOrThrow()).quantity;
      expect(await stockOf(1)).toBe(5 - ordered);
      if (change.ok) {
        expect(ordered).toBe(4);
      } else {
        expect(change).toEqual({ ok: false, code: 'NOT_FOUND' });
        expect(ordered).toBe(2);
      }
      expect(await prisma.cartItem.count({ where: { cart: { userId: A } } })).toBe(0);
    }
  });

  it('addProduct rownolegle z checkoutem nie gubi i nie dubluje towaru', async () => {
    for (let round = 0; round < 12; round += 1) {
      await prisma.order.deleteMany();
      await prisma.cartItem.deleteMany();
      await prisma.cart.deleteMany();
      await prisma.product.update({ where: { id: 1 }, data: { amount: 5 } });
      await fillCart(A, [[1, 2]]);

      const [checkout, add] = await Promise.all([orders.checkout(A, randomUUID()), carts.addProduct(A, 1)]);

      expect(checkout.ok, `runda ${round}`).toBe(true);
      expect(add.ok).toBe(true);
      const ordered = (await prisma.orderItem.findFirstOrThrow()).quantity;
      const remainingInCart = (await prisma.cartItem.findFirst({ where: { cart: { userId: A } } }))?.quantity ?? 0;
      expect(ordered + remainingInCart).toBe(3);
      expect(await stockOf(1)).toBe(5 - ordered);
      expect(await prisma.cartItem.count({ where: { cart: { userId: A } } })).toBeLessThanOrEqual(1);
    }
  });
});
