import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { PrismaClient } from '@/generated/prisma/client';
import { poolSettingsFromEnv } from './db-pool-config';

const globalForPrisma = globalThis as unknown as { shopPrisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.shopPrisma) {
    const pool = new pg.Pool(poolSettingsFromEnv(process.env));
    attachDatabasePool(pool);
    globalForPrisma.shopPrisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  }
  return globalForPrisma.shopPrisma;
}
