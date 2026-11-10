import { productRepository } from '../lib/products';
import Image from 'next/image';

export default async function ProductListPage() {
  const products = await productRepository.getProducts({ sort: 'name' });

    await new Promise((resolve) => setTimeout(resolve, 1000)); // Opóźnienie 1s

  return (
    <div>
      {products.length === 0 ? (
        <p>Brak produktów w katalogu.</p>
      ) : (
        <ul>
          {products.map((p) => (
            <li key={p.id} style={{ marginBottom: '20px', borderBottom: '1px solid #bcbcb7', paddingBottom: '10px' }}>
              <Image src={p.image} alt={p.name} width={80} height={80} />
              <h2>{p.name}</h2>
              <p>Kategoria: {p.type}</p>
              <p>Cena: {(p.price / 100).toFixed(2)} PLN</p>
              <p>Stan: {p.amount > 0 ? `${p.amount} szt.` : 'Niedostępny'}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}