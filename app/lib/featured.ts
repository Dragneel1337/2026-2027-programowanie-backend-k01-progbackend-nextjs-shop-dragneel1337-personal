import { productRepository, type Product } from './products';

export const FEATURED_COUNT = 3;

export async function getFeaturedProducts(): Promise<Product[]> {
  const available = await productRepository.getProducts({ stock: 'available', sort: 'newest' });
  return available.slice(0, FEATURED_COUNT);
}
