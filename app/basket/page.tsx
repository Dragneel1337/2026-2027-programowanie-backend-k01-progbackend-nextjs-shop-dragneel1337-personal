import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { connection } from 'next/server';
import CartLineRow from '../components/CartLineRow';
import CheckoutForm from '../components/CheckoutForm';
import SignInButton from '../components/SignInButton';
import { getMyCart } from '../lib/cart-queries';
import { formatPrice } from '../lib/format';

export default async function BasketPage() {
  await connection();
  const my = await getMyCart();

  if (my.status === 'unauthenticated') {
    return (
      <div className="page-panel">
        <h1>Koszyk</h1>
        <p>Zaloguj się, aby zobaczyć i edytować swój koszyk.</p>
        <p>
          <SignInButton returnTo="/basket" />
        </p>
      </div>
    );
  }

  const { cart } = my;
  let checkoutBlock: string | null = null;
  if (cart.items.length === 0) {
    checkoutBlock = 'Dodaj produkty do koszyka, aby złożyć zamówienie.';
  } else if (cart.items.some((line) => line.overStock)) {
    checkoutBlock = 'Popraw pozycje przekraczające dostępny stan magazynowy.';
  }

  return (
    <div className="page-panel basket">
      <h1>Koszyk</h1>
      {cart.items.length === 0 ? (
        <div className="catalog-empty">
          <p>Twój koszyk jest pusty.</p>
          <Link href="/product-list">Przejdź do katalogu</Link>
        </div>
      ) : (
        <ul className="cart-lines">
          {cart.items.map((line) => (
            <CartLineRow key={line.itemId} line={line} />
          ))}
        </ul>
      )}
      <div className="cart-summary">
        <p className="cart-total">
          Suma: <strong>{formatPrice(cart.total)}</strong>
        </p>
        <p>Liczba sztuk: {cart.totalQuantity}</p>
        <CheckoutForm
          requestKey={randomUUID()}
          disabled={checkoutBlock !== null}
          disabledReason={checkoutBlock ?? undefined}
        />
      </div>
    </div>
  );
}
