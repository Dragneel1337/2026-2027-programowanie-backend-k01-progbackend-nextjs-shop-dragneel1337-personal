import { computeNameSortKey } from '@/app/lib/name-sort-key';
import type { Product, ProductCriteria, ProductRepository } from '@/app/lib/product-types';

const EMPTY_KEY = Buffer.alloc(0);

export function createProductRepository(load: () => readonly Product[]): ProductRepository {
  return {
    async getProducts(criteria: ProductCriteria): Promise<Product[]> {
      let products: Product[] = [...load()];

      if (criteria.type) {
        products = products.filter((p) => p.type === criteria.type);
      }

      if (criteria.stock === 'available') {
        products = products.filter((p) => p.amount > 0);
      } else if (criteria.stock === 'unavailable') {
        products = products.filter((p) => p.amount === 0);
      }

      const byName = criteria.sort === 'name';
      const byNewest = criteria.sort === 'newest';
      const decorated = products.map((product) => ({
        product,
        nameKey: byName ? Buffer.from(computeNameSortKey(product.name), 'utf-8') : EMPTY_KEY,
        time: byNewest ? new Date(product.date).getTime() : 0,
      }));

      decorated.sort((a, b) => {
        if (byName) {
          const cmp = Buffer.compare(a.nameKey, b.nameKey);
          if (cmp !== 0) return cmp;
        } else if (byNewest && a.time !== b.time) {
          return b.time - a.time;
        }
        return a.product.id - b.product.id;
      });

      const sorted = decorated.map((item) => item.product);
      return criteria.limit === undefined ? sorted : sorted.slice(0, criteria.limit);
    },

    async getProductById(id: number): Promise<Product | null> {
      const found = load().find((p) => p.id === id);
      return found ?? null;
    },
  };
}
