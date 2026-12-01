'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '../lib/auth-client';
import { safeReturnPath } from '../lib/return-path';

export default function SignInButton({
  returnTo,
  label = 'Zaloguj przez GitHub',
}: Readonly<{ returnTo?: string; label?: string }>) {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signIn() {
    setPending(true);
    setFailed(false);
    try {
      const result = await authClient.signIn.social({
        provider: 'github',
        callbackURL: safeReturnPath(returnTo ?? pathname),
      });
      if (result.error) {
        setFailed(true);
        setPending(false);
      }
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <span className="auth-control">
      <button type="button" className="button" onClick={signIn} disabled={pending} aria-busy={pending}>
        {pending ? 'Przekierowanie...' : label}
      </button>
      {failed && (
        <span role="alert" className="form-message form-message--error">
          Logowanie nie powiodło się. Spróbuj ponownie.
        </span>
      )}
    </span>
  );
}
