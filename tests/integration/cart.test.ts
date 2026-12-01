import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import {
  createPrisma,
  insertCategories,
  insertProducts,
  LAB06_FIXTURE,
  openRawClient,
  resetData,
  resolveTestDatabase,
} from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
let client: pg.Client;
let cartId = 0;

async function expectSqlError(promise: Promise<unknown>, code: string, constraint?: string) {
  const error = (await promise.then(
    () => null,
    (e: unknown) => e,
  )) as { code?: string; constraint?: string } | null;
  expect(error, 'oczekiwano bledu bazy').not.toBeNull();
  expect(error?.code).toBe(code);
  if (constraint) {
    expect(error?.constraint).toBe(constraint);
  }
}

function insertUser(id: string, email: string) {
  return client.query(
    `INSERT INTO "User" ("id","name","email","updatedAt") VALUES ($1,'Jan Kowalski',$2,now())`,
    [id, email],
  );
}

function insertItem(cart: number, productId: number, quantity: number) {
  return client.query(
    `INSERT INTO "CartItem" ("cartId","productId","quantity","updatedAt") VALUES ($1,$2,$3,now())`,
    [cart, productId, quantity],
  );
}

async function count(table: string): Promise<number> {
  const { rows } = await client.query(`SELECT count(*)::int AS n FROM "${table}"`);
  return rows[0].n;
}

describe('model koszyka', () => {
  beforeAll(async () => {
    client = await openRawClient(database.url);
  });

  beforeEach(async () => {
    await resetData(prisma);
    const categoryIds = await insertCategories(prisma);
    await insertProducts(prisma, categoryIds, LAB06_FIXTURE);
    await insertUser('u1', 'jan@example.com');
    const { rows } = await client.query(
      `INSERT INTO "Cart" ("userId","updatedAt") VALUES ('u1', now()) RETURNING id`,
    );
    cartId = rows[0].id;
  });

  afterAll(async () => {
    await client.end();
    await prisma.$disconnect();
  });

  it('tworzy uzytkownika zgodnego z Better Auth bez hasla, z wartosciami domyslnymi', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: 'u1' } });
    expect(user).toMatchObject({ id: 'u1', name: 'Jan Kowalski', email: 'jan@example.com', emailVerified: false, image: null });
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('wymaga unikalnego adresu e-mail i nazwy uzytkownika', async () => {
    await expectSqlError(insertUser('u2', 'jan@example.com'), '23505', 'User_email_key');
    await expectSqlError(
      client.query(`INSERT INTO "User" ("id","email","updatedAt") VALUES ('u3','x@example.com', now())`),
      '23502',
    );
  });

  it('pozwala na jeden koszyk na uzytkownika', async () => {
    await expectSqlError(
      client.query(`INSERT INTO "Cart" ("userId","updatedAt") VALUES ('u1', now())`),
      '23505',
      'Cart_userId_key',
    );
  });

  it('odrzuca koszyk nieistniejacego uzytkownika', async () => {
    await expectSqlError(
      client.query(`INSERT INTO "Cart" ("userId","updatedAt") VALUES ('brak', now())`),
      '23503',
      'Cart_userId_fkey',
    );
  });

  it('nie dopuszcza powtorzenia pary koszyk-produkt', async () => {
    await insertItem(cartId, 1, 2);
    await expectSqlError(insertItem(cartId, 1, 3), '23505', 'CartItem_cartId_productId_key');
    await insertItem(cartId, 2, 3);
    expect(await count('CartItem')).toBe(2);
  });

  it('wymusza ilosc od 1 do 99 takze przy pominieciu walidatora', async () => {
    await expectSqlError(insertItem(cartId, 1, 0), '23514', 'cartitem_quantity_range');
    await expectSqlError(insertItem(cartId, 1, -1), '23514', 'cartitem_quantity_range');
    await expectSqlError(insertItem(cartId, 1, 100), '23514', 'cartitem_quantity_range');
    await insertItem(cartId, 1, 1);
    await insertItem(cartId, 2, 99);
    expect(await count('CartItem')).toBe(2);
    await expectSqlError(
      client.query(`UPDATE "CartItem" SET "quantity" = 100 WHERE "productId" = 1`),
      '23514',
      'cartitem_quantity_range',
    );
  });

  it('odrzuca pozycje z nieistniejacym produktem', async () => {
    await expectSqlError(insertItem(cartId, 9999, 1), '23503', 'CartItem_productId_fkey');
  });

  it('usuniecie koszyka usuwa jego pozycje, ale nie produkty ani uzytkownika', async () => {
    await insertItem(cartId, 1, 2);
    await insertItem(cartId, 2, 1);
    await client.query('DELETE FROM "Cart" WHERE id = $1', [cartId]);
    expect(await count('CartItem')).toBe(0);
    expect(await count('Product')).toBe(LAB06_FIXTURE.length);
    expect(await count('User')).toBe(1);
  });

  it('usuniecie uzytkownika usuwa koszyk i pozycje', async () => {
    await insertItem(cartId, 1, 2);
    await client.query(`DELETE FROM "User" WHERE id = 'u1'`);
    expect(await count('Cart')).toBe(0);
    expect(await count('CartItem')).toBe(0);
  });

  it('usuniecie uzytkownika usuwa jego sesje i konta dostawcow, ale nie cudze', async () => {
    await insertUser('u2', 'ewa@example.com');
    const future = new Date(Date.now() + 3_600_000);
    await client.query(
      `INSERT INTO "Session" ("id","expiresAt","token","userId","updatedAt") VALUES
         ('s1', $1, 'token-1', 'u1', now()), ('s2', $1, 'token-2', 'u2', now())`,
      [future],
    );
    await client.query(
      `INSERT INTO "Account" ("id","accountId","providerId","userId","updatedAt") VALUES
         ('acc1', '1', 'github', 'u1', now()), ('acc2', '2', 'github', 'u2', now())`,
    );

    await client.query(`DELETE FROM "User" WHERE id = 'u1'`);

    expect((await client.query(`SELECT "id" FROM "Session"`)).rows).toEqual([{ id: 's2' }]);
    expect((await client.query(`SELECT "id" FROM "Account"`)).rows).toEqual([{ id: 'acc2' }]);
  });

  it('wymusza unikalny token sesji i istniejacego uzytkownika sesji', async () => {
    const future = new Date(Date.now() + 3_600_000);
    const insertSession = (id: string, token: string, userId: string) =>
      client.query(
        `INSERT INTO "Session" ("id","expiresAt","token","userId","updatedAt") VALUES ($1, $2, $3, $4, now())`,
        [id, future, token, userId],
      );

    await insertSession('s1', 'same-token', 'u1');
    await expectSqlError(insertSession('s2', 'same-token', 'u1'), '23505', 'Session_token_key');
    await expectSqlError(insertSession('s3', 'other-token', 'missing-user'), '23503', 'Session_userId_fkey');
    expect(await count('Session')).toBe(1);
  });

  it('blokuje usuniecie produktu znajdujacego sie w koszyku', async () => {
    await insertItem(cartId, 1, 2);
    await expectSqlError(client.query('DELETE FROM "Product" WHERE id = 1'), '23503', 'CartItem_productId_fkey');
    expect(await count('Product')).toBe(LAB06_FIXTURE.length);
  });

  it('odczytuje koszyk z pozycjami i produktami przez Prisma', async () => {
    await insertItem(cartId, 3, 4);
    const cart = await prisma.cart.findUniqueOrThrow({
      where: { userId: 'u1' },
      include: { items: { include: { product: { select: { id: true, name: true } } } } },
    });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ quantity: 4, product: { id: 3, name: 'Beta' } });
  });
});
