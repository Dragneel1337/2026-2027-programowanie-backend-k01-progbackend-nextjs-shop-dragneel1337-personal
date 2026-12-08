'use server';

import { revalidatePath } from 'next/cache';
import { getCartRepository } from './cart-store';
import type { CartActionResult, CartErrorCode, CartField, CartOperationResult } from './cart-types';
import { parseCartProductId, parseItemId, parseQuantity } from './cart-validation';
import { logServerError } from './server-log';
import { getCurrentUserId } from './session';

const MESSAGES: Record<CartErrorCode, string> = {
  UNAUTHENTICATED: 'Zaloguj się, aby korzystać z koszyka.',
  INVALID_INPUT: 'Nieprawidłowe dane.',
  NOT_FOUND: 'Nie znaleziono produktu lub pozycji koszyka.',
  OUT_OF_STOCK: 'Brak wystarczającego stanu magazynowego.',
  LIMIT_REACHED: 'Osiągnięto limit 99 sztuk jednego produktu.',
  INTERNAL: 'Nie udało się zapisać zmian. Spróbuj ponownie później.',
};

const FIELD_MESSAGES: Record<CartField, string> = {
  productId: 'Nieprawidłowy identyfikator produktu.',
  itemId: 'Nieprawidłowy identyfikator pozycji.',
  quantity: 'Podaj całkowitą ilość od 1 do 99.',
};

function failure(code: CartErrorCode, field?: CartField): CartActionResult {
  const message = field === undefined ? MESSAGES[code] : FIELD_MESSAGES[field];
  return field === undefined ? { ok: false, code, message } : { ok: false, code, message, field };
}

function fromOperation(result: CartOperationResult): CartActionResult {
  if (result.ok) {
    revalidatePath('/basket');
    return { ok: true, quantity: result.quantity };
  }
  return failure(result.code);
}

async function runForCurrentUser(
  operation: (userId: string) => CartActionResult | Promise<CartActionResult>,
): Promise<CartActionResult> {
  try {
    const userId = await getCurrentUserId();
    if (userId === null) {
      return failure('UNAUTHENTICATED');
    }
    return await operation(userId);
  } catch (error) {
    logServerError('cart.mutation', error);
    return failure('INTERNAL');
  }
}

export async function addProductAction(
  _previous: CartActionResult | null,
  formData: FormData,
): Promise<CartActionResult> {
  return runForCurrentUser(async (userId) => {
    const productId = parseCartProductId(formData.get('productId'));
    if (productId === null) {
      return failure('INVALID_INPUT', 'productId');
    }
    return fromOperation(await getCartRepository().addProduct(userId, productId));
  });
}

export async function setQuantityAction(
  _previous: CartActionResult | null,
  formData: FormData,
): Promise<CartActionResult> {
  return runForCurrentUser(async (userId) => {
    const itemId = parseItemId(formData.get('itemId'));
    if (itemId === null) {
      return failure('INVALID_INPUT', 'itemId');
    }
    const quantity = parseQuantity(formData.get('quantity'));
    if (quantity === null) {
      return failure('INVALID_INPUT', 'quantity');
    }
    return fromOperation(await getCartRepository().setQuantity(userId, itemId, quantity));
  });
}

export async function removeItemAction(
  _previous: CartActionResult | null,
  formData: FormData,
): Promise<CartActionResult> {
  return runForCurrentUser(async (userId) => {
    const itemId = parseItemId(formData.get('itemId'));
    if (itemId === null) {
      return failure('INVALID_INPUT', 'itemId');
    }
    return fromOperation(await getCartRepository().removeItem(userId, itemId));
  });
}
