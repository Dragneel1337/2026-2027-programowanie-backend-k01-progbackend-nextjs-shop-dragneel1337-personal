import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '@/generated/prisma/client';
import { computeNameSortKey } from '@/app/lib/name-sort-key';

const root = path.resolve(import.meta.dirname, '..', '..');

export interface TestDatabase {
  url: string;
  name: string;
  adminUrl: string;
}

export function databaseNameOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
}

export function withDatabaseName(url: string, name: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
}

export function resolveTestDatabase(): TestDatabase {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL is not set');
  }
  const name = databaseNameOf(url);
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(`Refusing to use database "${name}": the name must match [a-z0-9_]+_test`);
  }
  const appUrl = process.env.DATABASE_URL;
  if (appUrl && databaseNameOf(appUrl) === name) {
    throw new Error('TEST_DATABASE_URL points to the application database');
  }
  return { url, name, adminUrl: withDatabaseName(url, 'postgres') };
}

export async function recreateDatabase(adminUrl: string, name: string): Promise<void> {
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(`Refusing to drop database "${name}"`);
  }
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
}

export async function dropDatabase(adminUrl: string, name: string): Promise<void> {
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(`Refusing to drop database "${name}"`);
  }
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  } finally {
    await client.end();
  }
}

function nodeBin(...segments: string[]): string {
  return path.join(root, 'node_modules', ...segments);
}

export function runMigrateDeploy(databaseUrl: string): string {
  return execFileSync(process.execPath, [nodeBin('prisma', 'build', 'index.js'), 'migrate', 'deploy'], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf-8',
  });
}

export function runTsx(script: string, args: string[], databaseUrl: string) {
  return execFileSync(process.execPath, [nodeBin('tsx', 'dist', 'cli.mjs'), script, ...args], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function createPrisma(url: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export async function assertTestConnection(prisma: PrismaClient): Promise<void> {
  const rows = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  const name = rows[0]?.name ?? '';
  if (!/_test$/.test(name)) {
    throw new Error(`Connected to "${name}", which is not a test database`);
  }
}

export async function resetData(prisma: PrismaClient): Promise<void> {
  await assertTestConnection(prisma);
  await prisma.$executeRaw`TRUNCATE TABLE "OrderItem", "Order", "CartItem", "Cart", "Session", "Account", "Verification", "User", "Product", "Category" RESTART IDENTITY CASCADE`;
}

export const CATEGORY_CODES = ['cpu', 'gpu', 'ram', 'disk'] as const;

export async function insertCategories(prisma: PrismaClient): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  for (const code of CATEGORY_CODES) {
    const category = await prisma.category.create({ data: { code, name: `Kategoria ${code}` } });
    ids.set(code, category.id);
  }
  return ids;
}

export interface FixtureProduct {
  id: number;
  name: string;
  type: (typeof CATEGORY_CODES)[number];
  amount: number;
  date: string;
  price?: number;
}

export async function insertProducts(
  prisma: PrismaClient,
  categoryIds: Map<string, number>,
  products: FixtureProduct[],
): Promise<void> {
  for (const product of products) {
    const categoryId = categoryIds.get(product.type);
    if (categoryId === undefined) {
      throw new Error(`Unknown category ${product.type}`);
    }
    await prisma.product.create({
      data: {
        id: product.id,
        code: `TST${String(product.id).padStart(7, '0')}`,
        name: product.name,
        nameSortKey: computeNameSortKey(product.name),
        description: `Opis ${product.name}`,
        image: `/images/${product.type}.webp`,
        price: product.price ?? 10000,
        amount: product.amount,
        date: new Date(product.date),
        categoryId,
      },
    });
  }
}

export const LAB06_FIXTURE: FixtureProduct[] = [
  { id: 1, name: 'alfa', type: 'cpu', amount: 5, date: '2026-03-01T10:00:00.123Z' },
  { id: 2, name: 'ALFA', type: 'cpu', amount: 5, date: '2026-03-01T10:00:00.123Z' },
  { id: 3, name: 'Beta', type: 'gpu', amount: 5, date: '2026-03-01T10:00:00.124Z' },
  { id: 4, name: 'Zeta', type: 'ram', amount: 0, date: '2025-12-31T23:59:59.999Z' },
  { id: 5, name: 'Alfa', type: 'disk', amount: 5, date: '2026-06-15T00:00:00.000Z' },
  { id: 6, name: 'Łącznik', type: 'cpu', amount: 5, date: '2026-06-15T00:00:00.000Z' },
  { id: 7, name: 'Ą', type: 'gpu', amount: 0, date: '2026-01-01T00:00:00.001Z' },
  { id: 8, name: 'A\u0328', type: 'ram', amount: 5, date: '2026-01-01T00:00:00.000Z' },
];

export const CART_FIXTURE: FixtureProduct[] = [
  { id: 1, name: 'Procesor A', type: 'cpu', amount: 5, price: 1999, date: '2026-03-01T10:00:00.000Z' },
  { id: 2, name: 'Karta B', type: 'gpu', amount: 1, price: 500, date: '2026-03-02T10:00:00.000Z' },
  { id: 3, name: 'Pamiec C', type: 'ram', amount: 0, price: 700, date: '2026-03-03T10:00:00.000Z' },
  { id: 4, name: 'Dysk D', type: 'disk', amount: 200, price: 100, date: '2026-03-04T10:00:00.000Z' },
  { id: 5, name: 'Drogi E', type: 'cpu', amount: 99, price: 2147483647, date: '2026-03-05T10:00:00.000Z' },
];

export async function seedCartCatalog(prisma: PrismaClient): Promise<void> {
  await resetData(prisma);
  const categoryIds = await insertCategories(prisma);
  await insertProducts(prisma, categoryIds, CART_FIXTURE);
}

export async function createTestUser(prisma: PrismaClient, id: string) {
  return prisma.user.create({
    data: { id, name: `Uzytkownik ${id}`, email: `${id}@example.test`, emailVerified: true },
  });
}

export async function openRawClient(url: string): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  return client;
}
