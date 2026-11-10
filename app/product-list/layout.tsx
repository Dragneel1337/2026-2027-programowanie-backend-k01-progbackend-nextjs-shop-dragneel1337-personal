import React from 'react';

export default function ProductListLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <section id="product-catalog-section">
      <div className="catalog-header-banner">
        <h2>Katalog produktów</h2>
      </div>
      {children}
    </section>
  );
}