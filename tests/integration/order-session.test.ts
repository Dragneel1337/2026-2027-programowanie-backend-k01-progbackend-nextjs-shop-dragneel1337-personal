import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SESSION_COOKIE,
  TEST_PASSWORD,
  cookieFrom,
  createSignUpAuth,
  signUp,
  stubAuthEnv,
  type SignUpAuth,
  type TestAccount,
} from './auth-support';
import { createPrisma, resolveTestDatabase, seedCartCatalog } from './helpers';

const mocks = vi.hoisted(() => ({
  requestHeaders: { current: new Headers() },
  revalidatePath: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

vi.mock('next/headers', () => ({ headers: async () => mocks.requestHeaders.current }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { getMyOrder, getMyOrders } from '@/app/lib/order-queries';
import { checkoutAction } from '@/app/lib/order-actions';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);

let signUpAuth: SignUpAuth;
let a: TestAccount;
let b: TestAccount;

function setRequestCookie(cookie: string | null): void {
  mocks.requestHeaders.current = new Headers(cookie === null ? {} : { cookie });
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

async function fillCart(userId: string, lines: [productId: number, quantity: number][]) {
  await prisma.cart.upsert({
    where: { userId },
    create: { userId, items: { create: lines.map(([productId, quantity]) => ({ productId, quantity })) } },
    update: {
      items: { deleteMany: {}, create: lines.map(([productId, quantity]) => ({ productId, quantity })) },
    },
  });
}

async function state() {
  return {
    products: await prisma.product.findMany({ orderBy: { id: 'asc' } }),
    cartItems: await prisma.cartItem.findMany({ orderBy: { id: 'asc' } }),
    orders: await prisma.order.findMany({ orderBy: { id: 'asc' } }),
    orderItems: await prisma.orderItem.findMany({ orderBy: { id: 'asc' } }),
  };
}

async function checkoutAs(cookie: string | null, fields: Record<string, string>) {
  setRequestCookie(cookie);
  return checkoutAction(null, form(fields));
}

beforeAll(async () => {
  stubAuthEnv(vi, database.url);
  delete (globalThis as { shopPrisma?: unknown }).shopPrisma;
  signUpAuth = createSignUpAuth(prisma);
});

beforeEach(async () => {
  await seedCartCatalog(prisma);
  mocks.revalidatePath.mockClear();
  mocks.redirect.mockClear();
  a = await signUp(signUpAuth, prisma, 'konto-a');
  b = await signUp(signUpAuth, prisma, 'konto-b');
  setRequestCookie(null);
});

afterAll(async () => {
  const shared = (globalThis as { shopPrisma?: { $disconnect(): Promise<void> } }).shopPrisma;
  await shared?.$disconnect();
  delete (globalThis as { shopPrisma?: unknown }).shopPrisma;
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

describe('checkoutAction a tozsamosc z sesji', () => {
  it('sklada zamowienie wlasciciela sesji, ignoruje pole userId z formularza i przekierowuje do historii', async () => {
    await fillCart(a.userId, [[1, 2]]);
    await fillCart(b.userId, [[4, 1]]);

    await expect(
      checkoutAs(a.cookie, { requestKey: randomUUID(), userId: b.userId, cartId: 'x' }),
    ).rejects.toThrow('NEXT_REDIRECT:/order-history');

    expect(mocks.redirect).toHaveBeenCalledWith('/order-history');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/basket');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/order-history');
    const created = await prisma.order.findMany();
    expect(created).toHaveLength(1);
    expect(created[0].userId).toBe(a.userId);
    expect(await prisma.cartItem.count({ where: { cart: { userId: b.userId } } })).toBe(1);
  });

  it.each([
    ['bez cookie', null],
    ['z falszywym cookie', `${SESSION_COOKIE}=fake.fake`],
  ])('zadanie %s jest odrzucane bez zmiany danych', async (_label, cookie) => {
    await fillCart(b.userId, [[1, 1]]);
    const before = await state();

    const result = await checkoutAs(cookie, { requestKey: randomUUID() });

    expect(result).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(await state()).toEqual(before);
  });

  it('po uniewaznieniu lub wygasnieciu sesji w bazie zakup jest odrzucany', async () => {
    await fillCart(a.userId, [[1, 1]]);
    const before = await state();

    await prisma.session.updateMany({ where: { userId: a.userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await checkoutAs(a.cookie, { requestKey: randomUUID() })).toMatchObject({ code: 'UNAUTHENTICATED' });

    await prisma.session.deleteMany({ where: { userId: a.userId } });
    expect(await checkoutAs(a.cookie, { requestKey: randomUUID() })).toMatchObject({ code: 'UNAUTHENTICATED' });

    expect(await state()).toEqual(before);
  });

  it.each([
    ['brak klucza', {}],
    ['pusty klucz', { requestKey: '' }],
    ['klucz nie-UUID', { requestKey: 'abc' }],
    ['klucz z dopiskiem', { requestKey: `${randomUUID()}; DROP TABLE "Order"` }],
  ])('niepoprawne dane (%s) nie zmieniaja stanu', async (_label, fields) => {
    await fillCart(a.userId, [[1, 1]]);
    const before = await state();

    const result = await checkoutAs(a.cookie, fields);

    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(await state()).toEqual(before);
  });

  it('pusty koszyk i brak stanu zwracaja kontrolowany blad bez przekierowania', async () => {
    expect(await checkoutAs(a.cookie, { requestKey: randomUUID() })).toMatchObject({
      ok: false,
      code: 'EMPTY_CART',
    });

    await fillCart(a.userId, [[2, 1]]);
    await prisma.product.update({ where: { id: 2 }, data: { amount: 0 } });
    expect(await checkoutAs(a.cookie, { requestKey: randomUUID() })).toMatchObject({
      ok: false,
      code: 'OUT_OF_STOCK',
    });

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(await prisma.order.count()).toBe(0);
    expect(await prisma.cartItem.count()).toBe(1);
  });

  it('ponowione zadanie z tym samym kluczem przekierowuje bez drugiego zamowienia', async () => {
    await fillCart(a.userId, [[1, 2]]);
    const requestKey = randomUUID();

    await expect(checkoutAs(a.cookie, { requestKey })).rejects.toThrow('NEXT_REDIRECT');
    await expect(checkoutAs(a.cookie, { requestKey })).rejects.toThrow('NEXT_REDIRECT');

    expect(await prisma.order.count()).toBe(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: 1 } })).amount).toBe(3);
  });

  it('awaria bazy daje bezpieczny blad bez surowego komunikatu', async () => {
    await fillCart(a.userId, [[1, 1]]);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getPrisma } = await import('@/app/lib/db');
    const failing = vi.spyOn(getPrisma(), '$transaction').mockRejectedValue(new Error('connection refused to db'));

    const result = await checkoutAs(a.cookie, { requestKey: randomUUID() });

    failing.mockRestore();
    logged.mockRestore();
    expect(result).toMatchObject({ ok: false, code: 'INTERNAL' });
    expect(JSON.stringify(result)).not.toContain('connection refused');
    expect(await prisma.order.count()).toBe(0);
  });
});

describe('odczyt historii a tozsamosc z sesji', () => {
  async function placeOrderFor(account: TestAccount, productId: number, quantity: number) {
    await fillCart(account.userId, [[productId, quantity]]);
    await expect(checkoutAs(account.cookie, { requestKey: randomUUID() })).rejects.toThrow('NEXT_REDIRECT');
    return prisma.order.findFirstOrThrow({ where: { userId: account.userId }, orderBy: { id: 'desc' } });
  }

  it('getMyOrders zwraca tylko zamowienia wlasciciela sesji, a bez sesji nie czyta danych', async () => {
    const mine = await placeOrderFor(a, 1, 1);
    const theirs = await placeOrderFor(b, 4, 2);

    setRequestCookie(a.cookie);
    const listA = await getMyOrders(1);
    expect(listA.status === 'ready' && listA.orders.orders.map((order) => order.id)).toEqual([mine.id]);

    setRequestCookie(b.cookie);
    const listB = await getMyOrders(1);
    expect(listB.status === 'ready' && listB.orders.orders.map((order) => order.id)).toEqual([theirs.id]);

    setRequestCookie(null);
    expect(await getMyOrders(1)).toEqual({ status: 'unauthenticated' });
    setRequestCookie(`${SESSION_COOKIE}=fake.fake`);
    expect(await getMyOrders(1)).toEqual({ status: 'unauthenticated' });
  });

  it('getMyOrder: zamowienie B pod identyfikatorem A i nieistniejace id daja to samo not-found', async () => {
    const mine = await placeOrderFor(a, 1, 1);
    const theirs = await placeOrderFor(b, 4, 2);
    const before = await state();

    setRequestCookie(a.cookie);
    expect(await getMyOrder(theirs.id)).toEqual({ status: 'not-found' });
    expect(await getMyOrder(999999)).toEqual({ status: 'not-found' });
    const own = await getMyOrder(mine.id);
    expect(own.status === 'ready' && own.order.number).toBe(mine.number);

    setRequestCookie(null);
    expect(await getMyOrder(mine.id)).toEqual({ status: 'unauthenticated' });
    expect(await state()).toEqual(before);
  });

  it('po wylogowaniu historia jest niedostepna, a po ponownym zalogowaniu wraca', async () => {
    const mine = await placeOrderFor(a, 1, 1);
    await signUpAuth.api.signOut({ headers: new Headers({ cookie: a.cookie }) });

    setRequestCookie(a.cookie);
    expect(await getMyOrders(1)).toEqual({ status: 'unauthenticated' });

    const signedIn = await signUpAuth.api.signInEmail({
      body: { email: 'konto-a@example.test', password: TEST_PASSWORD },
      asResponse: true,
    });
    setRequestCookie(cookieFrom(signedIn));
    const list = await getMyOrders(1);
    expect(list.status === 'ready' && list.orders.orders.map((order) => order.id)).toEqual([mine.id]);
  });
});
