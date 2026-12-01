import 'server-only';
import { getOrderRepository } from './order-store';
import type { OrderDetails, OrderPage } from './order-types';
import { getCurrentSession } from './session';

export type MyOrders =
  | { status: 'unauthenticated' }
  | { status: 'ready'; userName: string; orders: OrderPage };

export type MyOrder =
  | { status: 'unauthenticated' }
  | { status: 'not-found' }
  | { status: 'ready'; userName: string; order: OrderDetails };

export async function getMyOrders(page: number): Promise<MyOrders> {
  const session = await getCurrentSession();
  if (session === null) {
    return { status: 'unauthenticated' };
  }
  const orders = await getOrderRepository().listOrders(session.user.id, page);
  return { status: 'ready', userName: session.user.name, orders };
}

export async function getMyOrder(orderId: number): Promise<MyOrder> {
  const session = await getCurrentSession();
  if (session === null) {
    return { status: 'unauthenticated' };
  }
  const order = await getOrderRepository().getOrder(session.user.id, orderId);
  if (order === null) {
    return { status: 'not-found' };
  }
  return { status: 'ready', userName: session.user.name, order };
}
