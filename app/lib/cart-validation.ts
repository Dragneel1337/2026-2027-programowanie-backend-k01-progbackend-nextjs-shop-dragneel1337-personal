import { MAX_PRODUCT_ID, parseProductId } from './product-id';

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;
export const MAX_ITEM_ID = 2147483647;

const POSITIVE_INTEGER_TEXT = /^[1-9][0-9]*$/;

function parsePositiveInt(raw: unknown, max: number): number | null {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw >= 1 && raw <= max ? raw : null;
  }
  if (typeof raw !== 'string' || !POSITIVE_INTEGER_TEXT.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) && value <= max ? value : null;
}

export function parseCartProductId(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return parsePositiveInt(raw, MAX_PRODUCT_ID);
  }
  return typeof raw === 'string' ? parseProductId(raw) : null;
}

export function parseItemId(raw: unknown): number | null {
  return parsePositiveInt(raw, MAX_ITEM_ID);
}

export function parseQuantity(raw: unknown): number | null {
  return parsePositiveInt(raw, MAX_QUANTITY);
}
