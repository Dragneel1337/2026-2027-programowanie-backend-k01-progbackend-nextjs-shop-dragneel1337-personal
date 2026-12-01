import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { PRODUCT_TYPES } from './catalog-params';
import { MAX_INT } from './product-validation';
import type { Product, ProductCriteria, ProductRepository, ProductType } from './product-types';

const productSelect = {
  id: true,
  code: true,
  name: true,
  price: true,
  amount: true,
  description: true,
  date: true,
  image: true,
  category: { select: { code: true } },
} satisfies Prisma.ProductSelect;

type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

function toProduct(row: ProductRow): Product {
  const type = row.category.code;
  if (!(PRODUCT_TYPES as readonly string[]).includes(type)) {
    throw new Error(`Unknown category code: ${type}`);
  }
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: type as ProductType,
    price: row.price,
    amount: row.amount,
    description: row.description,
    date: row.date.toISOString(),
    image: row.image,
  };
}

function buildWhere(criteria: ProductCriteria): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (criteria.type) {
    where.category = { code: criteria.type };
  }
  if (criteria.stock === 'available') {
    where.amount = { gt: 0 };
  } else if (criteria.stock === 'unavailable') {
    where.amount = 0;
  }
  return where;
}

function buildOrderBy(criteria: ProductCriteria): Prisma.ProductOrderByWithRelationInput[] {
  if (criteria.sort === 'newest') {
    return [{ date: 'desc' }, { id: 'asc' }];
  }
  if (criteria.sort === 'name') {
    return [{ nameSortKey: 'asc' }, { id: 'asc' }];
  }
  return [{ id: 'asc' }];
}

function assertValidLimit(limit: number | undefined): void {
  if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_INT)) {
    throw new RangeError(`Invalid limit: ${limit}`);
  }
}

export function createPrismaProductRepository(prisma: PrismaClient): ProductRepository {
  return {
    async getProducts(criteria: ProductCriteria): Promise<Product[]> {
      assertValidLimit(criteria.limit);
      const rows = await prisma.product.findMany({
        where: buildWhere(criteria),
        orderBy: buildOrderBy(criteria),
        select: productSelect,
        ...(criteria.limit === undefined ? {} : { take: criteria.limit }),
      });
      return rows.map(toProduct);
    },

    async getProductById(id: number): Promise<Product | null> {
      if (!Number.isSafeInteger(id) || id < 1 || id > MAX_INT) {
        return null;
      }
      const row = await prisma.product.findUnique({
        where: { id },
        select: productSelect,
      });
      return row === null ? null : toProduct(row);
    },
  };
}
