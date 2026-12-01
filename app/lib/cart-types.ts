export interface CartLine {
  itemId: number;
  productId: number;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  unavailable: boolean;
  overStock: boolean;
}

export interface CartView {
  items: CartLine[];
  total: number;
  totalQuantity: number;
}

export type CartRejection = 'NOT_FOUND' | 'OUT_OF_STOCK' | 'LIMIT_REACHED';

export type CartOperationResult =
  | { ok: true; quantity: number }
  | { ok: false; code: CartRejection };

export interface CartRepository {
  getCart(userId: string): Promise<CartView>;
  addProduct(userId: string, productId: number): Promise<CartOperationResult>;
  setQuantity(userId: string, itemId: number, quantity: number): Promise<CartOperationResult>;
  removeItem(userId: string, itemId: number): Promise<CartOperationResult>;
}

export type CartErrorCode = CartRejection | 'UNAUTHENTICATED' | 'INVALID_INPUT' | 'INTERNAL';

export type CartField = 'productId' | 'itemId' | 'quantity';

export type CartActionResult =
  | { ok: true; quantity: number }
  | { ok: false; code: CartErrorCode; message: string; field?: CartField };
