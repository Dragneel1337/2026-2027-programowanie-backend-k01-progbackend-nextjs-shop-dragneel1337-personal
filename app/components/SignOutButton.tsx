'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '../lib/auth-client';

export default function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setFailed(true);
        return;
      }
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="auth-control">
      <button type="button" className="button button--secondary" onClick={signOut} disabled={pending} aria-busy={pending}>
        {pending ? 'Wylogowywanie...' : 'Wyloguj'}
      </button>
      {failed && (
        <span role="alert" className="form-message form-message--error">
          Nie udało się wylogować.
        </span>
      )}
    </span>
  );
}
