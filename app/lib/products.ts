import 'server-only';
import { getPrisma } from './db';
import { createPrismaProductRepository } from './prisma-product-repository';
import type { Product, ProductCriteria, ProductRepository } from './product-types';

export type { Product, ProductCriteria, ProductRepository, ProductType } from './product-types';

export const productRepository: ProductRepository = {
  getProducts(criteria: ProductCriteria): Promise<Product[]> {
    return createPrismaProductRepository(getPrisma()).getProducts(criteria);
  },
  getProductById(id: number): Promise<Product | null> {
    return createPrismaProductRepository(getPrisma()).getProductById(id);
  },
};
