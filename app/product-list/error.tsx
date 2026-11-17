'use client';

import { useEffect } from 'react';

export default function Error({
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
      <h2>Wystąpił nieoczekiwany błąd!</h2>
      <p>Przepraszamy, nie udało się załadować tej części sklepu. Spróbuj ponownie za chwilę.</p>
      <button type="button" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
    </div>
  );
}
