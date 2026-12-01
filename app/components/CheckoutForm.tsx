'use client';

import { useActionState } from 'react';
import { checkoutAction } from '../lib/order-actions';
import type { CheckoutActionResult } from '../lib/order-types';
import SubmitButton from './SubmitButton';

export default function CheckoutForm({
  requestKey,
  disabled,
  disabledReason,
}: Readonly<{ requestKey: string; disabled: boolean; disabledReason?: string }>) {
  const [state, action] = useActionState<CheckoutActionResult | null, FormData>(checkoutAction, null);
  const noteId = 'checkout-note';

  return (
    <form action={action} className="checkout-form">
      <input type="hidden" name="requestKey" value={requestKey} />
      {disabled ? (
        <button type="button" className="button" disabled aria-describedby={noteId}>
          Złóż zamówienie
        </button>
      ) : (
        <SubmitButton pendingLabel="Składanie zamówienia...">Złóż zamówienie</SubmitButton>
      )}
      {disabled && disabledReason !== undefined && <p id={noteId}>{disabledReason}</p>}
      {state !== null && (
        <p role="alert" className="form-message form-message--error">
          {state.message}
        </p>
      )}
    </form>
  );
}
