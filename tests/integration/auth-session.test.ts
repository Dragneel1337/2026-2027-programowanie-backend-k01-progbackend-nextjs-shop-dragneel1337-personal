import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { createAuthOptions } from '@/app/lib/auth-options';
import { createCartRepository } from '@/app/lib/cart-repository';
import { assertTestConnection, createPrisma, resolveTestDatabase, seedCartCatalog } from './helpers';

const mocks = vi.hoisted(() => ({
  requestHeaders: { current: new Headers() },
  revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({ headers: async () => mocks.requestHeaders.current }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { addProductAction, removeItemAction, setQuantityAction } from '@/app/lib/cart-actions';
import { getMyCart } from '@/app/lib/cart-queries';
import { getCurrentSession, getCurrentUserId } from '@/app/lib/session';

const database = resolveTestDatabase();
const prisma = createPrisma(database.url);
const repository = createCartRepository(prisma);

const SESSION_COOKIE = 'better-auth.session_token';

let signUpAuth: ReturnType<typeof createSignUpAuth>;

function createSignUpAuth() {
  return betterAuth({
    ...createAuthOptions(),
    emailAndPassword: { enabled: true },
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
  });
}

interface TestAccount {
  userId: string;
  cookie: string;
}

async function signUp(label: string): Promise<TestAccount> {
  const email = `${label}@example.test`;
  const response = await signUpAuth.api.signUpEmail({
    body: { name: `Konto ${label}`, email, password: 'Test-password-123!' },
    asResponse: true,
  });
  const cookie = response.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0])
    .join('; ');
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { userId: user.id, cookie };
}

function useCookie(cookie: string | null): void {
  mocks.requestHeaders.current = new Headers(cookie === null ? {} : { cookie });
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

async function cartSnapshot() {
  return {
    carts: await prisma.cart.findMany({ orderBy: { id: 'asc' } }),
    items: await prisma.cartItem.findMany({ orderBy: { id: 'asc' } }),
  };
}

let a: TestAccount;
let b: TestAccount;

beforeAll(async () => {
  vi.stubEnv('BETTER_AUTH_SECRET', 'integration-test-secret-with-32-plus-chars');
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('GITHUB_CLIENT_ID', 'integration-client-id');
  vi.stubEnv('GITHUB_CLIENT_SECRET', 'integration-client-secret');
  vi.stubEnv('DATABASE_URL', database.url);
  delete (globalThis as { shopPrisma?: unknown }).shopPrisma;

  await seedCartCatalog(prisma);
  signUpAuth = createSignUpAuth();
});

beforeEach(async () => {
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.product.update({ where: { id: 1 }, data: { amount: 5 } });
  mocks.revalidatePath.mockClear();
  a = await signUp('konto-a');
  b = await signUp('konto-b');
  useCookie(null);
});

afterAll(async () => {
  const shared = (globalThis as { shopPrisma?: { $disconnect(): Promise<void> } }).shopPrisma;
  await shared?.$disconnect();
  delete (globalThis as { shopPrisma?: unknown }).shopPrisma;
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

describe('polaczenie testowe', () => {
  it('modul aplikacji laczy sie wylacznie z baza testowa', async () => {
    const { getPrisma } = await import('@/app/lib/db');
    await assertTestConnection(getPrisma());
  });
});

describe('sesja odczytywana z naglowkow zadania', () => {
  it('poprawne cookie daje identyfikator wlasciciela z bazy, a nie z klienta', async () => {
    useCookie(a.cookie);
    expect((await getCurrentSession())?.user.id).toBe(a.userId);
    expect(await getCurrentUserId()).toBe(a.userId);

    useCookie(b.cookie);
    expect(await getCurrentUserId()).toBe(b.userId);
    expect(a.userId).not.toBe(b.userId);
  });

  it('brak cookie, falszywe cookie, zmieniony podpis i token bez podpisu nie daja sesji', async () => {
    useCookie(null);
    expect(await getCurrentUserId()).toBeNull();

    useCookie(`${SESSION_COOKIE}=fake.fake`);
    expect(await getCurrentUserId()).toBeNull();

    const value = a.cookie.slice(a.cookie.indexOf('=') + 1);
    const tampered = `${value.slice(0, -4)}AAAA`;
    useCookie(`${SESSION_COOKIE}=${tampered}`);
    expect(await getCurrentUserId()).toBeNull();

    const token = decodeURIComponent(value).split('.')[0];
    useCookie(`${SESSION_COOKIE}=${token}`);
    expect(await getCurrentUserId()).toBeNull();

    const row = await prisma.session.findFirstOrThrow({ where: { userId: a.userId } });
    useCookie(`${SESSION_COOKIE}=${row.token}`);
    expect(await getCurrentUserId()).toBeNull();
  });

  it('sesja usunieta z bazy jest odrzucana od razu, bo cookieCache jest wylaczony', async () => {
    useCookie(a.cookie);
    expect(await getCurrentUserId()).toBe(a.userId);

    await prisma.session.deleteMany({ where: { userId: a.userId } });

    expect(await getCurrentUserId()).toBeNull();
  });

  it('sesja wygasla w bazie jest odrzucana', async () => {
    useCookie(a.cookie);
    expect(await getCurrentUserId()).toBe(a.userId);

    await prisma.session.updateMany({ where: { userId: a.userId }, data: { expiresAt: new Date(Date.now() - 1000) } });

    expect(await getCurrentUserId()).toBeNull();
  });

  it('wylogowanie unieważnia biezaca sesje i nie dotyka sesji innego uzytkownika', async () => {
    await signUpAuth.api.signOut({ headers: new Headers({ cookie: a.cookie }) });

    useCookie(a.cookie);
    expect(await getCurrentUserId()).toBeNull();
    useCookie(b.cookie);
    expect(await getCurrentUserId()).toBe(b.userId);
  });
});

describe('akcje koszyka a tozsamosc z sesji', () => {
  it('dodaje produkt do koszyka wlasciciela sesji, ignorujac pole userId z formularza', async () => {
    useCookie(a.cookie);
    const result = await addProductAction(null, form({ productId: '1', userId: b.userId, ownerId: b.userId }));

    expect(result).toEqual({ ok: true, quantity: 1 });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/basket');
    expect((await repository.getCart(a.userId)).items).toHaveLength(1);
    expect((await repository.getCart(b.userId)).items).toEqual([]);
  });

  it('uzytkownik A nie moze zmienic ani usunac pozycji uzytkownika B, a koszyk B pozostaje bez zmian', async () => {
    await repository.addProduct(b.userId, 1);
    await repository.addProduct(b.userId, 1);
    const itemB = await prisma.cartItem.findFirstOrThrow({ where: { cart: { userId: b.userId } } });
    const before = await cartSnapshot();

    useCookie(a.cookie);
    const setResult = await setQuantityAction(null, form({ itemId: String(itemB.id), quantity: '1', userId: b.userId }));
    const removeResult = await removeItemAction(null, form({ itemId: String(itemB.id), cartId: String(itemB.cartId) }));

    expect(setResult).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(removeResult).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(await cartSnapshot()).toEqual(before);
  });

  it.each([
    ['bez cookie', null],
    ['z falszywym cookie', `${SESSION_COOKIE}=fake.fake`],
  ])('mutacje %s sa odrzucane bez zmiany danych', async (_label, cookie) => {
    await repository.addProduct(b.userId, 1);
    const itemB = await prisma.cartItem.findFirstOrThrow({ where: { cart: { userId: b.userId } } });
    const before = await cartSnapshot();

    useCookie(cookie);
    const results = await Promise.all([
      addProductAction(null, form({ productId: '1' })),
      setQuantityAction(null, form({ itemId: String(itemB.id), quantity: '3' })),
      removeItemAction(null, form({ itemId: String(itemB.id) })),
    ]);

    for (const result of results) {
      expect(result).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
    }
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(await cartSnapshot()).toEqual(before);
  });

  it('po uniewaznieniu sesji w bazie ta sama mutacja jest odrzucana', async () => {
    useCookie(a.cookie);
    expect(await addProductAction(null, form({ productId: '1' }))).toMatchObject({ ok: true });
    const before = await cartSnapshot();

    await prisma.session.deleteMany({ where: { userId: a.userId } });

    expect(await addProductAction(null, form({ productId: '1' }))).toMatchObject({
      ok: false,
      code: 'UNAUTHENTICATED',
    });
    expect(await cartSnapshot()).toEqual(before);
  });

  it('po wygasnieciu sesji mutacja jest odrzucana', async () => {
    useCookie(a.cookie);
    await prisma.session.updateMany({ where: { userId: a.userId }, data: { expiresAt: new Date(Date.now() - 1000) } });

    expect(await addProductAction(null, form({ productId: '1' }))).toMatchObject({
      ok: false,
      code: 'UNAUTHENTICATED',
    });
    expect(await prisma.cartItem.count()).toBe(0);
  });

  it('po wylogowaniu koszyk pozostaje w bazie i wraca po ponownym uzyciu sesji tego samego uzytkownika', async () => {
    useCookie(a.cookie);
    await addProductAction(null, form({ productId: '1' }));
    await signUpAuth.api.signOut({ headers: new Headers({ cookie: a.cookie }) });

    expect(await getMyCart()).toEqual({ status: 'unauthenticated' });
    expect(await prisma.cartItem.count()).toBe(1);

    const signedIn = await signUpAuth.api.signInEmail({
      body: { email: 'konto-a@example.test', password: 'Test-password-123!' },
      asResponse: true,
    });
    useCookie(
      signedIn.headers
        .getSetCookie()
        .map((entry) => entry.split(';')[0])
        .join('; '),
    );
    const my = await getMyCart();
    expect(my.status).toBe('ready');
    expect(my.status === 'ready' && my.cart.items.map((line) => line.productId)).toEqual([1]);
  });

  it('getMyCart zwraca tylko koszyk wlasciciela sesji i bez sesji nie czyta danych', async () => {
    await repository.addProduct(a.userId, 1);
    await repository.addProduct(b.userId, 2);

    useCookie(b.cookie);
    const my = await getMyCart();
    expect(my.status === 'ready' && my.cart.items.map((line) => line.productId)).toEqual([2]);

    useCookie(null);
    expect(await getMyCart()).toEqual({ status: 'unauthenticated' });
  });
});
