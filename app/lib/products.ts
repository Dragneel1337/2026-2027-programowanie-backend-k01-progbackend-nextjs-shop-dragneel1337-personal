import 'server-only';
import fs from 'fs';
import path from 'path';

export interface Product {
  id: number;
  code: string;
  name: string;
  type: 'cpu' | 'gpu' | 'ram' | 'disk';
  price: number;
  amount: number;
  description: string;
  date: string;
  image: string;
}

export interface ProductCriteria {
  type?: string;
  stock?: 'available' | 'unavailable';
  sort?: 'name' | 'newest';
}

function validateProduct(p: Product): Product {
  if (!Number.isSafeInteger(p.id) || p.id < 1 || p.id > 2147483647) {
    throw new Error('Invalid id');
  }
  if (typeof p.code !== 'string' || !/^[A-Z0-9]{10}$/.test(p.code)) {
    throw new Error('Invalid code');
  }
  if (typeof p.name !== 'string' || p.name.trim() === '' || p.name.includes('\u0000')) {
    throw new Error('Invalid name');
  }
  if (!['cpu', 'gpu', 'ram', 'disk'].includes(p.type)) {
    throw new Error('Invalid type');
  }
  if (!Number.isSafeInteger(p.price) || p.price < 0 || p.price > 2147483647) {
    throw new Error('Invalid price');
  }
  if (!Number.isSafeInteger(p.amount) || p.amount < 0 || p.amount > 2147483647) {
    throw new Error('Invalid amount');
  }
  if (typeof p.description !== 'string') {
    throw new Error('Invalid description');
  }
  const dateObj = new Date(p.date);
  if (isNaN(dateObj.getTime()) || dateObj.toISOString() !== p.date) {
    throw new Error('Invalid date');
  }
  if (typeof p.image !== 'string') {
    throw new Error('Invalid image');
  }
  return p as Product;
}

function loadProducts(): Product[] {
  const filePath = path.join(process.cwd(), 'app', 'data', 'products.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const rawData = JSON.parse(fileContent);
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

export interface ProductRepository {
  getProducts(criteria: ProductCriteria): Promise<Product[]>;
  getProductById(id: number): Promise<Product | null>;
}

export const productRepository: ProductRepository = {
  async getProducts(criteria: ProductCriteria): Promise<Product[]> {
    let products = loadProducts();

    if (criteria.type) {
      products = products.filter((p) => p.type === criteria.type);
    }

    if (criteria.stock === 'available') {
      products = products.filter((p) => p.amount > 0);
    } else if (criteria.stock === 'unavailable') {
      products = products.filter((p) => p.amount === 0);
    }

    const sorted = [...products];
    sorted.sort((a, b) => {
      if (criteria.sort === 'name') {
        const keyA = Buffer.from(a.name.normalize('NFC').toLowerCase().normalize('NFC'), 'utf-8');
        const keyB = Buffer.from(b.name.normalize('NFC').toLowerCase().normalize('NFC'), 'utf-8');
        const cmp = Buffer.compare(keyA, keyB);
        if (cmp !== 0) return cmp;
        return a.id - b.id;
      } else if (criteria.sort === 'newest') {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        if (timeA !== timeB) {
          return timeB - timeA;
        }
        return a.id - b.id;
      }
      return a.id - b.id;
    });

    return sorted;
  },

  async getProductById(id: number): Promise<Product | null> {
    const products = loadProducts();
    const found = products.find((p) => p.id === id);
    return found || null;
  },
};