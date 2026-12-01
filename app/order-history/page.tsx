import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import SignInButton from '../components/SignInButton';
import { formatDate, formatPrice } from '../lib/format';
import { getMyOrders } from '../lib/order-queries';
import { parseOrderPage } from '../lib/order-validation';

export default async function OrderHistoryPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ page?: string | string[] }> }>) {
  await connection();
  const { page: rawPage } = await searchParams;
  const page = parseOrderPage(rawPage);
  if (page === null) {
    notFound();
  }

  const my = await getMyOrders(page);

  if (my.status === 'unauthenticated') {
    return (
      <div className="page-panel">
        <h1>Historia zamówień</h1>
        <p>Zaloguj się, aby zobaczyć swoje zamówienia.</p>
        <p>
          <SignInButton returnTo="/order-history" />
        </p>
      </div>
    );
  }

  const { orders } = my;

  return (
    <div className="page-panel">
      <h1>Historia zamówień</h1>
      {orders.totalOrders === 0 ? (
        <div className="catalog-empty">
          <p>Nie masz jeszcze żadnych zamówień.</p>
          <Link href="/product-list">Przejdź do katalogu</Link>
        </div>
      ) : orders.orders.length === 0 ? (
        <div className="catalog-empty">
          <p>Brak zamówień na tej stronie.</p>
          <Link href="/order-history">Wróć do pierwszej strony</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.orders.map((order) => (
            <li key={order.id}>
              <Link href={`/order-history/${order.id}`}>{order.number}</Link>
              <span>{formatDate(order.createdAt)}</span>
              <span>Liczba sztuk: {order.itemCount}</span>
              <strong>{formatPrice(order.total)}</strong>
            </li>
          ))}
        </ul>
      )}
      {orders.totalPages > 1 && (
        <nav className="pagination" aria-label="Strony historii zamówień">
          {orders.page > 1 && (
            <Link href={`/order-history?page=${orders.page - 1}`}>Poprzednia strona</Link>
          )}
          <span>
            Strona {orders.page} z {orders.totalPages}
          </span>
          {orders.page < orders.totalPages && (
            <Link href={`/order-history?page=${orders.page + 1}`}>Następna strona</Link>
          )}
        </nav>
      )}
    </div>
  );
}
