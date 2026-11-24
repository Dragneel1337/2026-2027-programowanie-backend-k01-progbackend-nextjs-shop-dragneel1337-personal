import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client';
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

const DEMO_USER = {
  id: 'demo-user-0001',
  name: 'Konto demonstracyjne',
  email: 'demo@sklep.local',
  emailVerified: true,
  image: null,
};

const DEMO_CART_ITEMS = [
  { productId: 1, quantity: 2 },
  { productId: 3, quantity: 1 },
];

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const filePath = path.join(process.cwd(), 'app', 'data', 'products.json');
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

        const productIds = new Set(products.map((product) => product.id));
        for (const item of DEMO_CART_ITEMS) {
          if (!productIds.has(item.productId)) {
            throw new Error(`Demo cart references unknown product ${item.productId}`);
          }
        }

        const user = await tx.user.upsert({
          where: { id: DEMO_USER.id },
          update: DEMO_USER,
          create: DEMO_USER,
        });
        const cart = await tx.cart.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        });
        for (const item of DEMO_CART_ITEMS) {
          await tx.cartItem.upsert({
            where: { cartId_productId: { cartId: cart.id, productId: item.productId } },
            update: { quantity: item.quantity },
            create: { cartId: cart.id, ...item },
          });
        }
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );

    const [categories, productCount, users, cartItems] = await Promise.all([
      prisma.category.count(),
      prisma.product.count(),
      prisma.user.count(),
      prisma.cartItem.count(),
    ]);
    console.log(
      `Seed zakończony: kategorie=${categories}, produkty=${productCount}, użytkownicy=${users}, pozycje koszyka=${cartItems}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Seed nie powiódł się:', error);
  process.exitCode = 1;
});
