'use client';

import { useEffect } from 'react';

export default function FeaturedError({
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
    <section className="featured featured-error" role="alert">
      <h2>Polecane produkty</h2>
      <p>Nie udało się wczytać polecanych produktów.</p>
      <button type="button" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
    </section>
  );
}
