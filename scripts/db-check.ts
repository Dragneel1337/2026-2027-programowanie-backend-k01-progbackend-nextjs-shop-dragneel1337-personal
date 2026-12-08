import 'dotenv/config';
import pg from 'pg';
import { redactSecrets } from '../app/lib/server-log';
import { describeTarget } from './db-target';

const EXPECTED_TABLES = [
  'Account',
  'Cart',
  'CartItem',
  'Category',
  'Order',
  'OrderItem',
  'Product',
  'Session',
  'User',
  'Verification',
  '_prisma_migrations',
];

async function count(client: pg.Client, table: string): Promise<string> {
  const { rows } = await client.query<{ count: string }>(`SELECT count(*)::text AS count FROM "${table}"`);
  return rows[0].count;
}

function clientUsesTls(client: pg.Client): boolean {
  const { connection } = client as unknown as { connection?: { stream?: { encrypted?: boolean } } };
  return connection?.stream?.encrypted === true;
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }
  const target = describeTarget(connectionString);
  console.log(`Cel: ${target.masked}`);
  console.log(`Host: ${target.host}, baza: ${target.database}, rola: ${target.user}, pooler: ${target.pooled ? 'tak' : 'nie'}`);

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const server = await client.query<{ version: string }>(`SELECT current_setting('server_version') AS version`);
    console.log(
      `PostgreSQL: ${server.rows[0].version}, TLS klienta: ${clientUsesTls(client) ? 'tak' : 'nie'}, sslmode: ${target.sslmode}`,
    );

    const tables = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    const present = new Set(tables.rows.map((row) => row.table_name));
    const missing = EXPECTED_TABLES.filter((name) => !present.has(name));
    console.log(`Tabele: ${[...present].join(', ') || '(brak)'}`);
    console.log(`Brakujace tabele: ${missing.join(', ') || 'brak'}`);

    if (present.has('Product')) {
      const collation = await client.query<{ collation_name: string | null }>(
        `SELECT collation_name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'Product' AND column_name = 'nameSortKey'`,
      );
      console.log(`Kolacja Product.nameSortKey: ${collation.rows[0]?.collation_name ?? '(domyslna)'}`);
    }

    const checks = await client.query<{ conname: string }>(
      `SELECT conname FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND contype = 'c' ORDER BY conname`,
    );
    console.log(`Ograniczenia CHECK (${checks.rows.length}): ${checks.rows.map((row) => row.conname).join(', ')}`);

    for (const table of ['Category', 'Product', 'User', 'Session', 'Cart', 'CartItem', 'Order']) {
      if (present.has(table)) {
        console.log(`Wiersze ${table}: ${await count(client, table)}`);
      }
    }

    if (present.has('_prisma_migrations')) {
      const migrations = await client.query<{ migration_name: string; finished: boolean; rolled_back: boolean }>(
        `SELECT migration_name, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS rolled_back
         FROM _prisma_migrations ORDER BY started_at`,
      );
      for (const row of migrations.rows) {
        const status = row.rolled_back ? 'wycofana' : row.finished ? 'zastosowana' : 'NIEUKONCZONA';
        console.log(`Migracja ${row.migration_name}: ${status}`);
      }
    } else {
      console.log('Migracje: tabela _prisma_migrations nie istnieje (pusta baza)');
    }
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`db:check nie powiodl sie: ${redactSecrets(message)}`);
  process.exitCode = 1;
});
