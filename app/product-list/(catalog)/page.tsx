import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import AddToCartButton from '../../components/AddToCartButton';
import {
  parseCatalogSearchParams,
  toRepositoryCriteria,
  type RawSearchParams,
} from '../../lib/catalog-params';
import { formatPrice, formatStock, TYPE_LABELS } from '../../lib/format';
import { productRepository } from '../../lib/products';
import CatalogFilters from './CatalogFilters';

type ProductListPageProps = {
  searchParams: Promise<RawSearchParams>;
};

export default async function ProductListPage({ searchParams }: Readonly<ProductListPageProps>) {
  await connection();
  const { state, warnings } = parseCatalogSearchParams(await searchParams);
  const products = await productRepository.getProducts(toRepositoryCriteria(state));

  return (
    <div>
      <h1>Katalog produktów</h1>
      <CatalogFilters state={state} />

      {warnings.length > 0 && (
        <output className="catalog-warnings">
          {warnings.map((warning) => (
            <span key={warning}>{warning}</span>
          ))}
        </output>
      )}

      <output className="catalog-count">Liczba produktów: {products.length}</output>

      {products.length === 0 ? (
        <div className="catalog-empty">
          <p>Brak produktów spełniających wybrane kryteria.</p>
          <Link href="/product-list">Wyczyść filtry</Link>
        </div>
      ) : (
        <ul className="product-list">
          {products.map((p) => (
            <li key={p.id} className="product-item">
              <Link
                href={`/product-list/${p.id}/image`}
                className="image-link"
                aria-label={`Powiększ obraz: ${p.name}`}
              >
                <Image src={p.image} alt="" width={80} height={80} />
              </Link>
              <div className="product-body">
                <h2>
                  <Link href={`/product-list/${p.id}`}>{p.name}</Link>
                </h2>
                <p className="product-meta">Kategoria: {TYPE_LABELS[p.type]}</p>
                <p className="product-meta">Cena: {formatPrice(p.price)}</p>
                <p className={`product-meta product-stock${p.amount > 0 ? '' : ' product-stock--out'}`}>
                  Stan: {formatStock(p.amount)}
                </p>
                {p.amount > 0 && <AddToCartButton productId={p.id} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
