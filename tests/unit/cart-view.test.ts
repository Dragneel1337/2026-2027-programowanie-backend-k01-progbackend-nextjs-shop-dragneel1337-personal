import { describe, expect, it } from 'vitest';
import { buildCartView, emptyCart, type CartRow } from '@/app/lib/cart-view';

function row(overrides: { id: number; quantity: number; price?: number; amount?: number }): CartRow {
  return {
    id: overrides.id,
    quantity: overrides.quantity,
    product: {
      id: overrides.id * 10,
      name: `Produkt ${overrides.id}`,
      image: '/images/cpu.webp',
      price: overrides.price ?? 1999,
      amount: overrides.amount ?? 50,
    },
  };
}

describe('buildCartView', () => {
  it('dla pustej listy zwraca sume zero', () => {
    expect(buildCartView([])).toEqual({ items: [], total: 0, totalQuantity: 0 });
    expect(emptyCart()).toEqual({ items: [], total: 0, totalQuantity: 0 });
  });

  it('liczy wartosci pozycji i sume w calkowitych groszach', () => {
    const view = buildCartView([row({ id: 1, quantity: 3, price: 1999 }), row({ id: 2, quantity: 2, price: 1 })]);
    expect(view.items.map((line) => line.lineTotal)).toEqual([5997, 2]);
    expect(view.total).toBe(5999);
    expect(view.totalQuantity).toBe(5);
    expect(Number.isInteger(view.total)).toBe(true);
  });

  it('oznacza pozycje przekraczajace stan oraz niedostepne', () => {
    const view = buildCartView([
      row({ id: 1, quantity: 2, amount: 5 }),
      row({ id: 2, quantity: 3, amount: 2 }),
      row({ id: 3, quantity: 1, amount: 0 }),
    ]);
    expect(view.items.map((line) => [line.overStock, line.unavailable])).toEqual([
      [false, false],
      [true, false],
      [true, true],
    ]);
  });

  it('liczy poprawnie przy najwiekszej cenie i ilosci', () => {
    const view = buildCartView([row({ id: 1, quantity: 99, price: 2147483647 })]);
    expect(view.total).toBe(99 * 2147483647);
  });

  it('odrzuca sume poza bezpiecznym zakresem liczb calkowitych zamiast ja zaokraglac', () => {
    const rows = Array.from({ length: 50_000 }, (_, index) =>
      row({ id: index + 1, quantity: 99, price: 2147483647 }),
    );
    expect(() => buildCartView(rows)).toThrow(RangeError);
  });
});
