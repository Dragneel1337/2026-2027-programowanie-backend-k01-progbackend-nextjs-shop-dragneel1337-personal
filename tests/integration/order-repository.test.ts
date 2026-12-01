import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createOrderRepository } from '@/app/lib/order-repository';
import { ORDER_PAGE_SIZE } from '@/app/lib/order-validation';
import { createPrisma, createTestUser, resolveTestDatabase, seedCartCatalog } from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
const orders = createOrderRepository(prisma);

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
  await prisma.cart.upsert({
    where: { userId },
    create: {
      userId,
      items: { create: lines.map(([productId, quantity]) => ({ productId, quantity })) },
    },
    update: {
      items: {
        deleteMany: {},
        create: lines.map(([productId, quantity]) => ({ productId, quantity })),
      },
    },
  });
}

async function stockOf(productId: number): Promise<number> {
  return (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).amount;
}

async function snapshot() {
  return {
    products: await prisma.product.findMany({ orderBy: { id: 'asc' } }),
    carts: await prisma.cart.findMany({ orderBy: { id: 'asc' } }),
    cartItems: await prisma.cartItem.findMany({ orderBy: { id: 'asc' } }),
    orders: await prisma.order.findMany({ orderBy: { id: 'asc' } }),
    orderItems: await prisma.orderItem.findMany({ orderBy: { id: 'asc' } }),
  };
}

describe('checkout: zamowienie ze snapshotem', () => {
  it('tworzy zamowienie, zmniejsza stan i czysci tylko koszyk wlasciciela', async () => {
    await fillCart(A, [
      [1, 2],
      [4, 3],
    ]);
    await fillCart(B, [[4, 1]]);

    const result = await orders.checkout(A, randomUUID());

    expect(result).toEqual({
      ok: true,
      order: { id: 1, number: 'ZAM-00000001', total: 2 * 1999 + 3 * 100 },
      replayed: false,
    });
    expect(await stockOf(1)).toBe(3);
    expect(await stockOf(4)).toBe(197);
    expect(await prisma.cartItem.count({ where: { cart: { userId: A } } })).toBe(0);
    expect(await prisma.cartItem.count({ where: { cart: { userId: B } } })).toBe(1);

    const stored = await prisma.order.findUniqueOrThrow({ where: { id: 1 }, include: { items: { orderBy: { id: 'asc' } } } });
    expect(stored.userId).toBe(A);
    expect(stored.total).toBe(BigInt(4298));
    expect(stored.itemCount).toBe(5);
    expect(stored.items).toMatchObject([
      { productId: 1, productCode: 'TST0000001', productName: 'Procesor A', unitPrice: 1999, quantity: 2, lineTotal: BigInt(3998) },
      { productId: 4, productCode: 'TST0000004', productName: 'Dysk D', unitPrice: 100, quantity: 3, lineTotal: BigInt(300) },
    ]);
    const itemsTotal = stored.items.reduce((sum, item) => sum + item.lineTotal, BigInt(0));
    expect(itemsTotal).toBe(stored.total);
  });

  it('suma wiekszego zamowienia miesci sie w dokladnych groszach powyzej zakresu Int', async () => {
    await fillCart(A, [[5, 99]]);

    const result = await orders.checkout(A, randomUUID());

    expect(result).toMatchObject({ ok: true, order: { total: 99 * 2147483647 } });
    const stored = await prisma.order.findUniqueOrThrow({ where: { id: 1 } });
    expect(stored.total).toBe(BigInt(99) * BigInt(2147483647));
    expect(await stockOf(5)).toBe(0);
  });

  it('brak koszyka i pusty koszyk nie tworza zamowienia', async () => {
    expect(await orders.checkout(A, randomUUID())).toEqual({ ok: false, code: 'EMPTY_CART' });

    await prisma.cart.create({ data: { userId: A } });
    expect(await orders.checkout(A, randomUUID())).toEqual({ ok: false, code: 'EMPTY_CART' });

    expect(await prisma.order.count()).toBe(0);
  });

  it('niewystarczajacy stan odrzuca cale zamowienie bez zadnej zmiany', async () => {
    await fillCart(A, [
      [1, 3],
      [2, 1],
    ]);
    await prisma.product.update({ where: { id: 2 }, data: { amount: 0 } });
    const before = await snapshot();

    const result = await orders.checkout(A, randomUUID());

    expect(result).toEqual({ ok: false, code: 'OUT_OF_STOCK', productId: 2 });
    expect(await snapshot()).toEqual(before);
  });

  it('stan zmniejszony ponizej ilosci w koszyku blokuje zakup tej pozycji', async () => {
    await fillCart(A, [[1, 4]]);
    await prisma.product.update({ where: { id: 1 }, data: { amount: 3 } });
    const before = await snapshot();

    expect(await orders.checkout(A, randomUUID())).toEqual({ ok: false, code: 'OUT_OF_STOCK', productId: 1 });
    expect(await snapshot()).toEqual(before);
  });

  it('zakup calego pozostalego stanu zostawia zero, a nie wartosc ujemna', async () => {
    await fillCart(A, [[1, 5]]);

    expect(await orders.checkout(A, randomUUID())).toMatchObject({ ok: true });
    expect(await stockOf(1)).toBe(0);
  });

  it('cena zakupu pochodzi z bazy w chwili zakupu, a nie z wczesniejszego widoku koszyka', async () => {
    await fillCart(A, [[1, 2]]);
    await prisma.product.update({ where: { id: 1 }, data: { price: 2500 } });

    const result = await orders.checkout(A, randomUUID());

    expect(result).toMatchObject({ ok: true, order: { total: 5000 } });
  });
});

describe('checkout: ponowienie tego samego zadania', () => {
  it('ten sam klucz zwraca to samo zamowienie i nie zmniejsza stanu drugi raz', async () => {
    await fillCart(A, [[1, 2]]);
    const key = randomUUID();

    const first = await orders.checkout(A, key);
    const second = await orders.checkout(A, key);

    expect(first).toMatchObject({ ok: true, replayed: false });
    expect(second).toMatchObject({ ok: true, replayed: true });
    expect(second).toEqual({ ...first, replayed: true });
    expect(await prisma.order.count()).toBe(1);
    expect(await stockOf(1)).toBe(3);
  });

  it('ponowienie z nowa zawartoscia koszyka nie tworzy drugiego zamowienia i nie rusza koszyka', async () => {
    await fillCart(A, [[1, 1]]);
    const key = randomUUID();
    await orders.checkout(A, key);
    await fillCart(A, [[4, 2]]);

    const replay = await orders.checkout(A, key);

    expect(replay).toMatchObject({ ok: true, replayed: true });
    expect(await prisma.order.count()).toBe(1);
    expect(await prisma.cartItem.count({ where: { cart: { userId: A } } })).toBe(1);
    expect(await stockOf(4)).toBe(200);
  });

  it('klucz jest unikalny w obrebie uzytkownika, a nie globalnie', async () => {
    await fillCart(A, [[4, 1]]);
    await fillCart(B, [[4, 1]]);
    const key = randomUUID();

    const resultA = await orders.checkout(A, key);
    const resultB = await orders.checkout(B, key);

    expect(resultA).toMatchObject({ ok: true, replayed: false });
    expect(resultB).toMatchObject({ ok: true, replayed: false });
    expect(await prisma.order.count()).toBe(2);
  });

  it('odrzucony zakup nie zuzywa klucza', async () => {
    const key = randomUUID();
    await fillCart(A, [[2, 1]]);
    await prisma.product.update({ where: { id: 2 }, data: { amount: 0 } });
    expect(await orders.checkout(A, key)).toMatchObject({ ok: false });

    await prisma.product.update({ where: { id: 2 }, data: { amount: 1 } });
    expect(await orders.checkout(A, key)).toMatchObject({ ok: true, replayed: false });
  });

  it('odrzuca klucz o niepoprawnej dlugosci', async () => {
    await expect(orders.checkout(A, 'krotki')).rejects.toThrow(RangeError);
    await expect(orders.checkout(A, 'x'.repeat(65))).rejects.toThrow(RangeError);
    await expect(orders.checkout('', randomUUID())).rejects.toThrow(TypeError);
  });
});

describe('historia zamowien: wlasciciel', () => {
  async function placeOrder(userId: string, productId: number, quantity: number) {
    await fillCart(userId, [[productId, quantity]]);
    const result = await orders.checkout(userId, randomUUID());
    if (!result.ok) {
      throw new Error('checkout failed');
    }
    return result.order;
  }

  it('lista zawiera wylacznie zamowienia wlasciciela, od najnowszego', async () => {
    const first = await placeOrder(A, 1, 1);
    const foreign = await placeOrder(B, 4, 2);
    const second = await placeOrder(A, 4, 3);

    const page = await orders.listOrders(A, 1);

    expect(page.orders.map((order) => order.id)).toEqual([second.id, first.id]);
    expect(page.orders.map((order) => order.id)).not.toContain(foreign.id);
    expect(page).toMatchObject({ page: 1, pageSize: ORDER_PAGE_SIZE, totalOrders: 2, totalPages: 1 });
    expect(page.orders[0]).toMatchObject({ number: second.number, total: 300, itemCount: 3 });
    expect((await orders.listOrders(B, 1)).orders.map((order) => order.id)).toEqual([foreign.id]);
  });

  it('uzytkownik bez zamowien dostaje pusta strone', async () => {
    expect(await orders.listOrders(A, 1)).toEqual({
      orders: [],
      page: 1,
      pageSize: ORDER_PAGE_SIZE,
      totalOrders: 0,
      totalPages: 1,
    });
  });

  it('dzieli zamowienia na strony i nie gubi ani nie dubluje pozycji', async () => {
    const placed: number[] = [];
    for (let i = 0; i < ORDER_PAGE_SIZE + 2; i += 1) {
      placed.push((await placeOrder(A, 4, 1)).id);
    }

    const first = await orders.listOrders(A, 1);
    const second = await orders.listOrders(A, 2);
    const beyond = await orders.listOrders(A, 3);

    expect(first.orders).toHaveLength(ORDER_PAGE_SIZE);
    expect(second.orders).toHaveLength(2);
    expect(beyond.orders).toEqual([]);
    expect(first.totalPages).toBe(2);
    expect([...first.orders, ...second.orders].map((order) => order.id)).toEqual([...placed].reverse());
  });

  it('szczegoly zwraca tylko wlascicielowi, a cudze i nieistniejace id daja ten sam wynik', async () => {
    const mine = await placeOrder(A, 1, 2);
    const theirs = await placeOrder(B, 4, 1);

    const details = await orders.getOrder(A, mine.id);
    expect(details).toMatchObject({
      id: mine.id,
      number: mine.number,
      total: 3998,
      itemCount: 2,
      items: [{ productId: 1, code: 'TST0000001', name: 'Procesor A', unitPrice: 1999, quantity: 2, lineTotal: 3998 }],
    });
    expect(await orders.getOrder(A, theirs.id)).toBeNull();
    expect(await orders.getOrder(A, 999999)).toBeNull();
    await expect(orders.getOrder(A, 0)).rejects.toThrow(RangeError);
    await expect(orders.getOrder(A, 2147483648)).rejects.toThrow(RangeError);
    await expect(orders.listOrders(A, 0)).rejects.toThrow(RangeError);
  });

  it('podmiana identyfikatora na zamowienie B nie zmienia danych B', async () => {
    await placeOrder(A, 1, 1);
    const theirs = await placeOrder(B, 4, 2);
    const before = await snapshot();

    await orders.getOrder(A, theirs.id);
    await orders.listOrders(A, 1);

    expect(await snapshot()).toEqual(before);
  });

  it('zmiana ceny i nazwy produktu nie zmienia utrwalonego zamowienia', async () => {
    const placed = await placeOrder(A, 1, 2);
    const before = await orders.getOrder(A, placed.id);

    await prisma.product.update({ where: { id: 1 }, data: { price: 99999, name: 'Zmieniona nazwa' } });

    expect(await orders.getOrder(A, placed.id)).toEqual(before);
    expect((await orders.listOrders(A, 1)).orders[0].total).toBe(3998);
  });

  it('usuniecie produktu zachowuje snapshot, a pozycja traci tylko powiazanie', async () => {
    const placed = await placeOrder(A, 1, 2);
    const before = await orders.getOrder(A, placed.id);

    await prisma.product.delete({ where: { id: 1 } });

    const after = await orders.getOrder(A, placed.id);
    expect(after?.items[0].productId).toBeNull();
    expect(after).toEqual({
      ...before,
      items: before?.items.map((item) => ({ ...item, productId: null })),
    });
  });
});

describe('ograniczenia SQL zamowien poza walidatorem', () => {
  async function insertOrder(overrides: { number?: string; requestKey?: string; total?: number; itemCount?: number }) {
    const number = overrides.number ?? 'ZAM-00000099';
    const requestKey = overrides.requestKey ?? randomUUID();
    const total = overrides.total ?? 100;
    const itemCount = overrides.itemCount ?? 1;
    return prisma.$executeRaw`
      INSERT INTO "Order" ("number", "requestKey", "userId", "total", "itemCount")
      VALUES (${number}, ${requestKey}, ${A}, ${total}::bigint, ${itemCount}::int)
    `;
  }

  async function insertItem(
    orderId: number,
    values: { quantity?: number; unitPrice?: number; lineTotal?: number; code?: string; name?: string },
  ) {
    const quantity = values.quantity ?? 1;
    const unitPrice = values.unitPrice ?? 100;
    const lineTotal = values.lineTotal ?? quantity * unitPrice;
    const code = values.code ?? 'KOD';
    const name = values.name ?? 'Nazwa';
    return prisma.$executeRaw`
      INSERT INTO "OrderItem" ("orderId", "productId", "productCode", "productName", "unitPrice", "quantity", "lineTotal")
      VALUES (${orderId}::int, 1, ${code}, ${name}, ${unitPrice}::int, ${quantity}::int, ${lineTotal}::bigint)
    `;
  }

  it('poprawny wiersz przechodzi, a bledne naglowki sa odrzucane', async () => {
    await expect(insertOrder({})).resolves.toBe(1);
    await expect(insertOrder({ number: 'NR-1', requestKey: randomUUID() })).rejects.toThrow();
    await expect(insertOrder({ number: 'ZAM-1' })).rejects.toThrow();
    await expect(insertOrder({ number: 'ZAM-00000100', requestKey: 'krotki' })).rejects.toThrow();
    await expect(insertOrder({ number: 'ZAM-00000101', total: -1 })).rejects.toThrow();
    await expect(insertOrder({ number: 'ZAM-00000102', itemCount: 0 })).rejects.toThrow();
  });

  it('numer zamowienia i para uzytkownik-klucz sa unikalne', async () => {
    const key = randomUUID();
    await insertOrder({ number: 'ZAM-00000200', requestKey: key });

    await expect(insertOrder({ number: 'ZAM-00000200', requestKey: randomUUID() })).rejects.toThrow();
    await expect(insertOrder({ number: 'ZAM-00000201', requestKey: key })).rejects.toThrow();
  });

  it('pozycja odrzuca ilosc 0 i 100, ujemna cene, niespojna wartosc i puste snapshoty', async () => {
    await insertOrder({});
    const orderId = (await prisma.order.findFirstOrThrow()).id;

    await expect(insertItem(orderId, {})).resolves.toBe(1);
    await expect(insertItem(orderId, { quantity: 0, lineTotal: 0 })).rejects.toThrow();
    await expect(insertItem(orderId, { quantity: 100, lineTotal: 10000 })).rejects.toThrow();
    await expect(insertItem(orderId, { unitPrice: -1, lineTotal: -1 })).rejects.toThrow();
    await expect(insertItem(orderId, { quantity: 2, unitPrice: 100, lineTotal: 199 })).rejects.toThrow();
    await expect(insertItem(orderId, { code: ' ' })).rejects.toThrow();
    await expect(insertItem(orderId, { name: '' })).rejects.toThrow();
  });

  it('ten sam produkt nie moze wystapic dwa razy w jednym zamowieniu', async () => {
    await insertOrder({});
    const orderId = (await prisma.order.findFirstOrThrow()).id;
    await insertItem(orderId, {});

    await expect(insertItem(orderId, {})).rejects.toThrow();
  });

  it('uzytkownik z zamowieniami nie moze zostac usuniety, a usuniecie zamowienia usuwa pozycje', async () => {
    await fillCart(A, [[4, 1]]);
    await orders.checkout(A, randomUUID());

    await expect(prisma.user.delete({ where: { id: A } })).rejects.toThrow();
    expect(await prisma.order.count()).toBe(1);

    await prisma.order.deleteMany();
    expect(await prisma.orderItem.count()).toBe(0);
    await expect(prisma.user.delete({ where: { id: A } })).resolves.toBeDefined();
  });
});
