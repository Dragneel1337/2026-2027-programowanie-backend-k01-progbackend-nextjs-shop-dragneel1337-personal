import { MAX_ITEM_ID, parseItemId } from './cart-validation';

export const ORDER_PAGE_SIZE = 10;
export const MAX_ORDER_PAGE = 1000000;
export const MAX_ORDER_ID = MAX_ITEM_ID;

const REQUEST_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE_PATTERN = /^[1-9][0-9]{0,6}$/;

export function parseRequestKey(raw: unknown): string | null {
  if (typeof raw !== 'string' || !REQUEST_KEY_PATTERN.test(raw)) {
    return null;
  }
  return raw.toLowerCase();
}

export function parseOrderId(raw: unknown): number | null {
  return parseItemId(raw);
}

export function parseOrderPage(raw: unknown): number | null {
  if (raw === undefined) {
    return 1;
  }
  if (typeof raw !== 'string' || !PAGE_PATTERN.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return value <= MAX_ORDER_PAGE ? value : null;
}
