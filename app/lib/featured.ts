import { productRepository, type Product } from './products';

export const FEATURED_COUNT = 3;

export function getFeaturedProducts(): Promise<Product[]> {
  return productRepository.getProducts({
    stock: 'available',
    sort: 'newest',
    limit: FEATURED_COUNT,
  });
}
