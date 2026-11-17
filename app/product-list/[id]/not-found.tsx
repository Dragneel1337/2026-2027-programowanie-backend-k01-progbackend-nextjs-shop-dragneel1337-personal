import Link from 'next/link';

export default function ProductNotFound() {
  return (
    <div className="error">
      <h2>Nie znaleziono produktu</h2>
      <p>Produkt o podanym identyfikatorze nie istnieje lub adres jest niepoprawny.</p>
      <Link href="/product-list">Wróć do katalogu</Link>
    </div>
  );
}
