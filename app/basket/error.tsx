'use client';

import { useEffect } from 'react';

export default function BasketError({
  error,
  retry,
}: Readonly<{
  error: Error & { digest?: string };
  retry: () => void;
}>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="error" role="alert">
      <h2>Nie udało się wczytać koszyka</h2>
      <p>Wystąpił błąd po stronie serwera. Twoje dane nie zostały zmienione. Spróbuj ponownie za chwilę.</p>
      <button type="button" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
    </div>
  );
}
