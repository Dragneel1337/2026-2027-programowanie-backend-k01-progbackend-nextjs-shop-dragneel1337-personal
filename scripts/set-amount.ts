import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client';
import { MAX_PRODUCT_ID, parseProductId } from '../app/lib/product-id';

const MAX_AMOUNT = 2147483647;

function parseAmount(raw: string | undefined): number | null {
  if (raw === undefined || !/^(0|[1-9][0-9]*)$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) && value <= MAX_AMOUNT ? value : null;
}

async function main(): Promise<void> {
  const [rawId, rawAmount] = process.argv.slice(2);
  const id = parseProductId(rawId ?? '');
  const amount = parseAmount(rawAmount);

  if (id === null) {
    throw new Error(`Niepoprawne ID produktu (oczekiwano liczby 1..${MAX_PRODUCT_ID}): ${rawId}`);
  }
  if (amount === null) {
    throw new Error(`Niepoprawny stan (oczekiwano liczby calkowitej 0..${MAX_AMOUNT}): ${rawAmount}`);
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const before = await prisma.product.findUnique({ where: { id }, select: { amount: true } });
    const result = await prisma.product.updateMany({ where: { id }, data: { amount } });
    if (result.count !== 1) {
      throw new Error(`Oczekiwano zmiany dokladnie jednego rekordu, zmieniono: ${result.count}`);
    }
    console.log(`Produkt ${id}: stan ${before?.amount} -> ${amount}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
