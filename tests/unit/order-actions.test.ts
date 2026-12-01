import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
  repository: { checkout: vi.fn(), listOrders: vi.fn(), getOrder: vi.fn() },
}));

vi.mock('@/app/lib/session', () => ({ getCurrentUserId: mocks.getCurrentUserId }));
vi.mock('@/app/lib/order-store', () => ({ getOrderRepository: () => mocks.repository }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { checkoutAction } from '@/app/lib/order-actions';

const KEY = '3f6c1d52-7a4e-4b8e-9c10-2d5a8e7b9f01';

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUserId.mockResolvedValue('user-a');
  mocks.repository.checkout.mockResolvedValue({
    ok: true,
    order: { id: 1, number: 'ZAM-00000001', total: 100 },
    replayed: false,
  });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('checkoutAction', () => {
  it('bez sesji odmawia i nie dotyka repozytorium ani cache', async () => {
    mocks.getCurrentUserId.mockResolvedValue(null);

    const result = await checkoutAction(null, form({ requestKey: KEY }));

    expect(result).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
    expect(mocks.repository.checkout).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('ustala wlasciciela z sesji i przekazuje znormalizowany klucz, ignorujac pozostale pola', async () => {
    await expect(
      checkoutAction(
        null,
        form({ requestKey: KEY.toUpperCase(), userId: 'victim', total: '1', price: '1', cartId: '9' }),
      ),
    ).rejects.toThrow('NEXT_REDIRECT:/order-history');

    expect(mocks.repository.checkout).toHaveBeenCalledWith('user-a', KEY);
    expect(JSON.stringify(mocks.repository.checkout.mock.calls)).not.toContain('victim');
  });

  it('po sukcesie odswieza koszyk i historie, a przekierowanie nie jest polykane przez catch', async () => {
    await expect(checkoutAction(null, form({ requestKey: KEY }))).rejects.toThrow('NEXT_REDIRECT:/order-history');

    expect(mocks.revalidatePath).toHaveBeenCalledWith('/basket');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/order-history');
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ['brak klucza', {}],
    ['pusty klucz', { requestKey: '' }],
    ['klucz nie-UUID', { requestKey: 'nope' }],
    ['klucz za dlugi', { requestKey: `${KEY}-extra` }],
  ])('niepoprawne dane (%s) nie dochodza do repozytorium', async (_label, fields) => {
    const result = await checkoutAction(null, form(fields));

    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(mocks.repository.checkout).not.toHaveBeenCalled();
  });

  it.each([
    ['EMPTY_CART', { ok: false, code: 'EMPTY_CART' }],
    ['OUT_OF_STOCK', { ok: false, code: 'OUT_OF_STOCK', productId: 3 }],
  ])('odrzucenie %s wraca jako kontrolowany wynik bez odswiezania i przekierowania', async (code, rejection) => {
    mocks.repository.checkout.mockResolvedValue(rejection);

    const result = await checkoutAction(null, form({ requestKey: KEY }));

    expect(result).toMatchObject({ ok: false, code });
    expect((result as { message: string }).message.length).toBeGreaterThan(0);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('awaria repozytorium daje INTERNAL bez surowego komunikatu', async () => {
    mocks.repository.checkout.mockRejectedValue(new Error('password authentication failed for user "admin"'));

    const result = await checkoutAction(null, form({ requestKey: KEY }));

    expect(result).toMatchObject({ ok: false, code: 'INTERNAL' });
    expect(JSON.stringify(result)).not.toContain('password');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
