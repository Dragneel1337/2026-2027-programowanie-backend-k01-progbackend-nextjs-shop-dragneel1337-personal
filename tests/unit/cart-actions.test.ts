import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  revalidatePath: vi.fn(),
  repository: {
    getCart: vi.fn(),
    addProduct: vi.fn(),
    setQuantity: vi.fn(),
    removeItem: vi.fn(),
  },
}));

vi.mock('@/app/lib/session', () => ({ getCurrentUserId: mocks.getCurrentUserId }));
vi.mock('@/app/lib/cart-store', () => ({ getCartRepository: () => mocks.repository }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { addProductAction, removeItemAction, setQuantityAction } from '@/app/lib/cart-actions';

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

const ACTIONS = [
  { name: 'addProductAction', run: addProductAction, valid: { productId: '5' }, repo: mocks.repository.addProduct },
  {
    name: 'setQuantityAction',
    run: setQuantityAction,
    valid: { itemId: '7', quantity: '3' },
    repo: mocks.repository.setQuantity,
  },
  { name: 'removeItemAction', run: removeItemAction, valid: { itemId: '7' }, repo: mocks.repository.removeItem },
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUserId.mockResolvedValue('user-a');
  mocks.repository.addProduct.mockResolvedValue({ ok: true, quantity: 1 });
  mocks.repository.setQuantity.mockResolvedValue({ ok: true, quantity: 3 });
  mocks.repository.removeItem.mockResolvedValue({ ok: true, quantity: 0 });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe.each(ACTIONS)('$name', ({ run, valid, repo }) => {
  it('bez sesji odmawia i nie dotyka repozytorium ani cache', async () => {
    mocks.getCurrentUserId.mockResolvedValue(null);
    const result = await run(null, form(valid));
    expect(result).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
    expect(repo).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('ustala wlasciciela wylacznie z sesji, ignorujac pola userId, ownerId, cartId, price i total z formularza', async () => {
    await run(
      null,
      form({ ...valid, userId: 'victim', ownerId: 'victim', cartId: '1', price: '1', total: '1' }),
    );
    expect(repo).toHaveBeenCalledTimes(1);
    expect(repo.mock.calls[0][0]).toBe('user-a');
    expect(JSON.stringify(repo.mock.calls[0])).not.toContain('victim');
  });

  it('po sukcesie odswieza /basket', async () => {
    const result = await run(null, form(valid));
    expect(result.ok).toBe(true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/basket');
  });

  it('po odmowie repozytorium nie zglasza sukcesu i nie odswieza cache', async () => {
    repo.mockResolvedValue({ ok: false, code: 'NOT_FOUND' });
    const result = await run(null, form(valid));
    expect(result).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('awarie repozytorium zamienia na kontrolowany wynik bez tresci bledu', async () => {
    repo.mockRejectedValue(new Error('P2002 connection string postgresql://secret'));
    const result = await run(null, form(valid));
    expect(result).toMatchObject({ ok: false, code: 'INTERNAL' });
    expect(JSON.stringify(result)).not.toContain('secret');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('awarie odczytu sesji nie sa traktowane jako brak logowania', async () => {
    mocks.getCurrentUserId.mockRejectedValue(new Error('db down'));
    const result = await run(null, form(valid));
    expect(result).toMatchObject({ ok: false, code: 'INTERNAL' });
    expect(repo).not.toHaveBeenCalled();
  });
});

describe('walidacja wejscia', () => {
  it.each(['', 'abc', '0', '-1', '1.5', '2147483648', '1e2'])(
    'addProductAction odrzuca productId %j przy polu productId',
    async (productId) => {
      const result = await addProductAction(null, form({ productId }));
      expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT', field: 'productId' });
      expect(mocks.repository.addProduct).not.toHaveBeenCalled();
    },
  );

  it('addProductAction odrzuca brak pola productId', async () => {
    const result = await addProductAction(null, new FormData());
    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT', field: 'productId' });
  });

  it.each(['', '0', '-1', '1.5', '100', 'abc', '1e1', '99999999999999999999'])(
    'setQuantityAction odrzuca ilosc %j przy polu quantity',
    async (quantity) => {
      const result = await setQuantityAction(null, form({ itemId: '7', quantity }));
      expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT', field: 'quantity' });
      expect(mocks.repository.setQuantity).not.toHaveBeenCalled();
    },
  );

  it.each(['', '0', '-3', 'x', '2147483648'])(
    'setQuantityAction i removeItemAction odrzucaja itemId %j przy polu itemId',
    async (itemId) => {
      const set = await setQuantityAction(null, form({ itemId, quantity: '2' }));
      const remove = await removeItemAction(null, form({ itemId }));
      expect(set).toMatchObject({ ok: false, code: 'INVALID_INPUT', field: 'itemId' });
      expect(remove).toMatchObject({ ok: false, code: 'INVALID_INPUT', field: 'itemId' });
      expect(mocks.repository.setQuantity).not.toHaveBeenCalled();
      expect(mocks.repository.removeItem).not.toHaveBeenCalled();
    },
  );
});

describe('mapowanie odmow repozytorium', () => {
  it.each([
    ['OUT_OF_STOCK', 'stanu'],
    ['LIMIT_REACHED', '99'],
    ['NOT_FOUND', 'Nie znaleziono'],
  ] as const)('%s ma czytelny komunikat', async (code, fragment) => {
    mocks.repository.addProduct.mockResolvedValue({ ok: false, code });
    const result = await addProductAction(null, form({ productId: '5' }));
    expect(result).toMatchObject({ ok: false, code });
    expect(result.ok === false && result.message).toContain(fragment);
  });
});
