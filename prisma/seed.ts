import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { PRODUCT_TYPES, type ProductType } from '../app/lib/catalog-params';
import { computeNameSortKey } from '../app/lib/name-sort-key';
import { validateProducts } from '../app/lib/product-validation';

const CATEGORY_NAMES: Record<ProductType, string> = {
  cpu: 'Procesory',
  gpu: 'Karty graficzne',
  ram: 'Pamięć RAM',
  disk: 'Dyski',
};

const TRANSACTION_TIMEOUT_MS = 60_000;

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const filePath = path.join(process.cwd(), 'prisma', 'data', 'products.json');
  const products = validateProducts(JSON.parse(readFileSync(filePath, 'utf-8')));

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await prisma.$transaction(
      async (tx) => {
        const categoryIds = new Map<ProductType, number>();
        for (const code of PRODUCT_TYPES) {
          const category = await tx.category.upsert({
            where: { code },
            update: { name: CATEGORY_NAMES[code] },
            create: { code, name: CATEGORY_NAMES[code] },
          });
          categoryIds.set(code, category.id);
        }

        for (const product of products) {
          const categoryId = categoryIds.get(product.type);
          if (categoryId === undefined) {
            throw new Error(`Missing category for product ${product.id}`);
          }
          const data = {
            code: product.code,
            name: product.name,
            nameSortKey: computeNameSortKey(product.name),
            description: product.description,
            image: product.image,
            price: product.price,
            amount: product.amount,
            date: new Date(product.date),
            categoryId,
          };
          await tx.product.upsert({
            where: { id: product.id },
            update: data,
            create: { id: product.id, ...data },
          });
        }
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );

    const [categories, productCount] = await Promise.all([prisma.category.count(), prisma.product.count()]);
    console.log(`Seed zakończony: kategorie=${categories}, produkty=${productCount}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Seed nie powiódł się:', error);
  process.exitCode = 1;
});
