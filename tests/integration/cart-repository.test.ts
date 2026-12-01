import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createCartRepository } from '@/app/lib/cart-repository';
import {
  createPrisma,
  createTestUser,
  resolveTestDatabase,
  seedCartCatalog,
} from './helpers';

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
  await prisma.product.update({ where: { id: 1 }, data: { amount: 5, price: 1999 } });
  await prisma.product.update({ where: { id: 2 }, data: { amount: 1 } });
  await createTestUser(prisma, A);
  await createTestUser(prisma, B);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function itemOf(userId: string, productId: number) {
  return prisma.cartItem.findFirst({ where: { productId, cart: { userId } } });
}

describe('odczyt koszyka', () => {
  it('dla uzytkownika bez koszyka zwraca pusty widok z suma zero i nie tworzy rekordu', async () => {
    expect(await repository.getCart(A)).toEqual({ items: [], total: 0, totalQuantity: 0 });
    expect(await prisma.cart.count()).toBe(0);
  });

  it('liczy ceny i sume z aktualnych danych produktow w groszach', async () => {
    await repository.addProduct(A, 1);
    await repository.addProduct(A, 1);
    await repository.addProduct(A, 2);

    let cart = await repository.getCart(A);
    expect(cart.items.map((line) => [line.productId, line.quantity, line.unitPrice, line.lineTotal])).toEqual([
      [1, 2, 1999, 3998],
      [2, 1, 500, 500],
    ]);
    expect(cart.total).toBe(4498);

    await prisma.product.update({ where: { id: 1 }, data: { price: 2500 } });
    cart = await repository.getCart(A);
    expect(cart.items[0].unitPrice).toBe(2500);
    expect(cart.total).toBe(5500);
  });

  it('liczy dokladnie przy najwyzszej cenie i ilosci', async () => {
    await repository.addProduct(A, 5);
    await repository.setQuantity(A, (await itemOf(A, 5))!.id, 99);
    expect((await repository.getCart(A)).total).toBe(99 * 2147483647);
  });

  it('nie zwraca pozycji innego uzytkownika', async () => {
    await repository.addProduct(B, 1);
    expect((await repository.getCart(A)).items).toEqual([]);
    expect((await repository.getCart(B)).items).toHaveLength(1);
  });
});

describe('addProduct', () => {
  it('tworzy koszyk przy pierwszym zapisie i zwieksza ilosc istniejacej pozycji bez duplikatu', async () => {
    expect(await prisma.cart.count()).toBe(0);

    expect(await repository.addProduct(A, 1)).toEqual({ ok: true, quantity: 1 });
    expect(await repository.addProduct(A, 1)).toEqual({ ok: true, quantity: 2 });

    expect(await prisma.cart.count()).toBe(1);
    expect(await prisma.cartItem.count()).toBe(1);
    expect((await itemOf(A, 1))?.quantity).toBe(2);
  });

  it('nie zmienia Product.amount, bo koszyk nie rezerwuje towaru', async () => {
    await repository.addProduct(A, 1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: 1 } })).amount).toBe(5);
  });

  it('odrzuca produkt niedostepny i nieistniejacy bez tworzenia koszyka', async () => {
    expect(await repository.addProduct(A, 3)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    expect(await repository.addProduct(A, 9999)).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(await prisma.cart.count()).toBe(0);
    expect(await prisma.cartItem.count()).toBe(0);
  });

  it('nie przekracza aktualnego stanu', async () => {
    expect(await repository.addProduct(A, 2)).toEqual({ ok: true, quantity: 1 });
    expect(await repository.addProduct(A, 2)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    expect((await itemOf(A, 2))?.quantity).toBe(1);
  });

  it('nie przekracza limitu 99 sztuk, nawet gdy stan jest wiekszy', async () => {
    await repository.addProduct(A, 4);
    await repository.setQuantity(A, (await itemOf(A, 4))!.id, 99);
    expect(await repository.addProduct(A, 4)).toEqual({ ok: false, code: 'LIMIT_REACHED' });
    expect((await itemOf(A, 4))?.quantity).toBe(99);
  });

  it('nie zmienia pozycji, gdy dodanie jest odrzucone', async () => {
    await repository.addProduct(A, 2);
    const before = await itemOf(A, 2);
    await repository.addProduct(A, 2);
    expect(await itemOf(A, 2)).toEqual(before);
  });

  it('odrzuca niepoprawne identyfikatory zamiast wykonywac zapytanie', async () => {
    for (const productId of [0, -1, 1.5, Number.NaN, 2147483648]) {
      await expect(repository.addProduct(A, productId), String(productId)).rejects.toThrow(RangeError);
    }
    expect(await prisma.cart.count()).toBe(0);
  });
});

describe('setQuantity', () => {
  it('ustawia ilosc we wlasnej pozycji', async () => {
    await repository.addProduct(A, 1);
    const item = (await itemOf(A, 1))!;
    expect(await repository.setQuantity(A, item.id, 4)).toEqual({ ok: true, quantity: 4 });
    expect((await itemOf(A, 1))?.quantity).toBe(4);
  });

  it('odrzuca ilosc ponad stan bez zmiany pozycji', async () => {
    await repository.addProduct(A, 1);
    const item = (await itemOf(A, 1))!;
    expect(await repository.setQuantity(A, item.id, 6)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    expect((await itemOf(A, 1))?.quantity).toBe(1);
  });

  it('odrzuca ilosci spoza zakresu 1-99 bez zmiany pozycji', async () => {
    await repository.addProduct(A, 4);
    const item = (await itemOf(A, 4))!;
    for (const quantity of [0, -1, 1.5, 100, Number.NaN]) {
      await expect(repository.setQuantity(A, item.id, quantity), String(quantity)).rejects.toThrow(RangeError);
    }
    expect((await itemOf(A, 4))?.quantity).toBe(1);
  });

  it('pozwala zmniejszyc pozycje po spadku stanu i pokazuje stan nadmiarowy', async () => {
    await repository.addProduct(A, 1);
    const item = (await itemOf(A, 1))!;
    await repository.setQuantity(A, item.id, 5);

    await prisma.product.update({ where: { id: 1 }, data: { amount: 2 } });
    const line = (await repository.getCart(A)).items[0];
    expect(line).toMatchObject({ quantity: 5, stock: 2, overStock: true, unavailable: false });

    expect(await repository.setQuantity(A, item.id, 5)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    expect(await repository.setQuantity(A, item.id, 2)).toEqual({ ok: true, quantity: 2 });

    await prisma.product.update({ where: { id: 1 }, data: { amount: 0 } });
    expect((await repository.getCart(A)).items[0]).toMatchObject({ unavailable: true, overStock: true });
    expect(await repository.removeItem(A, item.id)).toEqual({ ok: true, quantity: 0 });
  });
});

describe('removeItem', () => {
  it('usuwa wlasna pozycje, a ponowne usuniecie daje NOT_FOUND', async () => {
    await repository.addProduct(A, 1);
    const item = (await itemOf(A, 1))!;
    expect(await repository.removeItem(A, item.id)).toEqual({ ok: true, quantity: 0 });
    expect(await itemOf(A, 1)).toBeNull();
    expect(await repository.removeItem(A, item.id)).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(await prisma.cart.count()).toBe(1);
  });
});

describe('uzytkownik A i dane uzytkownika B', () => {
  it('podmiana ID pozycji nie daje zapisu ani usuniecia cudzej pozycji i wyglada jak nieistniejace ID', async () => {
    await repository.addProduct(B, 1);
    await repository.addProduct(B, 1);
    const itemB = (await itemOf(B, 1))!;
    const before = await prisma.cartItem.findMany({ orderBy: { id: 'asc' } });

    const missingId = itemB.id + 1000;
    const setForeign = await repository.setQuantity(A, itemB.id, 1);
    const setMissing = await repository.setQuantity(A, missingId, 1);
    const removeForeign = await repository.removeItem(A, itemB.id);
    const removeMissing = await repository.removeItem(A, missingId);

    expect(setForeign).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(setForeign).toEqual(setMissing);
    expect(removeForeign).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(removeForeign).toEqual(removeMissing);
    expect(await prisma.cartItem.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
    expect((await repository.getCart(B)).items[0].quantity).toBe(2);
  });

  it('A nie widzi i nie zmienia koszyka B przez zadne z publicznych wywolan', async () => {
    await repository.addProduct(B, 1);
    const itemB = (await itemOf(B, 1))!;

    await repository.addProduct(A, 1);
    const itemA = (await itemOf(A, 1))!;
    expect(itemA.id).not.toBe(itemB.id);
    expect(itemA.cartId).not.toBe(itemB.cartId);

    await repository.setQuantity(A, itemA.id, 3);
    expect((await itemOf(B, 1))?.quantity).toBe(1);
    expect((await repository.getCart(A)).items.map((line) => line.itemId)).toEqual([itemA.id]);
  });
});
