export const MAX_PRODUCT_ID = 2147483647;

export function parseProductId(raw: string): number | null {
  if (typeof raw !== 'string' || !/^[1-9][0-9]*$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_PRODUCT_ID) {
    return null;
  }
  return value;
}
