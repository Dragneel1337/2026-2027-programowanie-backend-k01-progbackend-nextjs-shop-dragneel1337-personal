import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { Suspense } from "react";
import AuthNav from "./components/AuthNav";
import NavLink from "./components/NavLink";

const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-fraunces",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-source-sans",
});

export const metadata: Metadata = {
  title: "Sklep komputerowy",
  description: "Lab09",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" className={`${fraunces.variable} ${sourceSans.variable}`}>
      <body>
        <div id="page">
          <header id="main-header">
            <div id="logo">
              <Link href="/">Sklep Komputerowy</Link>
            </div>
            <nav aria-label="Główna nawigacja">
              <ul>
                <li>
                  <NavLink href="/">Główna</NavLink>
                </li>
                <li>
                  <NavLink href="/product-list">Katalog</NavLink>
                </li>
                <li>
                  <NavLink href="/basket">Koszyk</NavLink>
                </li>
                <li>
                  <NavLink href="/order-history">Historia</NavLink>
                </li>
                <li>
                  <NavLink href="/about">O nas</NavLink>
                </li>
              </ul>
            </nav>
            <Suspense fallback={<div id="auth-nav" aria-hidden="true" />}>
              <AuthNav />
            </Suspense>
          </header>
          <main>{children}</main>
          <footer id="site-footer">
            <p>Sklep komputerowy · Lab09 · Politechnika Krakowska</p>
          </footer>
        </div>
      </body>
    </html>
  );
}
