'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="error">
      <h2>Wystąpił nieoczekiwany błąd!</h2>
      <p>Przepraszamy, nie udało się załadować katalogu.</p>
      <button onClick={() => reset()}>Spróbuj ponownie</button>
    </div>
  );
}