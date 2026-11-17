export default function CatalogLayout({
  children,
  featured,
}: Readonly<{
  children: React.ReactNode;
  featured: React.ReactNode;
}>) {
  return (
    <div className="catalog-layout">
      <div className="catalog-main">{children}</div>
      <aside className="catalog-aside" aria-label="Polecane produkty">
        {featured}
      </aside>
    </div>
  );
}
