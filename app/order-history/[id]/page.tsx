import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import SignInButton from '../../components/SignInButton';
import { formatDate, formatPrice } from '../../lib/format';
import { getMyOrder } from '../../lib/order-queries';
import { parseOrderId } from '../../lib/order-validation';

export default async function OrderDetailsPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  await connection();
  const { id: rawId } = await params;
  const orderId = parseOrderId(rawId);
  if (orderId === null) {
    notFound();
  }

  const my = await getMyOrder(orderId);

  if (my.status === 'unauthenticated') {
    return (
      <div className="page-panel">
        <h1>Zamówienie</h1>
        <p>Zaloguj się, aby zobaczyć swoje zamówienia.</p>
        <p>
          <SignInButton returnTo="/order-history" />
        </p>
      </div>
    );
  }
  if (my.status === 'not-found') {
    notFound();
  }

  const { order } = my;

  return (
    <div className="page-panel">
      <h1>Zamówienie {order.number}</h1>
      <p>Data złożenia: {formatDate(order.createdAt)}</p>
      <table className="order-lines">
        <thead>
          <tr>
            <th scope="col">Kod</th>
            <th scope="col">Nazwa</th>
            <th scope="col" className="numeric">
              Cena jedn.
            </th>
            <th scope="col" className="numeric">
              Ilość
            </th>
            <th scope="col" className="numeric">
              Wartość
            </th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.code}>
              <td>{item.code}</td>
              <td>{item.name}</td>
              <td className="numeric">{formatPrice(item.unitPrice)}</td>
              <td className="numeric">{item.quantity}</td>
              <td className="numeric">{formatPrice(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cart-total">
        Suma: <strong>{formatPrice(order.total)}</strong>
      </p>
      <p>Liczba sztuk: {order.itemCount}</p>
      <p>
        <Link href="/order-history">Wróć do historii zamówień</Link>
      </p>
    </div>
  );
}
