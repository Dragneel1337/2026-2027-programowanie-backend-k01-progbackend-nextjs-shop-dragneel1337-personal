import type { CartLine, CartView } from './cart-types';

export interface CartRow {
  id: number;
  quantity: number;
  product: {
    id: number;
    name: string;
    image: string;
    price: number;
    amount: number;
  };
}

export function emptyCart(): CartView {
  return { items: [], total: 0, totalQuantity: 0 };
}

function toSafeNumber(value: bigint): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) {
    throw new RangeError('Cart value exceeds the safe integer range');
  }
  return result;
}

export function buildCartView(rows: readonly CartRow[]): CartView {
  let total = BigInt(0);
  let totalQuantity = 0;

  const items: CartLine[] = rows.map((row) => {
    const lineTotal = BigInt(row.product.price) * BigInt(row.quantity);
    total += lineTotal;
    totalQuantity += row.quantity;
    return {
      itemId: row.id,
      productId: row.product.id,
      name: row.product.name,
      image: row.product.image,
      unitPrice: row.product.price,
      quantity: row.quantity,
      lineTotal: toSafeNumber(lineTotal),
      stock: row.product.amount,
      unavailable: row.product.amount === 0,
      overStock: row.quantity > row.product.amount,
    };
  });

  return { items, total: toSafeNumber(total), totalQuantity };
}
