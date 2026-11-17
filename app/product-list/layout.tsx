export default function ProductListLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode;
}>) {
  return (
    <section id="product-catalog-section">
      <div className="catalog-header-banner">
        <p className="catalog-header-title">Sekcja: katalog produktów</p>
      </div>
      {children}
      {modal}
    </section>
  );
}
