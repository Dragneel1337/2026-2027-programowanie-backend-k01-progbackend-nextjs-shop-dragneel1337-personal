import type { ProductType } from './catalog-params';

export type { ProductType } from './catalog-params';

export interface Product {
  id: number;
  code: string;
  name: string;
  type: ProductType;
  price: number;
  amount: number;
  description: string;
  date: string;
  image: string;
}

export interface ProductCriteria {
  type?: ProductType;
  stock?: 'available' | 'unavailable';
  sort?: 'name' | 'newest';
  limit?: number;
}

export interface ProductRepository {
  getProducts(criteria: ProductCriteria): Promise<Product[]>;
  getProductById(id: number): Promise<Product | null>;
}
