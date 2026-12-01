import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  dropDatabase,
  openRawClient,
  recreateDatabase,
  resolveTestDatabase,
  runMigrateDeploy,
  withDatabaseName,
} from './helpers';

const database = resolveTestDatabase();
const scratchName = `${database.name.replace(/_test$/, '')}_migrations_test`;
const scratchUrl = withDatabaseName(database.url, scratchName);

describe('migracje na pustej bazie', () => {
  beforeAll(async () => {
    await recreateDatabase(database.adminUrl, scratchName);
    runMigrateDeploy(scratchUrl);
  });

  afterAll(async () => {
    await dropDatabase(database.adminUrl, scratchName);
  });

  it('odtwarza tabele, ograniczenia i klucz obcy wylacznie z historii migracji', async () => {
    const client = await openRawClient(scratchUrl);
    try {
      const { rows } = await client.query<{ conname: string; contype: string }>(
        `SELECT conname, contype FROM pg_constraint WHERE connamespace = 'public'::regnamespace`,
      );
      const names = rows.map((row) => row.conname);
      expect(names).toEqual(
        expect.arrayContaining([
          'Category_pkey',
          'Product_pkey',
          'Product_categoryId_fkey',
          'category_code_known',
          'category_name_not_blank',
          'product_id_positive',
          'product_code_format',
          'product_name_not_blank',
          'product_price_nonnegative',
          'product_amount_nonnegative',
          'User_pkey',
          'Cart_userId_fkey',
          'CartItem_cartId_fkey',
          'CartItem_productId_fkey',
          'cartitem_quantity_range',
          'Session_pkey',
          'Account_pkey',
          'Verification_pkey',
          'Session_userId_fkey',
          'Account_userId_fkey',
          'Order_pkey',
          'OrderItem_pkey',
          'Order_userId_fkey',
          'OrderItem_orderId_fkey',
          'OrderItem_productId_fkey',
          'order_number_format',
          'order_request_key_length',
          'order_total_nonnegative',
          'order_item_count_positive',
          'orderitem_quantity_range',
          'orderitem_unit_price_nonnegative',
          'orderitem_line_total_exact',
          'orderitem_snapshot_not_blank',
        ]),
      );

      const unique = await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexdef LIKE 'CREATE UNIQUE INDEX%'`,
      );
      expect(unique.rows.map((row) => row.indexname)).toEqual(
        expect.arrayContaining([
          'Category_code_key',
          'Category_name_key',
          'Product_code_key',
          'User_email_key',
          'Cart_userId_key',
          'Session_token_key',
          'CartItem_cartId_productId_key',
          'Order_number_key',
          'Order_userId_requestKey_key',
          'OrderItem_orderId_productId_key',
        ]),
      );
    } finally {
      await client.end();
    }
  });

  it('ustawia COLLATE "C" dla kolumny nameSortKey', async () => {
    const client = await openRawClient(scratchUrl);
    try {
      const { rows } = await client.query<{ collation_name: string | null }>(
        `SELECT collation_name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'Product' AND column_name = 'nameSortKey'`,
      );
      expect(rows[0]?.collation_name).toBe('C');
    } finally {
      await client.end();
    }
  });

  it('ponowne migrate deploy nie ma nic do zastosowania', () => {
    const output = runMigrateDeploy(scratchUrl);
    expect(output).toContain('No pending migrations to apply');
  });
});
