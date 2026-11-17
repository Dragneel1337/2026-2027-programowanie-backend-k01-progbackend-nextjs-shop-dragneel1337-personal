import { cache } from 'react';
import { parseProductId } from './product-id';
import { productRepository, type Product } from './products';

export const getProductByRawId = cache(async (rawId: string): Promise<Product | null> => {
  const id = parseProductId(rawId);
  if (id === null) {
    return null;
  }
  return productRepository.getProductById(id);
});
