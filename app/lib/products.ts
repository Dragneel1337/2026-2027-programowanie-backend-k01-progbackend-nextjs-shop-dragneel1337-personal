import 'server-only';
import { getPrisma } from './db';
import { createPrismaProductRepository } from './prisma-product-repository';
import type { Product, ProductCriteria, ProductRepository } from './product-types';

export type { Product, ProductCriteria, ProductRepository, ProductType } from './product-types';

let repository: ProductRepository | undefined;

function getRepository(): ProductRepository {
  repository ??= createPrismaProductRepository(getPrisma());
  return repository;
}

export const productRepository: ProductRepository = {
  getProducts(criteria: ProductCriteria): Promise<Product[]> {
    return getRepository().getProducts(criteria);
  },
  getProductById(id: number): Promise<Product | null> {
    return getRepository().getProductById(id);
  },
};
