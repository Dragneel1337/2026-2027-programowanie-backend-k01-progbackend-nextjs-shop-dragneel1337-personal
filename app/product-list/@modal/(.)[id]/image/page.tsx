import Link from 'next/link';
import { connection } from 'next/server';
import Modal from '../../../../components/Modal';
import ProductImageView from '../../../../components/ProductImageView';
import { getProductByRawId } from '../../../../lib/product-queries';

export default async function ProductImageModal({
  params,
}: Readonly<{
  params: Promise<{ id: string }>;
}>) {
  await connection();
  const { id } = await params;
  const product = await getProductByRawId(id);
  if (product === null) {
    return null;
  }

  return (
    <Modal title={product.name}>
      <ProductImageView product={product} />
      <p className="image-modal-footer">
        <Link href={`/product-list/${product.id}`}>Przejdź do strony produktu</Link>
      </p>
    </Modal>
  );
}
