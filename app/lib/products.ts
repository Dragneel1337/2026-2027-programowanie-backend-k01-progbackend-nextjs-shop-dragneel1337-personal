import 'server-only';
import fs from 'fs';
import path from 'path';
import { PRODUCT_TYPES, type ProductType } from './catalog-params';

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
}

const MAX_INT = 2147483647;

function isWellFormedText(value: unknown): value is string {
  return typeof value === 'string' && value.isWellFormed() && !value.includes('\u0000');
}

function isIntInRange(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= MAX_INT;
}

export function validateProduct(p: unknown): Product {
  if (typeof p !== 'object' || p === null || Array.isArray(p)) {
    throw new Error('Invalid product');
  }
  const r = p as Record<string, unknown>;

  if (!isIntInRange(r.id, 1)) {
    throw new Error('Invalid id');
  }
  if (typeof r.code !== 'string' || !/^[A-Z0-9]{10}$/.test(r.code)) {
    throw new Error('Invalid code');
  }
  if (!isWellFormedText(r.name) || r.name.trim() === '') {
    throw new Error('Invalid name');
  }
  if (typeof r.type !== 'string' || !(PRODUCT_TYPES as readonly string[]).includes(r.type)) {
    throw new Error('Invalid type');
  }
  if (!isIntInRange(r.price, 0)) {
    throw new Error('Invalid price');
  }
  if (!isIntInRange(r.amount, 0)) {
    throw new Error('Invalid amount');
  }
  if (!isWellFormedText(r.description)) {
    throw new Error('Invalid description');
  }
  if (typeof r.date !== 'string') {
    throw new Error('Invalid date');
  }
  const dateObj = new Date(r.date);
  if (isNaN(dateObj.getTime()) || dateObj.toISOString() !== r.date) {
    throw new Error('Invalid date');
  }
  if (typeof r.image !== 'string' || !r.image.startsWith('/')) {
    throw new Error('Invalid image');
  }
  return r as unknown as Product;
}

export function validateProducts(rawData: unknown): Product[] {
  if (!Array.isArray(rawData)) {
    throw new Error('Data must be an array');
  }

  const ids = new Set<number>();
  const codes = new Set<string>();

  return rawData.map((item) => {
    const prod = validateProduct(item);
    if (ids.has(prod.id)) throw new Error('Duplicate ID');
    if (codes.has(prod.code)) throw new Error('Duplicate code');
    ids.add(prod.id);
    codes.add(prod.code);
    return prod;
  });
}

function loadProductsFromJson(): Product[] {
  const filePath = path.join(process.cwd(), 'app', 'data', 'products.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  return validateProducts(JSON.parse(fileContent));
}

export interface ProductRepository {
  getProducts(criteria: ProductCriteria): Promise<Product[]>;
  getProductById(id: number): Promise<Product | null>;
}

const EMPTY_KEY = Buffer.alloc(0);

function nameSortKey(name: string): Buffer {
  return Buffer.from(name.normalize('NFC').toLowerCase().normalize('NFC'), 'utf-8');
}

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
        nameKey: byName ? nameSortKey(product.name) : EMPTY_KEY,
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

      return decorated.map((item) => item.product);
    },

    async getProductById(id: number): Promise<Product | null> {
      const found = load().find((p) => p.id === id);
      return found ?? null;
    },
  };
}

export const productRepository: ProductRepository = createProductRepository(loadProductsFromJson);
