export interface OrderSummary {
  id: number;
  number: string;
  createdAt: string;
  total: number;
  itemCount: number;
}

export interface OrderLineView {
  productId: number | null;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderDetails extends OrderSummary {
  items: OrderLineView[];
}

export interface OrderPage {
  orders: OrderSummary[];
  page: number;
  pageSize: number;
  totalOrders: number;
  totalPages: number;
}

export type CheckoutRejection = 'EMPTY_CART' | 'OUT_OF_STOCK';

export type CheckoutResult =
  | { ok: true; order: { id: number; number: string; total: number }; replayed: boolean }
  | { ok: false; code: CheckoutRejection; productId?: number };

export interface OrderRepository {
  checkout(userId: string, requestKey: string): Promise<CheckoutResult>;
  listOrders(userId: string, page: number): Promise<OrderPage>;
  getOrder(userId: string, orderId: number): Promise<OrderDetails | null>;
}

export type CheckoutErrorCode =
  | CheckoutRejection
  | 'UNAUTHENTICATED'
  | 'INVALID_INPUT'
  | 'INTERNAL';

export type CheckoutActionResult = {
  ok: false;
  code: CheckoutErrorCode;
  message: string;
};
