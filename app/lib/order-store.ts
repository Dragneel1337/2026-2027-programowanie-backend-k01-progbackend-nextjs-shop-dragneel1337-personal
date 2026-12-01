import 'server-only';
import { getPrisma } from './db';
import { createOrderRepository } from './order-repository';
import type { OrderRepository } from './order-types';

let repository: OrderRepository | undefined;

export function getOrderRepository(): OrderRepository {
  repository ??= createOrderRepository(getPrisma());
  return repository;
}
