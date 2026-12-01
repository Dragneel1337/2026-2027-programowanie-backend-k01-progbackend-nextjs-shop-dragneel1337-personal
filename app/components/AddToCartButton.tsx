'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { addProductAction } from '../lib/cart-actions';
import type { CartActionResult } from '../lib/cart-types';
import SubmitButton from './SubmitButton';

export default function AddToCartButton({ productId }: Readonly<{ productId: number }>) {
  const [state, action] = useActionState<CartActionResult | null, FormData>(addProductAction, null);
  const messageId = `add-to-cart-message-${productId}`;

  return (
    <form action={action} className="add-to-cart">
      <input type="hidden" name="productId" value={productId} />
      <SubmitButton pendingLabel="Dodawanie...">Dodaj do koszyka</SubmitButton>
      <div id={messageId} aria-live="polite">
        {state?.ok === true && (
          <span className="form-message form-message--ok">
            Dodano. W koszyku: {state.quantity} szt. <Link href="/basket">Zobacz koszyk</Link>
          </span>
        )}
        {state?.ok === false && (
          <span role="alert" className="form-message form-message--error">
            {state.message}{' '}
            {state.code === 'UNAUTHENTICATED' && <Link href="/basket">Przejdź do logowania</Link>}
          </span>
        )}
      </div>
    </form>
  );
}
