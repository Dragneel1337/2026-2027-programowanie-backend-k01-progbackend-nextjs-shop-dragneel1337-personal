import 'server-only';
import { createCartRepository } from './cart-repository';
import type { CartRepository } from './cart-types';
import { getPrisma } from './db';

let repository: CartRepository | undefined;

export function getCartRepository(): CartRepository {
  repository ??= createCartRepository(getPrisma());
  return repository;
}
