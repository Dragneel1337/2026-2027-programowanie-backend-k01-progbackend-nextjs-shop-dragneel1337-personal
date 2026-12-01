import Link from 'next/link';

export default function OrderNotFound() {
  return (
    <div className="error">
      <h2>Nie znaleziono zamówienia</h2>
      <p>Zamówienie nie istnieje, nie należy do Ciebie lub adres jest niepoprawny.</p>
      <Link href="/order-history">Wróć do historii zamówień</Link>
    </div>
  );
}
