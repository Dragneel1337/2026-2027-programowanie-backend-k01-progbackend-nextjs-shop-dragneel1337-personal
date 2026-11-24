import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPrismaProductRepository } from '../../app/lib/prisma-product-repository';
import {
  createPrisma,
  insertCategories,
  insertProducts,
  LAB06_FIXTURE,
  openRawClient,
  resetData,
  resolveTestDatabase,
  runTsx,
} from './helpers';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
let client: pg.Client;
let categoryId = 0;

interface RawProduct {
  id: number;
  code: string;
  name: string;
  price: number;
  amount: number;
  categoryId: number;
}

function validRow(overrides: Partial<RawProduct> = {}): RawProduct {
  return { id: 500, code: 'RAWCODE001', name: 'Surowy', price: 100, amount: 1, categoryId, ...overrides };
}

async function insertRaw(row: RawProduct) {
  return client.query(
    `INSERT INTO "Product" ("id","code","name","description","image","price","amount","date","nameSortKey","categoryId","updatedAt")
     VALUES ($1,$2,$3,'opis','/images/cpu.webp',$4,$5,now(),lower($3),$6,now())`,
    [row.id, row.code, row.name, row.price, row.amount, row.categoryId],
  );
}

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

describe('zapis i ograniczenia', () => {
  beforeAll(async () => {
    client = await openRawClient(database.url);
  });

  beforeEach(async () => {
    await resetData(prisma);
    const ids = await insertCategories(prisma);
    categoryId = ids.get('cpu') ?? 0;
    await insertProducts(prisma, ids, LAB06_FIXTURE);
  });

  afterAll(async () => {
    await client.end();
    await prisma.$disconnect();
  });

  it('przyjmuje poprawny wiersz wstawiony surowym SQL', async () => {
    await insertRaw(validRow());
    const { rows } = await client.query('SELECT count(*)::int AS n FROM "Product" WHERE id = 500');
    expect(rows[0].n).toBe(1);
  });

  it('odrzuca ujemna cene', async () => {
    await expectSqlError(insertRaw(validRow({ price: -1 })), '23514', 'product_price_nonnegative');
  });

  it('odrzuca ujemny stan', async () => {
    await expectSqlError(insertRaw(validRow({ amount: -1 })), '23514', 'product_amount_nonnegative');
  });

  it('odrzuca niedodatnie ID', async () => {
    await expectSqlError(insertRaw(validRow({ id: 0 })), '23514', 'product_id_positive');
  });

  it('odrzuca niepoprawny format kodu i pusta nazwe', async () => {
    await expectSqlError(insertRaw(validRow({ code: 'abc' })), '23514', 'product_code_format');
    await expectSqlError(insertRaw(validRow({ name: '   ' })), '23514', 'product_name_not_blank');
  });

  it('odrzuca duplikat kodu produktu', async () => {
    await expectSqlError(insertRaw(validRow({ code: 'TST0000001' })), '23505', 'Product_code_key');
  });

  it('odrzuca duplikat ID produktu', async () => {
    await expectSqlError(insertRaw(validRow({ id: 1 })), '23505', 'Product_pkey');
  });

  it('odrzuca nieistniejaca kategorie', async () => {
    await expectSqlError(insertRaw(validRow({ categoryId: 999999 })), '23503', 'Product_categoryId_fkey');
  });

  it('blokuje usuniecie kategorii, do ktorej naleza produkty', async () => {
    await expectSqlError(client.query('DELETE FROM "Category" WHERE id = $1', [categoryId]), '23503');
  });

  it('odrzuca nieznany kod kategorii', async () => {
    await expectSqlError(
      client.query(`INSERT INTO "Category" ("code","name") VALUES ('monitor','Monitory')`),
      '23514',
      'category_code_known',
    );
  });

  it('odrzuca ujemny stan takze przy aktualizacji', async () => {
    await expectSqlError(client.query('UPDATE "Product" SET "amount" = -5 WHERE id = 1'), '23514');
    const { rows } = await client.query('SELECT amount FROM "Product" WHERE id = 1');
    expect(rows[0].amount).toBe(5);
  });

  it('trwale zapisuje poprawna zmiane stanu widoczna dla nowego polaczenia i repozytorium', async () => {
    const output = runTsx('scripts/set-amount.ts', ['1', '42'], database.url);
    expect(output).toContain('5 -> 42');

    const other = createPrisma(database.url);
    try {
      const repository = createPrismaProductRepository(other);
      expect((await repository.getProductById(1))?.amount).toBe(42);
      const available = await repository.getProducts({ stock: 'available', sort: 'name' });
      expect(available.find((p) => p.id === 1)?.amount).toBe(42);
    } finally {
      await other.$disconnect();
    }
  });

  it('skrypt zmiany stanu odrzuca wartosc ujemna, nieznane ID i niepoprawne dane', () => {
    expect(() => runTsx('scripts/set-amount.ts', ['1', '-3'], database.url)).toThrow();
    expect(() => runTsx('scripts/set-amount.ts', ['9999', '3'], database.url)).toThrow();
    expect(() => runTsx('scripts/set-amount.ts', ['abc', '3'], database.url)).toThrow();
    expect(() => runTsx('scripts/set-amount.ts', ['1', '1.5'], database.url)).toThrow();
  });

  it('wartosc ujemna nie zmienia zapisanego stanu', async () => {
    try {
      runTsx('scripts/set-amount.ts', ['2', '-1'], database.url);
    } catch {
      void 0;
    }
    const { rows } = await client.query('SELECT amount FROM "Product" WHERE id = 2');
    expect(rows[0].amount).toBe(5);
  });
});
