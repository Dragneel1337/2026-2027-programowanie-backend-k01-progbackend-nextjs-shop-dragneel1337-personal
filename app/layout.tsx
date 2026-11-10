import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Sklep komputerowy",
  description: "Lab06",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
<html lang="pl">
      <body>
        <div id="page">
          <header id="main-header">
            <div id="logo">
              <Link href="/">Sklep Komputerowy</Link>
            </div>
            <nav>
              <ul>
                <li>
                  <Link href="/">Główna</Link>
                </li>
                <li>
                  <Link href="/product-list">Katalog</Link>
                </li>
                <li>
                  <Link href="/basket">Koszyk</Link>
                </li>
                <li>
                  <Link href="/order-history">Historia</Link>
                </li>
                <li>
                  <Link href="/about">O nas</Link>
                </li>
              </ul>
            </nav>
          </header>
          <main>{children}</main>
          <footer id="site-footer">
            <p>Sklep komputerowy · Lab06 · Politechnika Krakowska</p>
          </footer>
        </div>
      </body>
    </html>
  );
}