import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import AddToCartButton from '../../components/AddToCartButton';
import { formatDate, formatPrice, formatStock, TYPE_LABELS } from '../../lib/format';
import { getProductByRawId } from '../../lib/product-queries';

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

async function readProduct(params: ProductPageProps['params']) {
  await connection();
  const { id } = await params;
  return getProductByRawId(id);
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const product = await readProduct(params);
  if (product === null) {
    return { title: 'Nie znaleziono produktu - Sklep komputerowy' };
  }
  return {
    title: `${product.name} - Sklep komputerowy`,
    description: product.description,
  };
}

export default async function ProductPage({ params }: Readonly<ProductPageProps>) {
  const product = await readProduct(params);
  if (product === null) {
    notFound();
  }

  const available = product.amount > 0;

  return (
    <article className="product-detail">
      <p>
        <Link href="/product-list" className="back-link">
          &larr; Wróć do katalogu
        </Link>
      </p>
      <div className="product-detail-layout">
        <Link
          href={`/product-list/${product.id}/image`}
          className="image-link"
          aria-label={`Powiększ obraz: ${product.name}`}
        >
          <Image
            src={product.image}
            alt=""
            width={240}
            height={240}
            className="product-detail-image"
            priority
          />
        </Link>
        <div>
          <h1>{product.name}</h1>
          <p className="product-detail-description">{product.description}</p>
          <dl className="product-detail-facts">
            <div>
              <dt>Kod produktu</dt>
              <dd>{product.code}</dd>
            </div>
            <div>
              <dt>Kategoria</dt>
              <dd>{TYPE_LABELS[product.type]}</dd>
            </div>
            <div>
              <dt>Cena</dt>
              <dd>{formatPrice(product.price)}</dd>
            </div>
            <div>
              <dt>Dostępność</dt>
              <dd className={available ? 'product-stock' : 'product-stock product-stock--out'}>
                {formatStock(product.amount)}
              </dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd>
                <time dateTime={product.date}>{formatDate(product.date)}</time>
              </dd>
            </div>
          </dl>
          {available && <AddToCartButton productId={product.id} />}
        </div>
      </div>
    </article>
  );
}
