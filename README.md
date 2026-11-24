# Sklep komputerowy - Lab08

Aplikacja sklepu komputerowego (Programowanie BackEnd, Politechnika Krakowska). Next.js App Router + TypeScript + ESLint + Vitest.
Lab07 dodał szczegóły produktu (`/product-list/[id]`) oraz katalog z filtrami i sortowaniem zapisanymi w adresie URL.
Lab08 zastępuje plik JSON relacyjną bazą PostgreSQL 17 obsługiwaną przez Prisma ORM 7 (patrz sekcja "Lab08: PostgreSQL i Prisma"). Plik `app/data/products.json` (100 produktów z generatora `app/scripts/generate.js`) jest wyłącznie źródłem importu seeda i testów, nie źródłem odczytu działającego sklepu.

## Wersje

| Składnik | Wersja |
|---|---|
| Node.js | v22.17.1 (faktycznie użyty); `.nvmrc` = `24` (zalecany 24 LTS) |
| npm | 11.21.2 |
| next | 16.3.8 (Turbopack, konfiguracja domyślna) |
| react / react-dom | 19.2.8 |
| eslint / eslint-config-next | 9.39.5 / 16.3.8 |
| typescript | 5.9.3 |
| vitest | 4.1.12 |
| prisma / @prisma/client / @prisma/adapter-pg | 7.10.1 (identyczna, dokładna poprawka we wszystkich trzech) |
| pg / dotenv / tsx / @types/pg | 8.23.1 / 18.0.10 / 4.23.15 / 8.23.1 |
| PostgreSQL (obraz Docker) | `postgres:17` (linia 17; główna wersja obrazu nie może się zmienić przy istniejącym wolumenie) |

Bez Tailwind, bez React Compiler, bez Cache Components. Style w `app/globals.css` (paleta [Coolors](https://coolors.co/957186-d9b8c4-703d57-402a2c-241715)). Lockfile (`package-lock.json`) jest w repozytorium.

**Dlaczego Vitest 4, a nie 5:** `vitest@5.1.0` ma peer dependency `@types/node ^22 || >=24`, a projekt (zgodnie z zaleceniem labu: nie aktualizować zależności wyłącznie pod laboratorium) ma `@types/node ^20`. Vitest `4.1.12` jest z nim zgodny.

## Uruchomienie

```bash
npm ci
cp .env.example .env        # uzupelnij wartosci (patrz Lab08)
npm run db:up               # docker compose up -d --wait
npm run db:deploy           # zapisane migracje (prisma migrate deploy)
npm run db:generate         # klient Prisma do lib/generated/prisma
npm run db:seed             # dane demonstracyjne
npm run lint
npm run test
npm run test:integration    # wymaga dzialajacej bazy i TEST_DATABASE_URL
npm run build
npm run start      # produkcja: http://localhost:3000
```

Development: `npm run dev`. Ponowne wygenerowanie pliku z danymi (deterministyczne ziarno `12345`): `node app/scripts/generate.js` (następnie `npm run db:seed`).

## Lab08: PostgreSQL i Prisma

### Uruchomienie bazy i konfiguracja

1. Skopiuj `.env.example` do `.env` i uzupełnij wartości (plik `.env` jest ignorowany przez git; adres bazy nie ma prefiksu `NEXT_PUBLIC_`, więc nie trafia do przeglądarki).

| Zmienna | Znaczenie |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | baza, użytkownik i hasło tworzone przez obraz `postgres:17` przy pierwszym starcie wolumenu (zmiana hasła później nie zmienia użytkownika w istniejącym wolumenie) |
| `POSTGRES_PORT` | port na hoście (`127.0.0.1:${POSTGRES_PORT}` -> 5432 w kontenerze); przy zajętym 5432 wybierz inny (np. 5433) i użyj go w obu adresach |
| `DATABASE_URL` | adres bazy aplikacji, seeda, skryptów i CLI Prisma (`localhost` + opublikowany port; hasło z znakami specjalnymi trzeba kodować procentowo) |
| `TEST_DATABASE_URL` | adres odrębnej bazy testów integracyjnych; nazwa musi pasować do `[a-z0-9_]+_test` i różnić się od bazy aplikacji |

2. `npm run db:up` (`docker compose up -d --wait`): usługa `postgres` z `healthcheck` `pg_isready`, nazwany wolumen `postgres_data` na `/var/lib/postgresql/data`, port tylko na `127.0.0.1`. `docker compose stop postgres` / `start postgres` zachowuje dane; `docker compose down -v` kasuje wolumen i nie jest poleceniem do zwykłego restartu.
3. `npm run db:deploy` (zapisane migracje), `npm run db:generate` (klient), `npm run db:seed` (dane).

`migrate dev` (`npm run db:migrate`) służy do przygotowania lokalnej bazy podczas pracy nad schematem: porównuje schemat z historią, tworzy nową migrację (`--create-only` pozwala ją uzupełnić własnym SQL przed zastosowaniem), używa bazy cieniowej i może zaproponować reset. `migrate deploy` stosuje wyłącznie zapisane migracje, niczego nie generuje i nie resetuje; tak odtwarza się schemat na czystej bazie (CI, produkcja, testy). Klient Prisma jest generowany (`lib/generated/prisma`, poza repozytorium) poleceniem `npm run db:generate`; `prisma generate` wymaga zmiennej `DATABASE_URL`, bo `prisma.config.ts` używa `env('DATABASE_URL')`, ale nie łączy się z bazą.

### Mapowanie modelu

| Model / pole | Typ w bazie | Uwagi |
|---|---|---|
| `Category.code` | `text`, UNIQUE | `cpu`, `gpu`, `ram`, `disk`; `CHECK` dopuszcza tylko te cztery kody |
| `Category.name` | `text`, UNIQUE | Procesory, Karty graficzne, Pamięć RAM, Dyski |
| `Product.id` | `integer`, PK bez `autoincrement` | ID z JSON (URL-e bez zmian); `CHECK id > 0` |
| `Product.code` | `text`, UNIQUE | `CHECK code ~ '^[A-Z0-9]{10}$'` |
| `Product.name`, `description`, `image` | `text` | nazwa niepusta (`CHECK btrim(name) <> ''`); obrazy to lokalne ścieżki `/images/...` |
| `Product.price`, `amount` | `integer` | grosze i sztuki; `CHECK >= 0` (`product_price_nonnegative`, `product_amount_nonnegative`) |
| `Product.date` | `timestamptz(3)` | źródłowa data UTC z milisekundami; w widoku `toISOString()` |
| `Product.nameSortKey` | `text COLLATE "C"` | klucz z `app/lib/name-sort-key.ts` (`NFC` -> `toLowerCase()` -> `NFC`) |
| `Product.categoryId` | FK -> `Category.id`, `ON DELETE RESTRICT` | kategorii z produktami nie da się usunąć |
| `createdAt`, `updatedAt` | `timestamptz(3)` | informacyjne; nie zastępują `date` |

Model koszyka (rozszerzenie z kroku 10, migracja `20261124145843_cart`):

| Model / pole | Typ w bazie | Uwagi |
|---|---|---|
| `User.id` | `text`, PK | identyfikator tekstowy (zgodny z Better Auth) |
| `User.name`, `email` | `text` NOT NULL, `email` UNIQUE | brak pola hasła (konta i sesje dodamy w Lab09) |
| `User.emailVerified` | `boolean` NOT NULL, domyślnie `false` | |
| `User.image` | `text` NULL | opcjonalny |
| `User.createdAt`, `updatedAt` | `timestamptz(3)` | |
| `Cart.userId` | `text`, UNIQUE, FK -> `User.id` `ON DELETE CASCADE` | jeden koszyk na użytkownika; usunięcie użytkownika usuwa koszyk |
| `CartItem.cartId` | FK -> `Cart.id` `ON DELETE CASCADE` | usunięcie koszyka usuwa pozycje |
| `CartItem.productId` | FK -> `Product.id` `ON DELETE RESTRICT` | produktu znajdującego się w koszyku nie da się usunąć |
| `CartItem.quantity` | `integer`, `CHECK (quantity BETWEEN 1 AND 99)` | `cartitem_quantity_range`, dopisany w SQL migracji |
| `(cartId, productId)` | UNIQUE | ta sama para nie może się powtórzyć; indeks pokrywa też zapytania po `cartId` |
| `CartItem.productId` | indeks | wspiera sprawdzanie klucza obcego (blokada usunięcia produktu) i zapytania po produkcie |

`Restrict` dla produktu w koszyku to świadoma decyzja: koszyk to stan roboczy, a nie historia (kopia danych z chwili zakupu będzie potrzebna dopiero w zamówieniach). Strony koszyka i historii pozostają placeholderami (rozszerzenie nie wymaga publicznych operacji użytkownika ani logowania).

`CHECK` i `COLLATE "C"` nie są deklarowane w schemacie Prisma, dlatego są w SQL migracji `prisma/migrations/20261124144605_catalog/migration.sql` (dopisane przed zastosowaniem; `ALTER COLUMN "nameSortKey" TYPE TEXT COLLATE "C"` stoi tuż po `CREATE TABLE`, więc indeksy powstają już z właściwym porównywaniem). Zastosowanych migracji się nie edytuje.

Indeksy (wyłącznie z zapytań katalogu): `(categoryId, nameSortKey, id)` i `(categoryId, date DESC, id)` obsługują filtr kategorii z oboma sortowaniami, `(nameSortKey, id)` i `(date DESC, id)` - listę bez kategorii. Nie ma drugiego indeksu na `code` (`@unique` już go tworzy). Filtr dostępności (`amount`) nie ma indeksu: ma niską selektywność, a przy 100 rekordach planer i tak czyta tabelę sekwencyjnie; koszt każdego dodatkowego indeksu to wolniejszy zapis i miejsce.

### Seed

`prisma/seed.ts` (`npm run db:seed` = `prisma db seed`, migracja go nie uruchamia): waliduje cały plik `app/data/products.json` (te same walidatory co w aplikacji, w tym duplikaty ID i kodów) przed jakimkolwiek zapisem, potem w jednej transakcji wykonuje `upsert` 4 kategorii (po `code`) i 100 produktów (po `id`), wyliczając `nameSortKey` wspólną funkcją. W tej samej transakcji zapisuje fikcyjne konto `demo-user-0001` (`demo@sklep.local`, `emailVerified = true`, bez hasła) z jednym koszykiem i dwiema pozycjami (produkt 1 x 2, produkt 3 x 1). Seed aktualizuje wszystkie pola tych rekordów demonstracyjnych (także stan magazynowy, więc ponowny seed cofa zmianę `set-amount`), nie kasuje tabel i nie rusza innych rekordów. Przy błędzie kończy się kodem 1, transakcja się wycofuje, a klient jest zamykany w `finally`. Powtarzalność oznacza, że ten sam zestaw wejściowy zawsze daje ten sam stan bazy, bez względu na liczbę uruchomień.

Wynik porównania przed/po drugim seedzie (baza lokalna): przed seedem 0 kategorii i 0 produktów; po pierwszym i po drugim 4 kategorie, 100 produktów, suma stanów 4723, ten sam skrót `md5` kolumn `id, code, name, nameSortKey, price, amount, date, categoryId` (`10551bcb5f0c4d57e67f18c8851470f5`); produkt 1 (`alfa`, 95 szt., `2026-11-28T15:14:28.305Z`), 7 i 25 (stan 0) bez zmian.

### Repozytorium, kolejność i polityka renderowania

- Kontrakt `ProductRepository` (`getProducts`, `getProductById`) jest taki sam jak w Lab07 i zostaje w `app/lib/product-types.ts`. Implementacja Prisma: `app/lib/prisma-product-repository.ts` (bez `server-only`, testowalna na własnym kliencie); `app/lib/products.ts` (`server-only`) podpina ją pod współdzielonego klienta z `app/lib/db.ts` (jedna instancja przez `globalThis`, brak `$disconnect()` per odczyt). Adapter pamięciowy (`app/lib/in-memory-product-repository.ts`) został tylko jako wzorzec do testów zgodności kolejności, nie jako awaryjny odczyt z JSON.
- Kryteria `where`/`orderBy` budowane z zwalidowanych parametrów URL: `type` -> `category.code`, `available` -> `amount > 0`, `unavailable` -> `amount = 0`; `sort=name` -> `[{ nameSortKey: 'asc' }, { id: 'asc' }]`, `sort=newest` -> `[{ date: 'desc' }, { id: 'asc' }]`. Nic nie jest filtrowane w pamięci.
- ID spoza 1..2147483647 jest odrzucane przed zapytaniem (`null`), nieznane ID daje `null`, awaria bazy odrzuca Promise (bez łapania i zamiany na `null`/`[]`).
- **Polityka renderowania:** katalog, szczegóły, `generateMetadata`, strony obrazu, modal i panel `@featured` wywołują `await connection()` z `next/server` przed odczytem bazy, więc są renderowane przy każdym żądaniu (w buildzie oznaczone `ƒ`, nie są prerenderowane i `build` nie wymaga połączenia z bazą). `connection()` jest w stronach, nie w repozytorium (używają go też skrypty i testy poza żądaniem). Nie dodano buforowania poza `React.cache` w obrębie jednego żądania; ograniczeń prerenderowania z rozszerzenia Lab07 nie było.
- **Kolejność sortowania:** `COLLATE "C"` na `nameSortKey` w bazie UTF-8 porównuje bajty UTF-8, czyli to samo co `Buffer.compare` z Lab06. Zbiór testowy z polskimi znakami: `alfa`(1), `ALFA`(2), `Alfa`(5) mają ten sam klucz, więc poprawny wynik algorytmu to `1, 2, 5, 3, 4, 7, 8, 6` (alfa x3, Beta, Zeta, `Ą` i `A`+U+0328 po normalizacji NFC to ten sam klucz, Łącznik); od najnowszych `5, 6, 3, 1, 2, 7, 8, 4` (remisy po `id`, daty różniące się o 1 ms rozróżnione). Wynik porównania adapterów: test integracyjny porównuje adapter Prisma z pamięciowym dla wszystkich 30 kombinacji `type` x `stock` x `sort` na tym zbiorze - wyniki identyczne (rozbieżność z PDF Lab06 dotycząca `1..6` opisana niżej pozostaje aktualna).
- **Zmiana stanu (lokalna demonstracja):** `npm run db:set-amount -- <id> <stan>` (`scripts/set-amount.ts`) waliduje ID i stan (całkowity 0..2147483647), wykonuje `updateMany` i wymaga `count === 1`; nie ma publicznego API ani formularza (autoryzacja dopiero w Lab09).

### Testy

| Polecenie | Zakres |
|---|---|
| `npm run test` | 30 testów jednostkowych (parametry URL, ID, adapter pamięciowy, strona szczegółów z mockiem) |
| `npm run test:integration` | 41 testów na bazie `computer_shop_test` (6 plików); `globalSetup` sprawdza nazwę bazy (`*_test`, różna od bazy aplikacji), odtwarza ją od zera i stosuje `migrate deploy` |

Testy integracyjne: migracje na pustej bazie (osobna świeża baza, sprawdzenie ograniczeń, UNIQUE, FK, `COLLATE "C"`, brak oczekujących migracji), dwukrotny seed (4 kategorie, 100 produktów, identyczny stan, brak duplikatów, zachowane ID/kody/ceny/stany/daty z ms), repozytorium (filtry łączone, pusty wynik, stan zero, brak ID, ID spoza zakresu, data z milisekundami, zgodność z adapterem pamięciowym), ograniczenia przez surowy SQL z pominięciem walidatora i ORM (ujemna cena i stan, `id <= 0`, zły format kodu, pusta nazwa, duplikat kodu i ID, nieistniejąca kategoria, nieznany kod kategorii, blokada usunięcia kategorii z produktami), trwałość zmiany stanu (odczyt innym klientem) i odrzucenie wartości ujemnej, niedostępna baza (odrzucony Promise). Koszyk (`cart.test.ts`): domyślne wartości użytkownika, unikalny e-mail i wymagana nazwa, jeden koszyk na użytkownika, koszyk nieistniejącego użytkownika, powtórzona para koszyk-produkt, ilość 0/-1/100 odrzucona (także przy `UPDATE`) a 1 i 99 przyjęte, nieistniejący produkt, kaskadowe usunięcie pozycji wraz z koszykiem i koszyka wraz z użytkownikiem, blokada usunięcia produktu z koszyka, odczyt koszyka z produktami przez Prisma; seed: fikcyjne konto i koszyk bez duplikatów po dwóch uruchomieniach.

### Sprawdzenie trwałości i awarii (wersja produkcyjna, `next start`)

| Krok | Wynik |
|---|---|
| Stan wyjściowy | `/product-list/1` -> "95 szt."; dostępnych 98, niedostępnych 2 |
| `db:set-amount -- 1 0` | zapis OK; szczegóły: "Niedostępny"; dostępnych 97, niedostępnych 3 (bez przebudowy i restartu aplikacji) |
| `db:set-amount -- 1 -5` | odrzucone przez skrypt, stan bez zmian; wartość ujemna jest odrzucana także przez bazę (`CHECK`), co sprawdza test integracyjny |
| `db:set-amount -- 1 77` | "77 szt." na szczegółach i na liście |
| Restart aplikacji i kontenera (`docker compose restart postgres`) bez ponownego seeda | "77 szt." na szczegółach i w katalogu - zapis jest trwały w bazie |
| `docker compose stop postgres` | `/product-list/1` -> HTTP 500 i widok `error.tsx` ("Wystąpił nieoczekiwany błąd!", "Spróbuj ponownie"); katalog -> HTTP 200 (strumień) i ten sam widok błędu, nie pusta lista ani "brak produktów" |
| `docker compose start postgres` | aplikacja wraca do normalnej pracy bez restartu |

Po sprawdzeniu przywrócono stan demonstracyjny (`db:seed`, `db:set-amount -- 1 95`).

### Odpowiedzi na pytania "Do wyjaśnienia" (Lab08)

**Kontener, wolumen i baza.** Kontener to uruchomiony proces serwera PostgreSQL z własnym, tymczasowym systemem plików; wolumen to trwała pamięć zarządzana przez Dockera, zamontowana w `/var/lib/postgresql/data` (usunięcie kontenera jej nie usuwa); baza (`computer_shop`) to logiczny zbiór tabel wewnątrz serwera, zapisany w wolumenie. Na hoście `localhost:5432/5433` oznacza opublikowany port, a wewnątrz innego kontenera `localhost` to ten kontener, więc usługa jest tam osiągalna pod nazwą `postgres`. Test gotowości (`pg_isready`) potwierdza, że serwer przyjmuje połączenia, ale nie sprawdza, czy istnieje użytkownik/hasło z `.env`, czy zastosowano migracje ani czy dane są kompletne.

**Konfiguracja CLI, generator i adapter.** `prisma.config.ts` mówi CLI (validate, migrate, seed), gdzie jest schemat, katalog migracji, polecenie seeda i adres bazy. Generator `prisma-client` tworzy typowanego klienta w `lib/generated/prisma` na podstawie schematu. Adapter uruchomieniowy (`PrismaPg`) przekazuje zapytania klienta do sterownika `pg` w czasie działania aplikacji. Typy klienta opisują kształt danych, a nie ich poprawność: dane od użytkownika (URL, formularze) muszą zostać zwalidowane w czasie wykonania, a ostatnią linią obrony są ograniczenia SQL. Brak modułu bazy w przeglądarce potwierdza `import 'server-only'` w `app/lib/db.ts` i `products.ts` (import z komponentu klienta przerwałby build), brak prefiksu `NEXT_PUBLIC_` oraz fakt, że `use client` występuje tylko w `NavLink`, `Modal` i dwóch plikach `error.tsx`.

**Migracja, generowanie klienta, seed.** Migracja zmienia schemat bazy (zapisana w historii, stosowana raz); generowanie klienta tworzy kod TypeScript z schematu i nie dotyka bazy; seed wstawia/aktualizuje dane i jest uruchamiany jawnie. Transakcja importu gwarantuje wszystko albo nic, ale nie sprawdza poprawności wejścia: dlatego cały plik jest walidowany przed otwarciem transakcji (duplikaty, formaty, zakresy), a baza dodatkowo pilnuje ograniczeń.

**Co zostaje kontraktem repozytorium po zmianie adaptera.** Asynchroniczne sygnatury, model domenowy (`type`, cena w groszach, data ISO z ms), kolejność wyników (nazwa/data + `id`), `null` dla nieznanego ID, pusta lista dla braku wyników, odrzucony Promise przy awarii. **Ograniczenia działające także poza aplikacją:** `CHECK`, `UNIQUE`, klucz obcy i `ON DELETE RESTRICT` są w bazie, więc obowiązują też dla `psql`, skryptów i innych klientów (sprawdzone surowym SQL). **Dlaczego poprawny zapis nie gwarantuje, że buforowana strona go pokaże:** zapis zmienia bazę, ale strona zbudowana lub zapisana w pamięci podręcznej nie wie o zmianie, dopóki nie zostanie unieważniona albo wyrenderowana ponownie; dlatego podstawa używa `connection()` i nie buforuje.

### Źródła Lab08

[Prisma ORM 7](https://www.prisma.io/docs/orm/v7), [Config API](https://www.prisma.io/docs/orm/reference/prisma-config-reference), [Seeding](https://www.prisma.io/docs/orm/prisma-migrate/workflows/seeding), [Transactions](https://www.prisma.io/docs/orm/prisma-client/queries/transactions), [Custom SQL in migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/customizing-migrations), [obraz PostgreSQL](https://hub.docker.com/_/postgres), [Compose healthcheck / `--wait`](https://docs.docker.com/compose/how-tos/startup-order/), [`connection`](https://nextjs.org/docs/app/api-reference/functions/connection), [ograniczenia PostgreSQL](https://www.postgresql.org/docs/17/ddl-constraints.html).

## Trasy i kontrakt URL

| URL | Zachowanie |
|---|---|
| `/` | Strona główna |
| `/product-list` | Katalog z filtrami i sortowaniem (dynamiczny, `searchParams`) |
| `/product-list/[id]` | Szczegóły produktu (dynamiczny); błędne/nieznane id -> widok braku produktu |
| `/product-list/[id]/image` | Pełna strona z powiększonym obrazem (wejście bezpośrednie, odświeżenie); z poziomu katalogu i szczegółów ta sama trasa otwiera się jako modal |
| `/basket`, `/order-history` | Placeholdery ("nie zostało jeszcze zaimplementowane") |
| `/about` | Informacja o sklepie |
| inne | Główny `app/not-found.tsx` z linkiem powrotu |

Parametry katalogu (`/product-list?...`):

| Parametr | Wartości | Domyślnie |
|---|---|---|
| `type` | `all`, `cpu`, `gpu`, `ram`, `disk` | `all` |
| `stock` | `all`, `available` (`amount > 0`), `unavailable` (`amount = 0`) | `all` |
| `sort` | `name` (klucz nazwy rosnąco), `newest` (data malejąco) | `name` |

Zasady interpretacji adresu (`app/lib/catalog-params.ts`):

- brak parametru -> wartość domyślna, bez komunikatu,
- nieznana, pusta lub powtórzona wartość rozpoznanego parametru -> wartość domyślna **i** komunikat o pominięciu błędnego ustawienia; pozostałe poprawne kryteria zostają,
- nieznane nazwy parametrów są ignorowane,
- do repozytorium trafiają wyłącznie zwalidowane, typowane kryteria (`all` = brak filtra).

Przykładowe adresy:

- `/product-list?type=gpu&stock=available&sort=newest` - karty graficzne, dostępne, od najnowszych (20 wyników),
- `/product-list?type=ram&stock=unavailable` - poprawny pusty wynik (komunikat + "Wyczyść filtry"),
- `/product-list?type=gpu&type=cpu&sort=newest` - powtórzony klucz: wszystkie kategorie, sortowanie od najnowszych, komunikat o błędnym filtrze kategorii,
- `/product-list/1` (dostępny, 95 szt.), `/product-list/7` i `/product-list/25` (stan zero - normalne strony szczegółów),
- `/product-list/abc`, `/12abc`, `/0`, `/-1`, `/01`, `/2147483648`, `/9999` - widok braku produktu.

Identyfikator produktu: cyfry dziesiętne ASCII bez znaku i bez zer wiodących, `1..2147483647`, sprawdzany całym tekstem regexem `^[1-9][0-9]*$`, potem `Number.isSafeInteger` i zakres (`app/lib/product-id.ts`) - przed odczytem repozytorium.

### Rozstrzyganie remisów

Sortowanie `name`: klucz `name.normalize("NFC").toLowerCase().normalize("NFC")`, porównanie bajtów UTF-8 przez `Buffer.compare` (niezależne od collation systemu). Sortowanie `newest`: rzeczywisty czas (`new Date(date).getTime()`) malejąco. **W obu wariantach remisy rozstrzyga `id` rosnąco.** Wejściowa tablica nie jest mutowana (sortowana jest kopia).

Uwaga o PDF z Lab06: "próba zgodności" podaje oczekiwane `1, 2, 3, 4, 5, 6` dla par `(2,"ALFA"), (1,"alfa"), (3,"Beta"), (4,"Zeta"), (5,"Alfa"), (6,"Łącznik")`. Przy jawnie opisanym kluczu (bez rozróżniania wielkości liter) trzy nazwy `alfa` mają ten sam klucz i poprzedzają `Beta`, więc poprawny wynik algorytmu to `1, 2, 5, 3, 4, 6`. Testy zakładają wynik wynikający z algorytmu; rozbieżność warto potwierdzić z prowadzącym.

## Struktura (skrót)

```
app/
  layout.tsx, globals.css, not-found.tsx
  components/NavLink.tsx            # komponent klienta (usePathname)
  components/Modal.tsx              # komponent klienta: <dialog>, router.back()
  components/ProductImageView.tsx   # wspólny widok obrazu (strona i modal)
  lib/products.ts                   # server-only: repozytorium Prisma podpiete pod klienta aplikacji
  lib/db.ts, prisma-product-repository.ts, in-memory-product-repository.ts
  lib/product-types.ts, product-validation.ts, name-sort-key.ts   # typy, walidatory, klucz nazwy
prisma/                             # schema.prisma, migrations/ (z wlasnym SQL), seed.ts
scripts/set-amount.ts               # lokalna zmiana stanu produktu
tests/integration/                  # testy na bazie *_test
compose.yaml, .env.example, prisma.config.ts
  lib/product-queries.ts            # getProductByRawId: cache() w obrębie żądania
  lib/featured.ts                   # wybór trzech polecanych produktów
  lib/catalog-params.ts, product-id.ts, nav.ts, format.ts   # czyste moduły
  product-list/
    layout.tsx                      # props: children + modal
    error.tsx                       # wspólne dla katalogu i szczegółów
    (catalog)/layout.tsx            # props: children + featured (panel obok katalogu)
    (catalog)/page.tsx, loading.tsx, CatalogFilters.tsx
    (catalog)/@featured/page.tsx, default.tsx, loading.tsx, error.tsx
    [id]/page.tsx, not-found.tsx
    [id]/image/page.tsx             # pełna strona obrazu
    @modal/default.tsx, page.tsx, [...catchAll]/page.tsx
    @modal/(.)[id]/image/page.tsx   # przechwycona trasa -> modal
```

Grupa tras `(catalog)` nie zmienia adresu URL: pozwala przypiąć `loading.tsx` tylko do katalogu (patrz odpowiedzi poniżej, dlaczego ma to znaczenie dla kodu HTTP).

## Wynik sprawdzeń (2026-11-17, Node v22.17.1)

| Polecenie | Wynik |
|---|---|
| `npm ci` | OK; `npm audit`: 8 podatności (7 moderate, 1 critical) - dotyczą przypiętego `next@16.3.8` i zależności ESLint, nie aktualizowane zgodnie z zasadą "nie aktualizuj zależności pod lab" |
| `npm run lint` | OK |
| `npm run test` | OK: 4 pliki, **30 testów** zaliczonych |
| `npx tsc --noEmit` | OK, bez błędów |
| `npm run build` | OK; `/product-list`, `/product-list/[id]`, `/product-list/[id]/image`, `/product-list/(.)[id]/image` i `/product-list/[...catchAll]` jako dynamiczne (ƒ), pozostałe statyczne |
| `npm run start` | OK, sprawdzone ręcznie (poniżej) |

Testy (`app/**/*.test.ts`, Vitest) obejmują wyłącznie scenariusze z polecenia:

- `catalog-params.test.ts` - interpretacja parametrów: poprawna kombinacja, brak wartości, nieznana wartość, pusty tekst, powtórzony klucz,
- `product-id.test.ts` - walidacja identyfikatora (poprawne `1`, `25`, `2147483647`; błędne `abc`, `12abc`, `0`, `-1`, `01`, `2147483648`, `9007199254740993`),
- `products.test.ts` - zapytania repozytorium na zamrożonych (niemutowanych) danych: oba sortowania i remisy, fixture z PDF, filtry łącznie, pusty wynik, produkt o stanie zero, `null` dla nieznanego id, awaria źródła = odrzucony Promise,
- `app/product-list/[id]/page.test.ts` - błędne/nieznane id -> `notFound()` (przy błędnym formacie bez odczytu repozytorium); awaria repozytorium w stronie szczegółów i osobno w `generateMetadata` **nie** jest zamieniana na `notFound()`.

Modal, panel polecanych i interakcje przeglądarkowe nie mają testów automatycznych (patrz "Ograniczenia"); sprawdzono je ręcznie na wersji produkcyjnej.

### Scenariusze odbioru (Tabela 6.1) - wersja produkcyjna (`next start`)

| Scenariusz | Wynik |
|---|---|
| Produkt dostępny i ze stanem zero | `/product-list/1` -> 200, "2305,07 zł", "95 szt."; `/7` i `/25` -> 200, "Niedostępny" |
| Błędny/nieistniejący id | `abc`, `12abc`, `0`, `-1`, `01`, `2147483648`, `9007199254740993`, `9999`, `2147483647` -> HTTP 404, `noindex`, widok braku produktu z linkiem do katalogu |
| Filtry i sortowanie łącznie | `type=gpu&stock=available&sort=newest` -> 20 wyników, kontrolki ustawione zgodnie z adresem; `type=gpu&stock=unavailable` -> 1; `stock=unavailable` -> 2 (id 25, 7) |
| Pusty wynik i błędne parametry | `type=ram&stock=unavailable` -> 0 wyników, komunikat, bez awarii; `type=`, `type=monitor`, `sort=NEWEST`, `type=gpu&type=cpu` -> wartość domyślna + komunikat, reszta zachowana |
| Link, odświeżenie, Wstecz/Dalej | Skopiowany URL odtwarza widok; zmiana jednego filtra zachowuje pozostałe; po wejściu w produkt i Wstecz (dwukrotnie) kontrolki i liczba wyników wracają do poprzednich wartości; `Katalog` ma `aria-current="page"` na liście i `aria-current="true"` na stronie produktu (sprawdzone w przeglądarce) |
| Awaria szczegółów i metadanych | patrz niżej |

### Kontrolowana awaria (wymuszenie usunięte przed końcowym `build`)

Tymczasowo dodano `throw` w trzech miejscach (stała instrukcja w kodzie, nie zmienna środowiskowa), `npm run build` i `next start`; potem wymuszenia usunięto i sprawdzono `rg FORCED` (brak trafień) przed końcowym buildem.

| Faza | HTTP | Co widzi użytkownik | Log serwera |
|---|---|---|---|
| Wyjątek w stronie szczegółów (`/product-list/1`) | **500** | `error.tsx`: "Wystąpił nieoczekiwany błąd!" + "Spróbuj ponownie" (`retry()`), tytuł `alfa - Sklep komputerowy` | `Error: FORCED_DETAIL_FAILURE`, `digest: 204883094` |
| Wyjątek w `generateMetadata` (`/product-list/2`) | **200** (strumień) | ten sam bezpieczny widok `error.tsx`, pusty tytuł; **nie** widok braku produktu | `Error: FORCED_META_FAILURE` z ramką `generateMetadata`, `digest: 3927642584` |
| Wyjątek w slocie `@featured` (`/product-list`) | **200** | katalog (100 pozycji) działa; w panelu `error.tsx` slotu: "Nie udało się wczytać polecanych produktów." + ponów | `Error: FORCED_FEATURED_FAILURE`, `digest: 1824297739` |

W żadnej odpowiedzi nie było tekstu wyjątku (tylko `digest` w znaczniku `data-dgst`). `/product-list/3` (bez wymuszenia) działał normalnie (200, własny tytuł).

Obserwacja dotycząca buildu: pierwsze podejście, w którym slot `@featured` rzucał wyjątek bezwarunkowo (bez użycia API zależnego od żądania), **zatrzymało `npm run build`** (`Error occurred prerendering page "/product-list"`). Slot nie korzystał z danych żądania, więc Next próbował go prerenderować. Do eksperymentu na `next start` dodano tymczasowo `await connection()` w slocie; usunięto razem z `throw`. Bez wymuszeń build przechodzi (patrz wyżej).

### Wejście bezpośrednie vs `Link` (HTTP)

| Żądanie | `/product-list/1` | `/product-list/abc` |
|---|---|---|
| Wejście bezpośrednie (dokument HTML) | 200 | **404**, `<meta name="robots" content="noindex">` |
| Przejście przez `Link` (żądanie RSC, `Content-Type: text/x-component`) | 200 | **200**, w payloadzie znacznik `NEXT_HTTP_ERROR_FALLBACK;404` |

Widok braku produktu to element UI; kod HTTP zależy od tego, czy status został ustalony przed rozpoczęciem strumieniowania (dokument) - przy odpowiedzi RSC dla nawigacji klienckiej status odpowiedzi to 200, a decyzję o wyświetleniu widoku braku podejmuje router po stronie klienta. Dla wejścia bezpośredniego treść widoku braku produktu w tej wersji Next (16.3.8) jest dorysowywana po hydracji (HTML zawiera pustą powłokę błędu `__next_error__` ze statusem 404); jest to zachowanie obserwowane w tej wersji frameworka (nie sprawdzano go na innych wersjach).

Wcześniejsza wersja miała `loading.tsx` dla całego `product-list`, co dodawało granicę Suspense nad `[id]`: status zawsze był wtedy 200, a serwerowy HTML zawierał tylko "Ładowanie katalogu...". Dlatego `loading.tsx` jest teraz w grupie `(catalog)` i dotyczy wyłącznie katalogu.

## Rozszerzenia (krok 8): Parallel Routes i modal obrazu

### Panel polecanych produktów (Parallel Routes)

Folder `@featured` w grupie `(catalog)` to **slot, a nie segment URL**: nie zmienia adresu, a jego zawartość trafia jako prop `featured` do `(catalog)/layout.tsx`, który układa ją obok `children` (siatka, na wąskim ekranie panel pod listą). Dzięki grupie `(catalog)` panel jest tylko na liście katalogu, a nie na stronie produktu.

- **Wybór produktów:** deterministyczny i niezależny od filtrów: trzy najnowsze dostępne (`stock: available`, `sort: newest`) - obecnie id 52, 44, 14. Brak losowania, więc wynik jest powtarzalny i testowalny.
- **`default.tsx`:** zwraca `null`; potrzebny, bo w Next 16.3.8 brak `default.js` dla nazwanego slotu jest błędem (przy wejściu na adres, dla którego slot nie ma dopasowania).
- **Niezależne `loading.tsx` i `error.tsx` slotu:** panel ładuje się i zawodzi osobno (patrz tabela awarii), katalog działa dalej.
- Kolejność w DOM: panel jest po liście, więc w kolejności Tab trafia się do niego po 100 pozycjach (świadomy kompromis).

### Modal obrazu (Intercepting Routes + slot `@modal`)

- Pełna trasa `/product-list/[id]/image` działa samodzielnie (wejście bezpośrednie, odświeżenie, wklejony link) i pokazuje całą stronę z linkiem "Wróć do produktu".
- `app/product-list/@modal/(.)[id]/image/page.tsx` przechwytuje ją przy nawigacji z aplikacji (kliknięcie obrazu w katalogu lub na stronie produktu) i renderuje `ProductImageView` w `Modal` ponad bieżącą stroną. Adres w pasku to nadal `/product-list/27/image`.
- **Poziomy przechwytywania liczą segmenty trasy, nie foldery:** `(.)` ten sam poziom, `(..)` jeden wyżej, `(..)(..)` dwa wyżej, `(...)` od korzenia `app`. Sloty (`@modal`) i grupy (`(catalog)`) nie są segmentami, więc `(.)` wystarcza.
- **Pusty slot po wyjściu:** `@modal/default.tsx` obejmuje tylko twarde wejście. Po miękkiej nawigacji slot zachowuje poprzednią zawartość, dlatego `@modal/page.tsx` oraz `@modal/[...catchAll]/page.tsx` zwracają `null` i czyszczą go, gdy adres przestaje pasować do przechwyconej trasy.
- **`Modal` (komponent klienta):** natywny `<dialog>` + `showModal()` (pułapka fokusu i tło `::backdrop` zapewnia przeglądarka); zamknięcie to `router.back()` (przycisk "Zamknij", klik w tło, Esc przez zdarzenie `cancel`). Fokus wraca na element, który otworzył modal (zapamiętany przed `showModal()`, przywracany po `close()`).

Sprawdzone ręcznie na `next start` (przeglądarka wbudowana w Cursor, CDP): klik otwiera modal, adres `/product-list/27/image`, katalog (21 pozycji) pozostaje pod spodem, fokus na "Zamknij", przewijanie tła zablokowane; zamknięcie przyciskiem, kliknięciem w tło i zdarzeniem `cancel` przywraca adres katalogu oraz fokus na ikonie obrazu; Wstecz zamyka modal, Dalej otwiera go ponownie; link "Przejdź do strony produktu" przechodzi na `/product-list/27` bez modala (slot pusty), a Wstecz z tej strony wraca do katalogu z otwartym modalem (historia); wejście bezpośrednie na `/product-list/27/image` daje pełną stronę bez `<dialog>`.

### Świadomie pominięte rozszerzenia

Tailwind CSS 4, trasy `[...slug]` / `[[...slug]]` i `generateStaticParams` nie zostały wdrożone (decyzja autora; style pozostają w `globals.css`, trasa `[id]` jest dynamiczna). Do zaliczenia wystarczy jedno rozszerzenie; maksimum punktów wymaga wszystkich.

### Zmiany pod kątem wydajności

- `getProductByRawId` (`React.cache`) deduplikuje odczyt w obrębie jednego żądania: strona, `generateMetadata`, strona obrazu i modal nie czytają pliku wielokrotnie. Brak pamięci podręcznej między żądaniami (dane mają być aktualne przy każdym żądaniu).
- Sortowanie liczy klucze nazw raz (dekorowanie), a nie w każdym porównaniu.
- Czcionki przez `next/font/google` (zmienne CSS `--font-fraunces`, `--font-source-sans`) zamiast blokującego `@import`; **build wymaga dostępu do sieci**.
- Komunikaty o stanie w katalogu to `<output>` (niejawna rola `status`).

## Odpowiedzi na pytania architektoniczne

### Lab07 §3 - szczegóły produktu

**Czym różnią się błędny format id, brak produktu i awaria?**
Błędny format (`abc`, `12abc`, `01`...) i `null` z repozytorium to sytuacje oczekiwane - kończą się `notFound()` (widok braku produktu, link do katalogu). Awaria (wyjątek repozytorium) to sytuacja nieoczekiwana: nie jest łapana ani zamieniana na `null`, propaguje się do granicy `error.tsx` z bezpiecznym komunikatem, a przeglądarka dostaje co najwyżej `digest`, nie treść wyjątku.

**Dlaczego folder `[id]` nie oznacza, że strona zawsze renderuje się dopiero przy żądaniu?**
Segment dynamiczny opisuje tylko kształt adresu. O prerenderowaniu decyduje użycie API zależnych od żądania i konfiguracja: strona z `await params` bez `generateStaticParams` jest renderowana na żądanie (w buildzie oznaczona jako ƒ), ale z `generateStaticParams` zadane identyfikatory mogą zostać wyrenderowane w czasie budowania (zob. rozszerzenia).

**Gdzie wykonują się odczyt danych i walidacja?**
Wyłącznie na serwerze: `parseProductId` i `productRepository.getProductById` wywołuje Server Component (`app/product-list/[id]/page.tsx`), a repozytorium ma `import 'server-only'`. Do przeglądarki trafia wyrenderowany wynik, nie plik JSON.

### Lab07 §4 - filtry w adresie

**Dlaczego walidujemy adres mimo kontrolek ograniczających wybór?**
Adres może zmienić dowolna osoba (ręcznie, stary link, inny klient); formularz to tylko jedno ze źródeł zapytań. Serwer musi traktować `searchParams` jako niezaufane dane, więc każdy parametr jest sprawdzany i zastępowany wartością domyślną z komunikatem.

**Co się stanie po przesłaniu tego samego klucza dwa razy?**
`searchParams` zawiera wtedy tablicę (`type: ["gpu","cpu"]`). Taka wartość jest traktowana jako błędna: użyta zostaje wartość domyślna (`all`), pojawia się komunikat, a pozostałe poprawne kryteria (np. `sort=newest`) są zachowane. Tablica nawet z dwiema identycznymi wartościami jest odrzucana (jednoznaczny, przewidywalny kontrakt).

**Dlaczego filtr w `useState` nie odtwarza widoku z udostępnionego linku?**
Stan w `useState` istnieje tylko w pamięci jednej karty: nie ma go w adresie, więc skopiowany link, odświeżenie i bezpośrednie wejście zaczynają od wartości początkowych, a serwer nie wie, jaki zestaw wyników wyrenderować. Tu stan żyje w URL, a kontrolki są jego odbiciem (`defaultValue` z zwalidowanych wartości, `key` odtwarza pola po Wstecz/Dalej).

**Decyzje:** formularz GET przez `next/form` (nawigacja kliencka z adresem GET), bez `useState` i `useSearchParams` (nie potrzeba granicy Suspense). Zastosowanie filtrów to świadoma akcja przycisku "Zastosuj", więc używamy `push` (domyślnie): Wstecz/Dalej przechodzą między kolejnymi zestawami filtrów. `replace` miałby sens tylko dla zmian "na żywo" po każdym kliknięciu, aby nie zaśmiecać historii.

### Lab07 §5 - nawigacja i granica serwer-klient

**Co zachowuje nawigacja przez `Link`, a co pełne przeładowanie?**
`Link` wykonuje nawigację kliencką: zachowuje wspólny layout (nagłówek, nawigację), pobiera tylko RSC payload zmienionych segmentów i zachowuje stan klienta (np. fokus, lokalny stan komponentów w layoutach). Pełne przeładowanie pobiera nowy dokument i hydratuje całą aplikację od zera, zerując stan klienta.

**Dlaczego komponent z `use client` może otrzymać początkowy HTML z serwera?**
`use client` oznacza, że komponent jest też wysyłany do przeglądarki i hydratowany, ale przy pierwszym żądaniu jest nadal renderowany do HTML na serwerze (SSR). `NavLink` ma więc poprawne `aria-current` już w pierwszej odpowiedzi.

**Czy wyróżnienie sekcji wymaga pobrania całego katalogu do przeglądarki?**
Nie. `NavLink` zna tylko `usePathname()` i `href`; dopasowanie na granicy segmentu (`pathname === href || pathname.startsWith(href + "/")`, dla `/` dokładnie) nie używa żadnych danych produktów. `use client` jest tylko w małym `NavLink` i w `error.tsx`, nie w layoutach ani katalogu.

**`aria-current`:** `"page"` dla dokładnie bieżącej strony, `"true"` dla sekcji nadrzędnej (Katalog na stronie produktu); styl `[aria-current]` jest widoczny bez najechania. Strona produktu ma link "Wróć do katalogu" (`/product-list`), więc powrót działa także przy wejściu bez historii; przycisk Wstecz przeglądarki przywraca adres z filtrami.

### Lab06 (skrót, nadal aktualne)

- **`page.tsx` vs `layout.tsx`:** `layout.tsx` to wspólna powłoka segmentu (nie jest odtwarzana przy nawigacji między stronami potomnymi), `page.tsx` to treść trasy. Root layout wystarcza dla stron publicznych; zagnieżdżony `app/product-list/layout.tsx` dodaje wspólny nagłówek sekcji dla katalogu i szczegółów.
- **Gdzie wykonuje się repozytorium:** tylko na serwerze (`server-only`); do przeglądarki trafia wynik widoku, a import całego JSON do komponentu klienta trafiłby cały zbiór i logikę do bundla.
- **`use client` a SSR:** nie wyklucza początkowego HTML z serwera.
- **Brak funkcjonalności a awaria:** placeholdery koszyka/historii to poprawny stan UI (HTTP 200), awaria to nieoczekiwany wyjątek.
- **`error.tsx` a layout w tym samym segmencie:** granica owija dzieci layoutu (page i niższe), nie błąd własnego `layout.tsx`.
- **Kod HTTP widoku "nie znaleziono":** patrz sekcja "Wejście bezpośrednie vs Link" - przy streamingu bywa 200.
- **`retry()`:** w Next 16.3 `retry` jest stabilnym propsem `error.tsx` (od 16.3.0; `reset()` nie ponawia pobierania danych), więc `app/product-list/error.tsx` używa `retry()`.

## Źródła

- [Project Structure](https://nextjs.org/docs/app/getting-started/project-structure), [Layouts and Pages](https://nextjs.org/docs/app/getting-started/layouts-and-pages), [Linking and Navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating)
- [Dynamic Segments](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes), [`page` i `searchParams`](https://nextjs.org/docs/app/api-reference/file-conventions/page), [`notFound`](https://nextjs.org/docs/app/api-reference/functions/not-found), [`generateMetadata`](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
- [`<Form>`](https://nextjs.org/docs/app/api-reference/components/form), [`useRouter`](https://nextjs.org/docs/app/api-reference/functions/use-router), [`useSearchParams`](https://nextjs.org/docs/app/api-reference/functions/use-search-params), [`usePathname`](https://nextjs.org/docs/app/api-reference/functions/use-pathname)
- [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components), [Error Handling](https://nextjs.org/docs/app/getting-started/error-handling), [`error.js`](https://nextjs.org/docs/app/api-reference/file-conventions/error), [`not-found.js`](https://nextjs.org/docs/app/api-reference/file-conventions/not-found)
- [Route groups](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups), [`next/image`](https://nextjs.org/docs/app/api-reference/components/image)
- [Node.js `Buffer.compare`](https://nodejs.org/docs/latest-v24.x/api/buffer.html#static-method-buffercomparebuf1-buf2), [Vitest](https://vitest.dev/), dokumentacja dołączona do `node_modules/next/dist/docs` (wersja 16.3.8)

Obrazy produktów: `public/images/{cpu,gpu,ram,disk}.webp`; logo: `public/logo.svg`.

## Ograniczenia implementacji

- **Środowisko:** weryfikacja wykonana na Node.js v22.17.1, a nie na zalecanym 24 LTS (`.nvmrc` deklaruje 24).
- **Zależności:** `npm audit` zgłasza 8 podatności (m.in. w przypiętym `next@16.3.8`); wersje nie są podnoszone zgodnie z zasadami labu.
- **Dane:** czytane z PostgreSQL przy każdym żądaniu (brak pamięci podręcznej między żądaniami; w obrębie żądania działa `cache()`); `products.json` służy tylko seedowi i testom. Jedyna operacja zapisu to lokalny skrypt `db:set-amount`.
- **Katalog:** brak paginacji i wyszukiwania tekstowego; obraz jest linkiem do powiększenia, a nazwa do szczegółów; sztuczne opóźnienie 1 s w katalogu (pokazuje `loading.tsx`) pozostaje i wydłuża każdą zmianę filtrów.
- **Widok braku produktu przy wejściu bezpośredniego:** w Next 16.3.8 HTML zawiera pustą powłokę błędu (status 404, `noindex`), a treść pojawia się po hydracji; treść komunikatu zależy więc od wykonania JavaScriptu po stronie klienta (nie testowano bez JS).
- **Awaria metadanych:** przy awarii `generateMetadata` strumieniowana odpowiedź ma status 200, a użytkownik widzi widok błędu (bez tytułu strony).
- **Koszyk i historia zamówień:** wyłącznie placeholdery; brak auth i API (`/api/...`); baza zawiera na razie tylko kategorie i produkty.
- **Testy:** jednostkowe (parametry, id, zapytania repozytorium, strona i `generateMetadata` z mockiem repozytorium); brak testów e2e/komponentów. Modal, panel i interakcje (Wstecz/Dalej, fokus, `aria-current`) sprawdzone ręcznie w przeglądarce.
- **Klawiatura w modalu:** narzędzie przeglądarkowe nie dostarczało prawdziwych naciśnięć klawiszy do strony, więc Esc sprawdzono przez zdarzenie `cancel`, a pułapki fokusu (Tab) nie testowano - opieramy się na zachowaniu natywnego `<dialog>`. Ekran sprawdzony w wąskim oknie (ok. 444 px).
- **Walidator danych:** `validateProduct`/`validateProducts` nadal działają przy odczycie, ale nie mają już osobnych testów (zakres testów ograniczono do scenariuszy z polecenia).
- **Panel polecanych:** wyjątek w slocie bez użycia danych żądania zatrzymałby `build` (patrz tabela awarii); aktualnie slot czyta dane przy żądaniu przez repozytorium.
- **Rozbieżność w PDF Lab06:** oczekiwanie `1..6` dla fixture nazw jest sprzeczne z opisanym kluczem (patrz wyżej).
- **Rozszerzenia z kroku 8:** wykonane Parallel Routes i modal obrazu; `[...slug]`/`[[...slug]]`, `generateStaticParams` i Tailwind 4 pominięte świadomie.
