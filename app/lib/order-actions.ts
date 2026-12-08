'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getOrderRepository } from './order-store';
import type { CheckoutActionResult, CheckoutErrorCode, CheckoutResult } from './order-types';
import { parseRequestKey } from './order-validation';
import { logServerError } from './server-log';
import { getCurrentUserId } from './session';

const MESSAGES: Record<CheckoutErrorCode, string> = {
  UNAUTHENTICATED: 'Zaloguj się, aby złożyć zamówienie.',
  INVALID_INPUT: 'Nieprawidłowe żądanie. Odśwież stronę i spróbuj ponownie.',
  EMPTY_CART: 'Twój koszyk jest pusty.',
  OUT_OF_STOCK: 'Brak wystarczającego stanu magazynowego dla co najmniej jednej pozycji. Zmniejsz ilość lub usuń pozycję.',
  INTERNAL: 'Nie udało się złożyć zamówienia. Spróbuj ponownie później.',
};

function failure(code: CheckoutErrorCode): CheckoutActionResult {
  return { ok: false, code, message: MESSAGES[code] };
}

export async function checkoutAction(
  _previous: CheckoutActionResult | null,
  formData: FormData,
): Promise<CheckoutActionResult> {
  let result: CheckoutResult;
  try {
    const userId = await getCurrentUserId();
    if (userId === null) {
      return failure('UNAUTHENTICATED');
    }
    const requestKey = parseRequestKey(formData.get('requestKey'));
    if (requestKey === null) {
      return failure('INVALID_INPUT');
    }
    result = await getOrderRepository().checkout(userId, requestKey);
  } catch (error) {
    logServerError('order.checkout', error);
    return failure('INTERNAL');
  }

  if (!result.ok) {
    return failure(result.code);
  }
  revalidatePath('/basket');
  revalidatePath('/order-history');
  redirect('/order-history');
}
