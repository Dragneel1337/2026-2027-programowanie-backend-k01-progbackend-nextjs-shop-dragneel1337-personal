import { productRepository } from '../lib/products';
import Image from 'next/image';

export default async function ProductListPage() {
  const products = await productRepository.getProducts({ sort: 'name' });

    await new Promise((resolve) => setTimeout(resolve, 1000)); // Opóźnienie 1s

  return (
    <div>
      {products.length === 0 ? (
        <p className="catalog-empty">Brak produktów w katalogu.</p>
      ) : (
        <ul className="product-list">
          {products.map((p) => (
            <li key={p.id} className="product-item">
              <Image src={p.image} alt={p.name} width={80} height={80} />
              <div className="product-body">
                <h2>{p.name}</h2>
                <p className="product-meta">Kategoria: {p.type}</p>
                <p className="product-meta">Cena: {(p.price / 100).toFixed(2)} PLN</p>
                <p className={`product-meta product-stock${p.amount > 0 ? '' : ' product-stock--out'}`}>
                  Stan: {p.amount > 0 ? `${p.amount} szt.` : 'Niedostępny'}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
