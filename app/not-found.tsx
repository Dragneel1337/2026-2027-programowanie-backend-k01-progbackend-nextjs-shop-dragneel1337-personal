import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="error">
      <h2>404 - Nie znaleziono strony</h2>
      <p>Strona, której szukasz, nie istnieje.</p>
      <Link href="/">Powrót do strony głównej</Link>
    </div>
  );
}