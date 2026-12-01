import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { toSafeNumber } from './money';
import type {
  CheckoutRejection,
  CheckoutResult,
  OrderDetails,
  OrderPage,
  OrderRepository,
  OrderSummary,
} from './order-types';
import { MAX_ORDER_ID, MAX_ORDER_PAGE, ORDER_PAGE_SIZE } from './order-validation';

class CheckoutRejectedError extends Error {
  constructor(
    readonly code: CheckoutRejection,
    readonly productId?: number,
  ) {
    super(code);
  }
}

class CheckoutReplayError extends Error {}

interface CartLineRow {
  productId: number;
  quantity: number;
}

interface PurchasedProductRow {
  price: number;
  code: string;
  name: string;
}

interface PurchasedLine {
  productId: number;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: bigint;
}

interface StoredOrderRow {
  id: number;
  number: string;
  total: bigint;
}

function assertUserId(userId: string): void {
  if (typeof userId !== 'string' || userId === '') {
    throw new TypeError('userId is required');
  }
}

function assertRequestKey(requestKey: string): void {
  if (typeof requestKey !== 'string' || requestKey.length < 8 || requestKey.length > 64) {
    throw new RangeError('Invalid requestKey');
  }
}

function toSummary(row: {
  id: number;
  number: string;
  createdAt: Date;
  total: bigint;
  itemCount: number;
}): OrderSummary {
  return {
    id: row.id,
    number: row.number,
    createdAt: row.createdAt.toISOString(),
    total: toSafeNumber(row.total),
    itemCount: row.itemCount,
  };
}

export function createOrderRepository(prisma: PrismaClient): OrderRepository {
  async function findByRequestKey(
    tx: Prisma.TransactionClient,
    userId: string,
    requestKey: string,
  ): Promise<StoredOrderRow | null> {
    const order = await tx.order.findUnique({
      where: { userId_requestKey: { userId, requestKey } },
      select: { id: true, number: true, total: true },
    });
    return order;
  }

  function replayed(order: StoredOrderRow): CheckoutResult {
    return {
      ok: true,
      order: { id: order.id, number: order.number, total: toSafeNumber(order.total) },
      replayed: true,
    };
  }

  return {
    async checkout(userId, requestKey) {
      assertUserId(userId);
      assertRequestKey(requestKey);

      try {
        return await prisma.$transaction(async (tx) => {
          const carts = await tx.$queryRaw<{ id: number }[]>`
            SELECT "id" FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE
          `;

          const existing = await findByRequestKey(tx, userId, requestKey);
          if (existing !== null) {
            return replayed(existing);
          }
          if (carts.length === 0) {
            throw new CheckoutRejectedError('EMPTY_CART');
          }
          const cartId = carts[0].id;

          const lines = await tx.$queryRaw<CartLineRow[]>`
            SELECT "productId", "quantity" FROM "CartItem"
            WHERE "cartId" = ${cartId}::int
            ORDER BY "productId"
            FOR UPDATE
          `;
          if (lines.length === 0) {
            throw new CheckoutRejectedError('EMPTY_CART');
          }

          const purchased: PurchasedLine[] = [];
          let total = BigInt(0);
          let itemCount = 0;
          for (const line of lines) {
            const rows = await tx.$queryRaw<PurchasedProductRow[]>`
              UPDATE "Product"
              SET "amount" = "amount" - ${line.quantity}::int, "updatedAt" = now()
              WHERE "id" = ${line.productId}::int AND "amount" >= ${line.quantity}::int
              RETURNING "price", "code", "name"
            `;
            if (rows.length === 0) {
              throw new CheckoutRejectedError('OUT_OF_STOCK', line.productId);
            }
            const lineTotal = BigInt(rows[0].price) * BigInt(line.quantity);
            total += lineTotal;
            itemCount += line.quantity;
            purchased.push({
              productId: line.productId,
              code: rows[0].code,
              name: rows[0].name,
              unitPrice: rows[0].price,
              quantity: line.quantity,
              lineTotal,
            });
          }
          const totalNumber = toSafeNumber(total);

          const created = await tx.$queryRaw<{ id: number; number: string }[]>`
            WITH next AS (
              SELECT nextval(pg_get_serial_sequence('"Order"', 'id'))::int AS "id"
            )
            INSERT INTO "Order" ("id", "number", "requestKey", "userId", "total", "itemCount")
            SELECT "id", 'ZAM-' || lpad("id"::text, 8, '0'), ${requestKey}, ${userId},
                   ${total.toString()}::bigint, ${itemCount}::int
            FROM next
            ON CONFLICT ("userId", "requestKey") DO NOTHING
            RETURNING "id", "number"
          `;
          if (created.length === 0) {
            throw new CheckoutReplayError();
          }

          await tx.orderItem.createMany({
            data: purchased.map((line) => ({
              orderId: created[0].id,
              productId: line.productId,
              productCode: line.code,
              productName: line.name,
              unitPrice: line.unitPrice,
              quantity: line.quantity,
              lineTotal: line.lineTotal,
            })),
          });
          await tx.cartItem.deleteMany({ where: { cartId } });

          return {
            ok: true,
            order: { id: created[0].id, number: created[0].number, total: totalNumber },
            replayed: false,
          } satisfies CheckoutResult;
        });
      } catch (error) {
        if (error instanceof CheckoutRejectedError) {
          return error.productId === undefined
            ? { ok: false, code: error.code }
            : { ok: false, code: error.code, productId: error.productId };
        }
        if (error instanceof CheckoutReplayError) {
          const order = await prisma.order.findUnique({
            where: { userId_requestKey: { userId, requestKey } },
            select: { id: true, number: true, total: true },
          });
          if (order !== null) {
            return replayed(order);
          }
        }
        throw error;
      }
    },

    async listOrders(userId, page) {
      assertUserId(userId);
      if (!Number.isSafeInteger(page) || page < 1 || page > MAX_ORDER_PAGE) {
        throw new RangeError(`Invalid page: ${page}`);
      }
      const [totalOrders, rows] = await prisma.$transaction([
        prisma.order.count({ where: { userId } }),
        prisma.order.findMany({
          where: { userId },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * ORDER_PAGE_SIZE,
          take: ORDER_PAGE_SIZE,
          select: { id: true, number: true, createdAt: true, total: true, itemCount: true },
        }),
      ]);
      return {
        orders: rows.map(toSummary),
        page,
        pageSize: ORDER_PAGE_SIZE,
        totalOrders,
        totalPages: Math.max(1, Math.ceil(totalOrders / ORDER_PAGE_SIZE)),
      } satisfies OrderPage;
    },

    async getOrder(userId, orderId) {
      assertUserId(userId);
      if (!Number.isSafeInteger(orderId) || orderId < 1 || orderId > MAX_ORDER_ID) {
        throw new RangeError(`Invalid orderId: ${orderId}`);
      }
      const order = await prisma.order.findFirst({
        where: { id: orderId, userId },
        select: {
          id: true,
          number: true,
          createdAt: true,
          total: true,
          itemCount: true,
          items: {
            orderBy: { id: 'asc' },
            select: {
              productId: true,
              productCode: true,
              productName: true,
              unitPrice: true,
              quantity: true,
              lineTotal: true,
            },
          },
        },
      });
      if (order === null) {
        return null;
      }
      return {
        ...toSummary(order),
        items: order.items.map((item) => ({
          productId: item.productId,
          code: item.productCode,
          name: item.productName,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          lineTotal: toSafeNumber(item.lineTotal),
        })),
      } satisfies OrderDetails;
    },
  };
}
