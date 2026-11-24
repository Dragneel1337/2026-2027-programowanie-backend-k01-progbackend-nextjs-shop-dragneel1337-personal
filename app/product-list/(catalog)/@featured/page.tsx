import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { formatPrice } from '../../../lib/format';
import { getFeaturedProducts } from '../../../lib/featured';

export default async function FeaturedProducts() {
  await connection();
  const products = await getFeaturedProducts();

  return (
    <section className="featured">
      <h2>Polecane produkty</h2>
      {products.length === 0 ? (
        <p className="featured-empty">Brak polecanych produktów.</p>
      ) : (
        <ul className="featured-list">
          {products.map((p) => (
            <li key={p.id}>
              <Link href={`/product-list/${p.id}`} className="featured-item">
                <Image src={p.image} alt="" width={56} height={56} />
                <span className="featured-name">{p.name}</span>
                <span className="featured-price">{formatPrice(p.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
