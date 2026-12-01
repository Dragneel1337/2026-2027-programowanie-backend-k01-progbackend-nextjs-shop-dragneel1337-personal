import 'server-only';
import { getCartRepository } from './cart-store';
import type { CartView } from './cart-types';
import { getCurrentSession } from './session';

export type MyCart =
  | { status: 'unauthenticated' }
  | { status: 'ready'; userName: string; cart: CartView };

export async function getMyCart(): Promise<MyCart> {
  const session = await getCurrentSession();
  if (session === null) {
    return { status: 'unauthenticated' };
  }
  const cart = await getCartRepository().getCart(session.user.id);
  return { status: 'ready', userName: session.user.name, cart };
}
