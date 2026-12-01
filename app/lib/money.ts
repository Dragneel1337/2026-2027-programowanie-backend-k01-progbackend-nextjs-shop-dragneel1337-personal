export function toSafeNumber(value: bigint): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) {
    throw new RangeError('Monetary value exceeds the safe integer range');
  }
  return result;
}
