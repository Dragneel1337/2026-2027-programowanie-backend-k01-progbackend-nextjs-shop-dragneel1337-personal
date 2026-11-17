import Image from 'next/image';
import { formatPrice, TYPE_LABELS } from '../lib/format';
import type { Product } from '../lib/products';

export default function ProductImageView({ product }: Readonly<{ product: Product }>) {
  return (
    <figure className="product-image-view">
      <Image
        src={product.image}
        alt={`${product.name} - ${TYPE_LABELS[product.type]}`}
        width={480}
        height={480}
        sizes="(max-width: 640px) 80vw, 480px"
      />
      <figcaption>
        {TYPE_LABELS[product.type]} · {formatPrice(product.price)}
      </figcaption>
    </figure>
  );
}
