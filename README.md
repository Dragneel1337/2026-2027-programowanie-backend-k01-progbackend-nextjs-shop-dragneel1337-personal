# Sklep komputerowy — Lab06

Podstawa aplikacji sklepu komputerowego (Programowanie BackEnd, Politechnika Krakowska).  
Stack: **Next.js App Router**, TypeScript, ESLint. Dane produktów z walidowanego JSON przez repozytorium serwerowe.

## Wersje środowiska

| Składnik | Wersja |
|---|---|
| Node.js | v22.17.1 (lokalnie; lab zaleca 24 LTS) |
| npm | 11.21.2 |
| next | 16.3.8 |
| react / react-dom | 19.2.8 |
| eslint-config-next | 16.3.8 |
| TypeScript | ^5 |

Konfiguracja: App Router, ESLint, alias `@/*`, bez Tailwind, bez React Compiler, bez Cache Components. Turbopack w domyślnej konfiguracji Next.js. Lockfile (`package-lock.json`) jest w repozytorium.

## Uruchomienie

```bash
npm ci
npm run lint
npm run build
npm run start
```

Development:

```bash
npm run dev
```

Aplikacja: [http://localhost:3000](http://localhost:3000).

Ponowne wygenerowanie danych (deterministyczne ziarno `12345`):

```bash
node app/scripts/generate.js
```

## Wynik sprawdzeń

Sprawdzenia wykonane lokalnie (2026-11-10):

| Polecenie | Wynik |
|---|---|
| `npm run lint` | OK (exit 0, bez ostrzeżeń) |
| `npm run test` | **brak skryptu** (`Missing script: "test"`) |
| `npm run build` | OK (Next.js 16.3.8 / Turbopack; trasy `/`, `/about`, `/basket`, `/order-history`, `/product-list`, `/_not-found` jako static) |

Po `npm run start` należy ręcznie sprawdzić: katalog, stronę informacyjną, placeholder koszyka oraz nieznany URL (własny `not-found`).

## Trasy

| URL | Zachowanie |
|---|---|
| `/` | Strona główna projektu |
| `/product-list` | Katalog produktów (SSR + loading/error) |
| `/basket` | Placeholder: koszyk niezaimplementowany |
| `/order-history` | Placeholder: historia niezaimplementowana |
| `/about` | Informacja o sklepie |

## Pytania architektoniczne

### Routing i layout (§3)

**Czym różnią się `page.tsx` i `layout.tsx`?**  
`layout.tsx` to wspólna powłoka segmentu (nagłówek, nawigacja, metadane), która **nie** jest odtwarzana przy nawigacji między stronami potomnymi. `page.tsx` to unikalna treść danej trasy.

**Czy do publicznej strony potrzeba osobnego layoutu?**  
Nie. Wystarczy root layout (`app/layout.tsx`) obejmujący wszystkie trasy. Zagnieżdżony layout katalogu (`app/product-list/layout.tsx`) dodano tylko dla wspólnego nagłówka sekcji przydatnego przy późniejszych szczegółach produktu (Lab 07).

**Co w nawigacji przez `Link` pozostaje wspólne?**  
Przy client-side nawigacji `Link` zachowuje stan layoutu (np. root header/nav), pobiera tylko RSC payload nowej strony i aktualizuje segmenty, które się zmieniły — bez pełnego przeładowania dokumentu.

### Serwer–klient (§5)

**Gdzie wykonuje się funkcja repozytorium?**  
Wyłącznie na serwerze: `app/lib/products.ts` ma `import 'server-only'`, czyta plik przez `fs` i jest wywoływane z Server Component (`app/product-list/page.tsx`).

**Jakie dane trafiają do przeglądarki?**  
Do HTML/RSC payload trafia już **wynik** zapytania (pola potrzebne do widoku: nazwa, typ, cena, stan, obraz), a nie surowy plik JSON ani kod repozytorium.

**Dlaczego import całego JSON do komponentu klienta zmienia architekturę?**  
Cały zbiór danych oraz logika odczytu trafiłyby do bundla przeglądarki (większy transfer, brak sekretów/ścieżek serwerowych, odczyt poza kontrolą serwera). Granica serwer–klient zostałaby naruszona.

**Czy `use client` wyklucza początkowe renderowanie HTML na serwerze?**  
Nie. Client Components są nadal SSR-owane do HTML przy pierwszym żądaniu; `use client` oznacza, że hydracja i dalsza interaktywność dzieją się w przeglądarce. Nie należy jednak oznaczać całego katalogu `use client` tylko dla jednego przycisku.

### Brak danych i awaria (§6)

**Dlaczego brak funkcjonalności nie jest awarią?**  
Placeholder koszyka/historii to zaplanowany, poprawny stan UI (HTTP 200 + komunikat). Awaria to nieoczekiwany wyjątek w trakcie renderowania/odczytu danych.

**Czy granica `error.tsx` przechwytuje błąd layoutu w tym samym segmencie?**  
Nie. `error.tsx` w segmencie owija **dzieci** layoutu (page i niższe), ale nie przechwytuje błędu własnego `layout.tsx` tego segmentu — do tego potrzebna jest granica wyżej (np. w rodzicu) lub `global-error`.

**Dlaczego widok „nie znaleziono” nie zawsze oznacza HTTP 404 w odpowiedzi strumieniowej?**  
Przy strumieniowaniu RSC status HTTP może zostać ustalony wcześniej; UI `not-found` może pojawić się w strumieniu bez klasycznego, pełnego odpowiedziowego 404 jak przy klasycznym document request. W tej aplikacji jest główny `app/not-found.tsx` dla nieznanych URL.

## Źródła

- [Next.js — Project Structure](https://nextjs.org/docs/app/getting-started/project-structure)
- [Layouts and Pages](https://nextjs.org/docs/app/getting-started/layouts-and-pages)
- [Linking and Navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating)
- [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Fetching Data](https://nextjs.org/docs/app/getting-started/fetching-data)
- [Error Handling](https://nextjs.org/docs/app/getting-started/error-handling) / [`error.js`](https://nextjs.org/docs/app/api-reference/file-conventions/error) / [`not-found.js`](https://nextjs.org/docs/app/api-reference/file-conventions/not-found)
- [`next/image`](https://nextjs.org/docs/app/api-reference/components/image)
- [Node.js `Buffer.compare`](https://nodejs.org/docs/latest-v24.x/api/buffer.html#static-method-buffercomparebuf1-buf2)
- [create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app)

**Obrazy:** współdzielone placeholdery w `public/images/{cpu,gpu,ram,disk}.webp` oraz `public/logo.svg` — grafiki zastępcze na potrzeby laboratorium (użycie edukacyjne w projekcie kursowym).

## Ograniczenia implementacji

- Koszyk i historia zamówień to wyłącznie placeholdery (bez stanu, localStorage, API).
- Brak szczegółów produktu, interaktywnych filtrów i paginacji (Lab 07); UI katalogu hardcoduje `sort: 'name'`.
- Dane tylko do odczytu z `app/data/products.json`; zmiana obiektu w pamięci nie jest trwała.
- Brak auth, Route Handlers API i bazy danych.
- Sztuczne opóźnienie 1 s w katalogu (rozszerzenie „Ładowanie” + `loading.tsx`).
- Brak skryptu `npm run test` oraz pliku `.nvmrc` / `.node-version`.
- Lokalnie użyto Node.js 22 zamiast zalecanego 24 LTS.
- Ścieżki obrazów: `/images/*.webp` (nie `/images/products/...` z przykładu w PDF).
- Strona główna ma skrócony opis projektu (bez pełnego bloku o autorze); w layoutcie brak stopki.
- Gałąź robocza w tym workspace to `main` (PDF wskazuje `lab06` przy oddaniu PR).
