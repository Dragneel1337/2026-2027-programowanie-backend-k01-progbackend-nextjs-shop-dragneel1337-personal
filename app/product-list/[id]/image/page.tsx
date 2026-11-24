import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import ProductImageView from '../../../components/ProductImageView';
import { getProductByRawId } from '../../../lib/product-queries';

type ProductImagePageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Readonly<ProductImagePageProps>): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const product = await getProductByRawId(id);
  if (product === null) {
    return { title: 'Nie znaleziono produktu - Sklep komputerowy' };
  }
  return { title: `Obraz: ${product.name} - Sklep komputerowy` };
}

export default async function ProductImagePage({ params }: Readonly<ProductImagePageProps>) {
  await connection();
  const { id } = await params;
  const product = await getProductByRawId(id);
  if (product === null) {
    notFound();
  }

  return (
    <article className="product-image-page">
      <p>
        <Link href={`/product-list/${product.id}`} className="back-link">
          &larr; Wróć do produktu
        </Link>
      </p>
      <h1>{product.name}</h1>
      <ProductImageView product={product} />
    </article>
  );
}
