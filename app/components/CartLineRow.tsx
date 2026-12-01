'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useActionState } from 'react';
import { removeItemAction, setQuantityAction } from '../lib/cart-actions';
import type { CartActionResult, CartLine } from '../lib/cart-types';
import { formatPrice } from '../lib/format';
import SubmitButton from './SubmitButton';

export default function CartLineRow({ line }: Readonly<{ line: CartLine }>) {
  const [setState, setAction] = useActionState<CartActionResult | null, FormData>(setQuantityAction, null);
  const [removeState, removeAction] = useActionState<CartActionResult | null, FormData>(removeItemAction, null);
  const quantityErrorId = `cart-quantity-error-${line.itemId}`;
  const setError = setState?.ok === false ? setState : null;
  const removeError = removeState?.ok === false ? removeState : null;

  return (
    <li className="cart-line">
      <Image src={line.image} alt="" width={64} height={64} />
      <div className="cart-line-body">
        <h2>
          <Link href={`/product-list/${line.productId}`}>{line.name}</Link>
        </h2>
        <p className="product-meta">Cena jednostkowa: {formatPrice(line.unitPrice)}</p>
        <p className="product-meta">Wartość pozycji: {formatPrice(line.lineTotal)}</p>
        {line.unavailable && (
          <p className="form-message form-message--error" role="status">
            Produkt jest obecnie niedostępny. Zmniejsz ilość albo usuń pozycję.
          </p>
        )}
        {!line.unavailable && line.overStock && (
          <p className="form-message form-message--error" role="status">
            Dostępnych jest tylko {line.stock} szt. Zmniejsz ilość albo usuń pozycję.
          </p>
        )}
        <div className="cart-line-controls">
          <form action={setAction} noValidate className="cart-quantity-form">
            <input type="hidden" name="itemId" value={line.itemId} />
            <label htmlFor={`cart-quantity-${line.itemId}`}>Ilość</label>
            <input
              id={`cart-quantity-${line.itemId}`}
              name="quantity"
              type="number"
              inputMode="numeric"
              defaultValue={line.quantity}
              aria-invalid={setError !== null}
              aria-describedby={setError === null ? undefined : quantityErrorId}
            />
            <SubmitButton pendingLabel="Zapisywanie...">Zmień ilość</SubmitButton>
          </form>
          <form action={removeAction} className="cart-remove-form">
            <input type="hidden" name="itemId" value={line.itemId} />
            <SubmitButton pendingLabel="Usuwanie..." className="button button--secondary">
              Usuń
            </SubmitButton>
          </form>
        </div>
        {setError !== null && (
          <p id={quantityErrorId} role="alert" className="form-message form-message--error">
            {setError.message}
          </p>
        )}
        {removeError !== null && (
          <p role="alert" className="form-message form-message--error">
            {removeError.message}
          </p>
        )}
      </div>
    </li>
  );
}
