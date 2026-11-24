import { PRODUCT_TYPES } from './catalog-params';
import type { Product } from './product-types';

export const MAX_INT = 2147483647;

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
    throw new TypeError('Data must be an array');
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
