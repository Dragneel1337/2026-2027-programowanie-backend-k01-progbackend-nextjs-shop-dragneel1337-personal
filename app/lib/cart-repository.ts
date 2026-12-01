import type { PrismaClient } from '@/generated/prisma/client';
import { buildCartView, emptyCart } from './cart-view';
import type { CartOperationResult, CartRejection, CartRepository } from './cart-types';
import { MAX_ITEM_ID, MAX_QUANTITY, MIN_QUANTITY } from './cart-validation';
import { MAX_PRODUCT_ID } from './product-id';

class CartRejectedError extends Error {
  constructor(readonly code: CartRejection) {
    super(code);
  }
}

function assertIdInRange(value: number, max: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new RangeError(`Invalid ${name}: ${value}`);
  }
}

function assertQuantityInRange(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity < MIN_QUANTITY || quantity > MAX_QUANTITY) {
    throw new RangeError(`Invalid quantity: ${quantity}`);
  }
}

function assertUserId(userId: string): void {
  if (typeof userId !== 'string' || userId === '') {
    throw new TypeError('userId is required');
  }
}

export function createCartRepository(prisma: PrismaClient): CartRepository {
  async function explainRejectedAdd(
    tx: Pick<PrismaClient, 'product' | 'cartItem'>,
    userId: string,
    productId: number,
  ): Promise<CartRejection> {
    const product = await tx.product.findUnique({ where: { id: productId }, select: { amount: true } });
    if (product === null) {
      return 'NOT_FOUND';
    }
    if (product.amount < 1) {
      return 'OUT_OF_STOCK';
    }
    const existing = await tx.cartItem.findFirst({
      where: { productId, cart: { userId } },
      select: { quantity: true },
    });
    if (existing !== null && existing.quantity >= MAX_QUANTITY) {
      return 'LIMIT_REACHED';
    }
    return 'OUT_OF_STOCK';
  }

  return {
    async getCart(userId) {
      assertUserId(userId);
      const cart = await prisma.cart.findUnique({
        where: { userId },
        select: {
          items: {
            orderBy: { id: 'asc' },
            select: {
              id: true,
              quantity: true,
              product: { select: { id: true, name: true, image: true, price: true, amount: true } },
            },
          },
        },
      });
      return cart === null ? emptyCart() : buildCartView(cart.items);
    },

    async addProduct(userId, productId) {
      assertUserId(userId);
      assertIdInRange(productId, MAX_PRODUCT_ID, 'productId');
      try {
        return await prisma.$transaction(async (tx) => {
          const [cart] = await tx.$queryRaw<{ id: number }[]>`
            INSERT INTO "Cart" ("userId", "updatedAt")
            VALUES (${userId}, now())
            ON CONFLICT ("userId") DO UPDATE SET "updatedAt" = now()
            RETURNING "id"
          `;

          const rows = await tx.$queryRaw<{ quantity: number }[]>`
            INSERT INTO "CartItem" ("cartId", "productId", "quantity", "updatedAt")
            SELECT ${cart.id}::int, p."id", 1, now()
            FROM "Product" p
            WHERE p."id" = ${productId}::int AND p."amount" >= 1
            ON CONFLICT ("cartId", "productId") DO UPDATE
            SET "quantity" = "CartItem"."quantity" + 1, "updatedAt" = now()
            WHERE "CartItem"."quantity" + 1 <=
              LEAST(${MAX_QUANTITY}::int, (SELECT "amount" FROM "Product" WHERE "id" = ${productId}::int))
            RETURNING "quantity"
          `;

          if (rows.length === 0) {
            throw new CartRejectedError(await explainRejectedAdd(tx, userId, productId));
          }
          return { ok: true, quantity: rows[0].quantity } satisfies CartOperationResult;
        });
      } catch (error) {
        if (error instanceof CartRejectedError) {
          return { ok: false, code: error.code };
        }
        throw error;
      }
    },

    async setQuantity(userId, itemId, quantity) {
      assertUserId(userId);
      assertIdInRange(itemId, MAX_ITEM_ID, 'itemId');
      assertQuantityInRange(quantity);

      const { count } = await prisma.cartItem.updateMany({
        where: { id: itemId, cart: { userId }, product: { amount: { gte: quantity } } },
        data: { quantity },
      });
      if (count === 1) {
        return { ok: true, quantity };
      }

      const own = await prisma.cartItem.findFirst({
        where: { id: itemId, cart: { userId } },
        select: { id: true },
      });
      return { ok: false, code: own === null ? 'NOT_FOUND' : 'OUT_OF_STOCK' };
    },

    async removeItem(userId, itemId) {
      assertUserId(userId);
      assertIdInRange(itemId, MAX_ITEM_ID, 'itemId');

      const { count } = await prisma.cartItem.deleteMany({
        where: { id: itemId, cart: { userId } },
      });
      return count === 1 ? { ok: true, quantity: 0 } : { ok: false, code: 'NOT_FOUND' };
    },
  };
}
