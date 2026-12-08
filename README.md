# Sklep komputerowy - Lab10

Aplikacja sklepu komputerowego (Programowanie BackEnd, Politechnika Krakowska). Next.js App Router + TypeScript + ESLint + Vitest.
Lab07 dodał szczegóły produktu (`/product-list/[id]`) oraz katalog z filtrami i sortowaniem zapisanymi w adresie URL.
Lab08 zastępuje plik JSON relacyjną bazą PostgreSQL 17 obsługiwaną przez Prisma ORM 7 (patrz sekcja "Lab08: PostgreSQL i Prisma"). Plik `prisma/data/products.json` (100 produktów z generatora `scripts/generate-products.js`) jest wyłącznie źródłem importu seeda i testów, nie źródłem odczytu działającego sklepu.
Lab09 dodaje logowanie przez GitHub OAuth (Better Auth), sesje w PostgreSQL oraz indywidualny koszyk z kontrolą właściciela po stronie serwera (patrz sekcja "Lab09: uwierzytelnianie i własny koszyk").
Lab10 przygotowuje wdrożenie na Vercel (region `fra1`) ze zdalną bazą Neon PostgreSQL 18, CI w GitHub Actions oraz procedury migracji, odbioru, diagnostyki i wycofania (patrz sekcja "Lab10: wdrożenie i utrzymanie").

## Wersje

| Składnik | Wersja |
|---|---|
| Node.js | docelowo 24.x (`engines.node`, `.nvmrc`, GitHub Actions, Vercel); lokalnie v26.13.1 |
| npm | 11.21.2 |
| next | 16.3.8 (Turbopack, konfiguracja domyślna) |
| react / react-dom | 19.2.8 |
| eslint / eslint-config-next | 9.39.5 / 16.3.8 |
| typescript | 5.9.3 |
| vitest | 4.1.12 |
| prisma / @prisma/client / @prisma/adapter-pg | 7.10.1 (identyczna, dokładna poprawka we wszystkich trzech) |
| pg / dotenv / tsx / @types/pg | 8.23.1 / 18.0.10 / 4.23.15 / 8.23.1 |
| better-auth / @better-auth/prisma-adapter / auth (CLI, dev) | 1.7.7 / 1.7.14 / 1.7.7 (dokładne wersje) |
| @vercel/functions | 3.12.2 (`attachDatabasePool` dla puli `pg` w Fluid Compute) |
| PostgreSQL zdalny | Neon, PostgreSQL 18.7, region `aws-eu-central-1` (Frankfurt) |
| PostgreSQL (obraz Docker) | `postgres:17` (linia 17; główna wersja obrazu nie może się zmienić przy istniejącym wolumenie) |

Bez Tailwind, bez React Compiler, bez Cache Components. Style w `app/globals.css` (paleta [Coolors](https://coolors.co/957186-d9b8c4-703d57-402a2c-241715)). Lockfile (`package-lock.json`) jest w repozytorium.

**Dlaczego Vitest 4, a nie 5:** `vitest@5.1.0` ma peer dependency `@types/node ^22 || >=24`, a projekt (zgodnie z zaleceniem labu: nie aktualizować zależności wyłącznie pod laboratorium) ma `@types/node ^20`. Vitest `4.1.12` jest z nim zgodny.

## Uruchomienie

```bash
npm ci
cp .env.example .env        # uzupelnij wartosci (patrz Lab08 i Lab09)
npm run db:up               # docker compose up -d --wait
npm run db:deploy           # zapisane migracje (prisma migrate deploy)
npm run db:generate         # klient Prisma do generated/prisma
npm run db:seed             # katalog (kategorie i produkty)
npm run lint
npm run typecheck           # next typegen + tsc --noEmit
npm run test
npm run test:integration    # wymaga dzialajacej bazy i TEST_DATABASE_URL
npm run build               # prisma generate + next build
npm run start      # produkcja: http://localhost:3000
```

Development: `npm run dev`. Ponowne wygenerowanie pliku z danymi (deterministyczne ziarno `12345`): `node scripts/generate-products.js` (następnie `npm run db:seed`).

## Lab10: wdrożenie i utrzymanie

### Dane wydania (uzupełnia operator po odbiorze)

| Pole | Wartość |
|---|---|
| Stabilny adres Production | `https://<projekt>.vercel.app` (do uzupełnienia) |
| Gałąź Production | `main` |
| PR `lab10 -> main` | (link do uzupełnienia) |
| SHA po scaleniu (wdrożony i odebrany) | (do uzupełnienia) |
| Region aplikacji / bazy | Vercel `fra1` (Frankfurt) / Neon `aws-eu-central-1` (Frankfurt) |
| Środowisko uruchomieniowe | Node.js 24.x, Node.js Runtime (bez Edge), Next.js 16.3.8, Prisma 7.10.1 z `PrismaPg` i `pg` 8.23.1 |
| Wykonane rozszerzenia Lab10 | Automatyczne CI/CD (sekcja "Rozszerzenie Lab10: automatyczne CI/CD"); zamówienia z Lab09 są wdrożone jako istniejące rozszerzenie |

### Proces publikacji

Kolejność: **testy -> migracje -> publikacja -> odbiór**.

| Etap | Sposób | Kto |
|---|---|---|
| Testy | GitHub Actions (`.github/workflows/ci.yml`, zadanie `verify`): `npm ci`, `prisma generate`, `lint`, `typecheck`, testy jednostkowe, testy integracyjne na osobnej bazie usługi `postgres:17`, `next build`; uruchamiane dla `push` na `main`/`lab10` i dla PR do `main` | automatycznie |
| Migracje i seed | `prisma migrate deploy`, `prisma migrate status`, jednorazowy `prisma db seed` na Neon z adresem direct roli właściciela | operator, ręcznie, przed scaleniem PR |
| Publikacja | po scaleniu PR do `main` zadanie `deploy` (tylko `push` na `main`, tylko po sukcesie `verify`) buduje artefakt przez Vercel CLI i publikuje go na Production | automatycznie, warunkowo |
| Kontrola po publikacji | zadanie `smoke` sprawdza kody HTTP stabilnej domeny | automatycznie |
| Odbiór | scenariusze z tabeli 7.1 na stabilnej domenie, zapis SHA, czasu i stanu bazy | operator, ręcznie |

Automatyczne budowanie z integracji Git Vercel jest wyłączone (`"git": {"deploymentEnabled": false}` w `vercel.json`), więc jedyną drogą publikacji jest zadanie `deploy`, zależne od pozytywnego `verify`. Migracje pozostają kontrolowaną czynnością operatora wykonywaną przed scaleniem PR; nie są częścią budowania (build nie łączy się z bazą), więc żadne budowanie nie zmienia schematu. Odbierany jest SHA z podsumowania zadania `deploy` (równy SHA scalonego commitu `main`). Poprawka po odbiorze to kolejny commit/PR i ponowny odbiór nowego SHA.

### Środowiska i zmienne

| Zmienna | Przeznaczenie | Development | Preview | Production |
|---|---|---|---|---|
| `DATABASE_URL` | połączenie aplikacji z PostgreSQL; w Production adres **pooled** Neon roli `shop_app` z `sslmode=verify-full`; wymagane także przy budowaniu (`prisma.config.ts` czyta je przy `prisma generate`) | lokalny Docker | brak | Neon pooled, `shop_app` |
| `DATABASE_POOL_MAX` | limit połączeń puli `pg` w jednej instancji funkcji (1-50, domyślnie 5) | 5 | brak | 5 |
| `BETTER_AUTH_URL` | stały adres bazowy; z niego Better Auth buduje callback i zaufane pochodzenie | `http://localhost:3000` | brak | `https://<projekt>.vercel.app` |
| `BETTER_AUTH_SECRET` | losowy sekret środowiska, min. 32 znaki, inny w każdym środowisku | lokalny | brak | osobny (`openssl rand -base64 32`) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | dane OAuth App; osobna aplikacja dla localhost i dla Production | OAuth App lokalna | brak | OAuth App produkcyjna |
| `TEST_DATABASE_URL` | baza testów integracyjnych (`*_test`, odtwarzana) | lokalny Docker | - | - (w CI baza usługi) |
| `POSTGRES_*` | konfiguracja kontenera Docker Compose | lokalnie | - | - |

Żadna zmienna nie ma prefiksu `NEXT_PUBLIC_`; sekrety są tylko w lokalnym `.env` (ignorowany przez git) i w magazynie zmiennych Vercel (Production). W repozytorium jest wyłącznie `.env.example` z pustymi wartościami; historia repozytorium nie zawiera rzeczywistych sekretów. Zmiana zmiennej w Vercel dotyczy tylko nowych wdrożeń: po zmianie trzeba wykonać ponowne wdrożenie i odbiór.

**Preview:** wyłączone. `vercel.json` wyłącza wdrożenia z integracji Git dla wszystkich gałęzi, a zadanie `deploy` publikuje wyłącznie `main` na Production. Środowisko Preview nie ma żadnych zmiennych (budowanie bez `DATABASE_URL` kończy się błędem `prisma generate`), a sekrety GitHub Actions nie są przekazywane do przebiegów z PR z forków, więc kod z PR nie dostaje dostępu do bazy Production. Losowy adres Preview i tak nie byłby poprawnym adresem powrotu OAuth.

**Konfiguracja GitHub Actions (repozytorium podłączone do Vercel):** sekret `VERCEL_TOKEN` (token konta Vercel z datą wygaśnięcia) oraz zmienne `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` i `PRODUCTION_URL` (Settings -> Secrets and variables -> Actions). Bez `VERCEL_PROJECT_ID` zadanie `deploy` jest pomijane, więc w kopii repozytorium bez konfiguracji działa samo CI.

### Konfiguracja budowania i uruchomienia

- `package.json`: `engines.node` = `24.x`, `build` = `prisma generate && next build` (jawne generowanie klienta z aktualnego schematu przy każdym budowaniu, bez `postinstall`; katalog `generated/prisma` jest poza repozytorium i nie pochodzi z cache), `typecheck` = `next typegen && tsc --noEmit` (w czystym checkout `next-env.d.ts` nie istnieje przed budowaniem).
- `vercel.json`: `installCommand` = `npm ci` (lockfile), `buildCommand` = `npm run build`, `regions` = `["fra1"]`, `git.deploymentEnabled` = `false` (publikacja tylko przez CI/CD). W panelu Vercel: Node.js Version 24.x. Zadanie `deploy` używa przypiętego Vercel CLI 68.9.0 (`vercel pull`, `vercel build --prod`, `vercel deploy --prebuilt --prod`) na Node 24.
- `.nvmrc` = `24`; CI używa `actions/setup-node` z Node 24.
- Dostęp do bazy: [`app/lib/db.ts`](app/lib/db.ts) tworzy jeden `pg.Pool` na proces (`max` = `DATABASE_POOL_MAX`, `idleTimeoutMillis` 5 s, `connectionTimeoutMillis` 10 s, [`app/lib/db-pool-config.ts`](app/lib/db-pool-config.ts)), przekazuje go do `PrismaPg` i rejestruje przez `attachDatabasePool` z `@vercel/functions`, aby przy Fluid Compute instancja zamykała bezczynne połączenia przed zawieszeniem. Poza Vercel `attachDatabasePool` nic nie robi. Pula i klient są współdzielone tylko w obrębie jednej instancji; przy N instancjach liczba połączeń do poolera wynosi do N x `max`, a pooler Neon (PgBouncer, tryb transakcyjny) mnoży je na niewielką liczbę połączeń do serwera.
- Wszystkie trasy działają w Node.js Runtime (żadna nie deklaruje `runtime = 'edge'`); `pg` i `@vercel/functions` są w `dependencies`, a `prisma` w `devDependencies` (Vercel instaluje je przy budowaniu).
- TLS: adresy Neon z `sslmode=verify-full` (weryfikacja certyfikatu i nazwy hosta); weryfikacja nie jest nigdzie wyłączana.
- Logi błędów serwera: [`app/lib/server-log.ts`](app/lib/server-log.ts) zapisuje jeden wpis `[server-error] {"operation":...,"type":...,"code":...,"message":...}` bez stosu i z zamaskowanymi adresami `postgres(ql)://`; użytkownik dostaje tylko ogólny komunikat (bez SQL i szczegółów połączenia). Operacje: `auth.getSession`, `cart.mutation`, `order.checkout`.

### Zdalna baza Neon i role

1. Utwórz projekt Neon: region AWS Europe Central 1 (Frankfurt), PostgreSQL 18 (wersja domyślna Neon; `db:check` pokazuje 18.7). Neon tworzy bazę `neondb` i rolę właściciela `neondb_owner` (prawa DDL, używana tylko do migracji i seeda). Lokalnie i w CI działa PostgreSQL 17: migracje używają wyłącznie standardowego DDL (tabele, klucze, indeksy unikalne, `CHECK`, kolacja `C`), który zachowuje się tak samo w 17 i 18, a zgodność potwierdza wynik `db:check` po migracji na Neon (11 tabel, kolacja `C`, 16 `CHECK`, 4 migracje zastosowane).
2. W Neon SQL Editor (jako `neondb_owner`) utwórz rolę aplikacji poleceniem SQL, a nie w panelu (role z panelu dostają `neon_superuser`): `CREATE ROLE shop_app WITH LOGIN PASSWORD '<hasło tymczasowe>';`, a następnie w Console (Branches -> `main` -> Roles -> `shop_app` -> Reset password) zastąp je hasłem generowanym przez Neon, aby właściwe hasło nie zostało w historii SQL Editor. Hasła nie zapisuj w repozytorium.
3. Adresy połączeń (Connection details):
   - **direct** (`ep-...eu-central-1.aws.neon.tech`), rola `neondb_owner`: tylko dla migracji i seeda, przekazywany jako `DATABASE_URL` wyłącznie w sesji operatora;
   - **pooled** (`ep-...-pooler.eu-central-1.aws.neon.tech`), rola `shop_app`: `DATABASE_URL` w Vercel Production.
   Oba z `?sslmode=verify-full` zamiast domyślnego `sslmode=require&channel_binding=require` z panelu. Proxy Neon kończy TLS, więc po stronie serwera `pg_stat_ssl` pokazuje `f`; `npm run db:check` sprawdza szyfrowanie po stronie klienta.
4. Neon (plan Free) usypia compute po okresie bezczynności; pierwsze żądanie po uśpieniu jest wolniejsze. Aktualne limity (połączenia, compute, magazyn) sprawdza się w Neon Console: Billing/Usage i Monitoring.

### Procedura odtworzenia bazy (operator, PowerShell)

Polecenia z katalogu repozytorium na zatwierdzonym commicie. `dotenv` nie nadpisuje zmiennych już ustawionych w sesji, więc lokalny `.env` nie zmienia celu.

```powershell
$secure = Read-Host 'Adres direct neondb_owner' -AsSecureString
$env:DATABASE_URL = [System.Net.NetworkCredential]::new('', $secure).Password
npm run db:check                          # cel z zamaskowanym hasłem, wersja, TLS, tabele, migracje
npx --no-install prisma migrate deploy
npx --no-install prisma migrate status
npx --no-install prisma db seed           # jednorazowo: 4 kategorie, 100 produktów (upsert, bez kasowania kont, sesji i koszyków)
npm run db:check                          # 11 tabel, kolacja C, 16 CHECK, Category 4, Product 100
Remove-Item Env:DATABASE_URL
```

Po migracjach prawa roli runtime nadaje się w Neon SQL Editor (jako `neondb_owner`): treść [`scripts/grant-runtime-role.sql`](scripts/grant-runtime-role.sql) z `:"app_role"` zastąpionym przez `shop_app`. Z `psql` odpowiednik to `psql "<adres direct>&sslrootcert=system" -v ON_ERROR_STOP=1 -v app_role=shop_app -f scripts/grant-runtime-role.sql` (`verify-full` w libpq wymaga wskazania magazynu certyfikatów).

- `npm run db:check` ([`scripts/db-check.ts`](scripts/db-check.ts)) przed operacją pokazuje host, bazę i rolę (hasło jako `***`), więc łatwo sprawdzić, że cel to Neon direct, a nie Production pooled ani localhost. Po migracji potwierdza tabele katalogu, użytkowników, sesji, koszyków i zamówień, kolację `C` kolumny `Product.nameSortKey` oraz ograniczenia `CHECK` z migracji.
- Do zdalnej bazy stosowany jest wyłącznie `prisma migrate deploy` (nigdy `migrate dev`, `migrate reset` ani `db push`). Migracje nie są uruchamiane przez budowanie Vercel ani przez Preview.
- Prawa runtime ([`scripts/grant-runtime-role.sql`](scripts/grant-runtime-role.sql), uruchamiany jako `neondb_owner` po migracjach): `USAGE` na schemacie `public` bez `CREATE`, `SELECT/INSERT/UPDATE/DELETE` na tabelach (bez dostępu do `_prisma_migrations`), `USAGE/SELECT/UPDATE` na sekwencjach (`nextval` przy `autoincrement` i numerach zamówień) oraz `ALTER DEFAULT PRIVILEGES` dla tabel i sekwencji tworzonych później przez `neondb_owner`. Rola `shop_app` nie może zmieniać schematu.
- Nieudana migracja zatrzymuje publikację: PR nie jest scalany, przyczynę diagnozuje się z komunikatu i `migrate status` (`migrate resolve` tylko po świadomym usunięciu przyczyny). Reset wspólnej bazy nie jest procedurą naprawy.

### Vercel i logowanie na stabilnej domenie

1. Repozytorium zajęć albo, jeśli Vercel Hobby go nie obsługuje (prywatne repozytorium organizacji), prywatne repozytorium osobiste z zachowaną historią; import w Vercel: Framework Next.js, Build/Install z `vercel.json`, Node.js 24.x, Production Branch `main`. Wdrożenia z integracji Git są wyłączone w `vercel.json`; publikuje zadanie `deploy` z GitHub Actions.
2. Osobna produkcyjna **OAuth App** GitHub: Homepage URL `https://<projekt>.vercel.app`, Authorization callback URL `https://<projekt>.vercel.app/api/auth/callback/github`. Aplikacja lokalna (callback `http://localhost:3000/...`) pozostaje osobna.
3. Zmienne Production w Vercel zgodnie z tabelą powyżej; `BETTER_AUTH_URL` dokładnie równy domenie Production (bez końcowego `/`).
4. `trustedOrigins` nie są ustawiane: Better Auth ufa pochodzeniu z `baseURL` (`BETTER_AUTH_URL`), a dodatkowe pochodzenia (np. wszystkie `*.vercel.app`) osłabiłyby ochronę CSRF. Cookies sesji na HTTPS mają flagę `Secure`.
5. Publiczny katalog działa bez logowania; kontrola sesji i właściciela pozostaje w każdej operacji serwera (Lab09).

### Weryfikacja przed publikacją (czysty checkout)

Drzewo robocze skopiowane do katalogu tymczasowego bez `node_modules`, `generated`, `.next` i `.env`, zmienne tylko w sesji (atrapy auth, lokalna baza), Node v26.13.1 lokalnie:

| Krok | Wynik |
|---|---|
| `npm ci` | OK (lockfile) |
| `npx --no-install prisma generate` | OK; bez `DATABASE_URL` kończy się `PrismaConfigEnvError` (zmienna wymagana przy budowaniu) |
| `npm run lint` | bez błędów |
| `npm run typecheck` | OK po dodaniu `next typegen` (sam `tsc` w czystym checkout zgłaszał brak typów `*.svg` z `next-env.d.ts`) |
| `npm test` | 285 testów w 13 plikach |
| `npm run test:integration` | 128 testów w 12 plikach |
| `npm run build` | OK, wszystkie trasy `ƒ` (Node.js Runtime) |

### Test odbiorczy wdrożenia (tabela 7.1, uzupełnia operator)

Na stabilnej domenie, po nowym wdrożeniu wskazanego SHA, dwa konta GitHub w osobnych profilach przeglądarki. Dla zapisów sprawdzić stan bazy (Neon SQL Editor lub `npm run db:check`, bez kopiowania tokenów i danych drugiego konta).

| Scenariusz | Oczekiwany rezultat | Wynik | Czas | Dowód / stan bazy |
|---|---|---|---|---|
| Katalog i szczegóły | 100 produktów; filtry i sortowanie jak w Lab06-08; ceny w złotych z groszy; `/product-list/1` poprawny, `/product-list/99999` 404; obrazy się ładują | | | |
| Logowanie i sesja | powrót OAuth na domenę Production; odświeżenie nie wylogowuje; po wylogowaniu stara sesja nie pozwala na zapis | | | |
| Trwałość koszyka | dodanie, zmiana ilości, usunięcie; koszyk po ponownym logowaniu i po nowym wdrożeniu | | | |
| Izolacja użytkowników | A ze zmienionym `itemId` pozycji B dostaje odmowę; wiersze B bez zmian | | | |
| Walidacja zapisu | ilość 0, 100, ułamek, ponad stan, brak sesji: odmowa; cena z serwera | | | |
| Ponowna publikacja | po drobnej zmianie i nowym SHA działają katalog, logowanie i zapis; `Product` nadal 100 wierszy | | | |
| Nowy użytkownik | pierwsze logowanie: pusty koszyk, suma 0,00 zł, brak rekordu `Cart` nie powoduje błędu | | | |
| Nieznany URL i historia | własna strona 404 z powrotem; `/order-history` pokazuje własne zamówienia (rozszerzenie Lab09) | | | |
| Zamówienia (dodatkowo, rozszerzenie Lab09) | zakup ostatniej sztuki przez dwa konta: jedno zamówienie; ponowienie tego samego żądania nie tworzy drugiego | | | |

### Diagnostyka

- **Logi budowania:** Vercel -> Deployments -> wybrane wdrożenie -> Build Logs (instalacja, `prisma generate`, `next build`). **Logi funkcji:** Vercel -> projekt -> Logs (filtr po `[server-error]` i nazwie operacji). CI: GitHub -> Actions -> przebieg.
- **Kontrolowany eksperyment (lokalnie, czysty checkout, `next start -p 3200`):**
  - Objaw: bez `BETTER_AUTH_SECRET` strona główna i katalog odpowiadały 200 (katalog czytał bazę), nawigacja pokazywała "Logowanie chwilowo niedostępne", `/basket` kończył się granicą błędu (HTTP 500, "Nie udało się wczytać koszyka"), a `/api/auth/get-session` zwracało 500.
  - Log: `[server-error] {"operation":"auth.getSession","type":"Error","message":"Missing required environment variable BETTER_AUTH_SECRET"}`, bez sekretów i adresów.
  - Przyczyna: brak zmiennej w środowisku procesu; konfiguracja auth sprawdza ją przy pierwszym użyciu, a nie maskuje przez rzutowanie.
  - Zmiana: ustawienie zmiennej i ponowne uruchomienie (w Vercel: zmienna + nowe wdrożenie).
  - Ponowny test: `/`, `/basket`, `/product-list` 200 z przyciskiem logowania, `/api/auth/get-session` 200 (`null`), nieznany URL 404 z własnym widokiem.
- **Błędny callback:** GitHub pokazuje `redirect_uri_mismatch`, gdy callback OAuth App nie zgadza się z `BETTER_AUTH_URL` + `/api/auth/callback/github`; naprawa w ustawieniach OAuth App lub zmiennej (nowe wdrożenie).
- **Liczba połączeń:** objawy to `P2024` (timeout puli Prisma) lub `timeout exceeded when trying to connect` w logach `[server-error]`, a po stronie serwera `remaining connection slots are reserved`/`too many connections` (kod `53300`). Sprawdzić Neon -> Monitoring (Connections) i limity planu, zmniejszyć `DATABASE_POOL_MAX` albo upewnić się, że aplikacja używa adresu `-pooler`. Limity aplikacji: Vercel -> Usage (wywołania, czas funkcji) i ustawienia Functions.

### Plan wycofania wydania

1. Wycofanie aplikacji: Vercel -> Deployments -> poprzednie wdrożenie Production -> **Instant Rollback** (na Hobby do poprzedniego wdrożenia Production) albo ponowna publikacja poprzedniego SHA (revert w PR do `main`, który przechodzi przez CI/CD). Po Instant Rollback nowe wdrożenia Production nie przejmują domeny automatycznie, dopóki operator nie cofnie wycofania (Undo Rollback) lub nie promuje wybranego wdrożenia (Promote).
2. Wycofanie nie cofa migracji, danych ani zmiennych dostawcy. Wszystkie obecne migracje są addytywne, więc starszy kod działa z aktualnym schematem; przed migracją destrukcyjną wymagana jest kopia (gałąź Neon lub przywracanie do punktu w czasie) i sprawdzony plan odzyskania.
3. Odbiór wycofania: drobna zmiana interfejsu bez migracji -> publikacja -> rollback -> sprawdzenie, że wraca poprzedni wygląd, a koszyk zalogowanego użytkownika jest zachowany (dane w bazie nie zależą od wdrożenia).

### Rozszerzenie Lab10: automatyczne CI/CD

**Efekt.** Workflow `.github/workflows/ci.yml` ma trzy zadania połączone zależnościami `needs`:

| Zadanie | Kiedy | Co robi |
|---|---|---|
| `verify` | każdy `push` na `main`/`lab10` i PR do `main` | `npm ci`, `prisma generate`, lint, typecheck, 285 testów jednostkowych, 128 integracyjnych na osobnej, odtwarzanej bazie usługi `postgres:17` (`computer_shop_ci`/`computer_shop_test`, nigdy Neon), `next build` |
| `deploy` | tylko `push` na `main`, tylko po sukcesie `verify` | `vercel pull --environment=production`, `vercel build --prod` (Node 24, `npm ci`, `npm run build`), `vercel deploy --prebuilt --prod`; SHA i adres wdrożenia w podsumowaniu przebiegu; środowisko GitHub `production` |
| `smoke` | po sukcesie `deploy` | kody HTTP stabilnej domeny: `/`, `/product-list`, `/product-list/1` = 200, `/product-list/99999`, `/nie-istnieje` = 404, `/api/auth/get-session` = 200 |

Integracja Git Vercel nie buduje niczego sama (`git.deploymentEnabled: false`), więc nieudane `verify` oznacza brak zadania `deploy` i brak nowego wdrożenia: Production pozostaje na poprzednim SHA. `concurrency` dla `main` nie przerywa trwającego przebiegu, a publikacje są szeregowane w grupie `production-deploy`. Oczekiwane kody `smoke` sprawdzone lokalnie na `next start` (wszystkie zgodne).

**Test: nieudany test zatrzymuje wydanie** (w repozytorium podłączonym do Vercel, uzupełnia operator):

1. Gałąź `cd-fail-demo` z `main`; w jednym teście jednostkowym zmieniona oczekiwana wartość (np. `toBe(1)` na `toBe(2)`); commit i scalenie lub `push` na `main`.
2. Oczekiwane: `verify` czerwone na kroku `npm test`, `deploy` i `smoke` ze statusem *skipped*, w Vercel -> Deployments brak nowego wdrożenia, domena Production nadal serwuje poprzedni SHA.
3. `git revert` tego commitu i `push` na `main`: `verify` zielone, `deploy` publikuje nowy SHA, `smoke` zielone.

| Krok | Przebieg Actions (link) | `verify` | `deploy` | `smoke` | SHA na Production |
|---|---|---|---|---|---|
| Commit z błędnym testem | | | | | |
| Revert | | | | | |

**Koszt utrzymania.** Jeden token Vercel do rotacji (data wygaśnięcia, sekret `VERCEL_TOKEN`), przypięta wersja Vercel CLI i akcji do okresowej aktualizacji, ok. 3-5 minut przebiegu `verify` na każdy push/PR (limit minut GitHub Actions dla repozytoriów prywatnych) i dodatkowe minuty `deploy`/`smoke` na `main`. Zmienne Production pobierane są do maszyny CI tylko w zadaniu `deploy` na `main` (nie w PR). Migracje nadal wykonuje operator przed scaleniem, bo automatyczna migracja wspólnej bazy z każdego przebiegu byłaby ryzykowna.

### Odpowiedzi na pytania "Do wyjaśnienia" (Lab10)

- **Build a migracja:** build tworzy artefakt kodu (klient Prisma, bundel Next.js) i nie wymaga połączenia z bazą; migracja trwale zmienia wspólny stan bazy. Build można powtarzać i wyrzucać, migracji nie. `migrate deploy` tylko stosuje zapisane, niezastosowane pliki SQL i zapisuje je w `_prisma_migrations`; nie generuje klienta (to robi `prisma generate` w build) i nie porównuje pełnego schematu bazy ze `schema.prisma`, więc ręczne zmiany poza migracjami (drift) nie zostaną wykryte.
- **Nowy deploy a dane:** nowe wdrożenie podmienia tylko kod i konfigurację funkcji; dane w Neon (konta, sesje, koszyki, zamówienia, katalog) pozostają, dlatego koszyk przetrwa wdrożenie, a seed nie jest powtarzany.
- **Wspólna baza Preview i Production:** kod z gałęzi lub PR mógłby wykonać migrację albo zapis niezgodny z wydaniem Production, nadpisać dane użytkowników lub zmienić schemat, którego Production jeszcze nie obsługuje; dlatego Preview nie ma dostępu do bazy Production.
- **Rollback kodu a schemat:** rollback przełącza ruch na stary artefakt, ale baza zostaje w nowym schemacie (migracje nie mają automatycznego cofania). Stary kod musi być zgodny z nowym schematem albo potrzebna jest osobna, przygotowana migracja naprawcza i kopia danych.
- **Utrata autoryzacji w chmurze:** testy integracyjne sprawdzają, że akcje bez sesji, z fałszywym, wygasłym lub unieważnionym cookie oraz z identyfikatorem cudzej pozycji są odrzucane bez zmiany danych; uruchamiane w CI na każdym PR wykrywają regresję przed publikacją. Na wdrożeniu te same przypadki powtarza odbiór (tabela 7.1), bo w chmurze mogą zawieść konfiguracja (`BETTER_AUTH_URL`, cookie `Secure`, callback), a nie tylko kod.

### Ograniczenia Lab10

- Neon Free usypia compute; pierwsze żądanie po bezczynności trwa dłużej, a limity planu mogą się zmienić (sprawdzać w Neon Console).
- Wersja serwera różni się między środowiskami: Neon PostgreSQL 18.7, lokalny Docker i CI PostgreSQL 17 (schemat i migracje są zgodne z obiema wersjami).
- Preview wyłączone; brak odrębnego środowiska testowego w chmurze (rozszerzenie nie zostało wykonane).
- Migracje są czynnością operatora przed scaleniem PR; CI/CD publikuje kod, ale nie zmienia schematu bazy.
- Lokalna weryfikacja wykonana na Node.js v26.13.1; CI i Vercel używają Node 24.x.
- Wyniki odbioru, adres, link do PR i SHA uzupełnia operator po wdrożeniu (operacje na kontach Vercel, Neon i GitHub nie były wykonywane w ramach przygotowania kodu).
- Wykonane rozszerzenie Lab10: automatyczne CI/CD. Pozostałe (środowisko testowe, test przeglądarkowy, backup/restore, pomiar wydajności) nie zostały wykonane.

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

`migrate dev` (`npm run db:migrate`) służy do przygotowania lokalnej bazy podczas pracy nad schematem: porównuje schemat z historią, tworzy nową migrację (`--create-only` pozwala ją uzupełnić własnym SQL przed zastosowaniem), używa bazy cieniowej i może zaproponować reset. `migrate deploy` stosuje wyłącznie zapisane migracje, niczego nie generuje i nie resetuje; tak odtwarza się schemat na czystej bazie (CI, produkcja, testy). Klient Prisma jest generowany (`generated/prisma`, poza repozytorium) poleceniem `npm run db:generate`; `prisma generate` wymaga zmiennej `DATABASE_URL`, bo `prisma.config.ts` używa `env('DATABASE_URL')`, ale nie łączy się z bazą.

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

`prisma/seed.ts` (`npm run db:seed` = `prisma db seed`, migracja go nie uruchamia): waliduje cały plik `prisma/data/products.json` (te same walidatory co w aplikacji, w tym duplikaty ID i kodów) przed jakimkolwiek zapisem, potem w jednej transakcji wykonuje `upsert` 4 kategorii (po `code`) i 100 produktów (po `id`), wyliczając `nameSortKey` wspólną funkcją. Od Lab09 seed nie tworzy ani nie zmienia użytkowników, kont, sesji i koszyków (konto demonstracyjne z Lab08 zostało usunięte z seeda; stary rekord `demo-user-0001` z bazy deweloperskiej usunięto jednorazowo poleceniem SQL). Seed aktualizuje wszystkie pola rekordów katalogu (także stan magazynowy, więc ponowny seed cofa zmianę `set-amount`), nie kasuje tabel i nie rusza innych rekordów. Przy błędzie kończy się kodem 1, transakcja się wycofuje, a klient jest zamykany w `finally`. Powtarzalność oznacza, że ten sam zestaw wejściowy zawsze daje ten sam stan bazy, bez względu na liczbę uruchomień.

Wynik porównania przed/po drugim seedzie (baza lokalna): przed seedem 0 kategorii i 0 produktów; po pierwszym i po drugim 4 kategorie, 100 produktów, suma stanów 4723, ten sam skrót `md5` kolumn `id, code, name, nameSortKey, price, amount, date, categoryId` (`10551bcb5f0c4d57e67f18c8851470f5`); produkt 1 (`alfa`, 95 szt., `2026-11-28T15:14:28.305Z`), 7 i 25 (stan 0) bez zmian.

### Repozytorium, kolejność i polityka renderowania

- Kontrakt `ProductRepository` (`getProducts`, `getProductById`) jest taki sam jak w Lab07 i zostaje w `app/lib/product-types.ts`. Implementacja Prisma: `app/lib/prisma-product-repository.ts` (bez `server-only`, testowalna na własnym kliencie); `app/lib/products.ts` (`server-only`) podpina ją pod współdzielonego klienta z `app/lib/db.ts` (jedna instancja przez `globalThis`, brak `$disconnect()` per odczyt). Adapter pamięciowy (`tests/support/in-memory-product-repository.ts`) istnieje wyłącznie jako wzorzec do testów zgodności kolejności, nie jako awaryjny odczyt z JSON. Kryterium `limit` (np. trzy polecane produkty) jest wykonywane w bazie (`take`), a nie przez pobranie całego katalogu.
- Kryteria `where`/`orderBy` budowane z zwalidowanych parametrów URL: `type` -> `category.code`, `available` -> `amount > 0`, `unavailable` -> `amount = 0`; `sort=name` -> `[{ nameSortKey: 'asc' }, { id: 'asc' }]`, `sort=newest` -> `[{ date: 'desc' }, { id: 'asc' }]`. Nic nie jest filtrowane w pamięci.
- ID spoza 1..2147483647 jest odrzucane przed zapytaniem (`null`), nieznane ID daje `null`, awaria bazy odrzuca Promise (bez łapania i zamiany na `null`/`[]`).
- **Polityka renderowania:** katalog, szczegóły, `generateMetadata`, strony obrazu, modal i panel `@featured` wywołują `await connection()` z `next/server` przed odczytem bazy, więc są renderowane przy każdym żądaniu (w buildzie oznaczone `ƒ`, nie są prerenderowane i `build` nie wymaga połączenia z bazą). `connection()` jest w stronach, nie w repozytorium (używają go też skrypty i testy poza żądaniem). Nie dodano buforowania poza `React.cache` w obrębie jednego żądania; ograniczeń prerenderowania z rozszerzenia Lab07 nie było.
- **Kolejność sortowania:** `COLLATE "C"` na `nameSortKey` w bazie UTF-8 porównuje bajty UTF-8, czyli to samo co `Buffer.compare` z Lab06. Zbiór testowy z polskimi znakami: `alfa`(1), `ALFA`(2), `Alfa`(5) mają ten sam klucz, więc poprawny wynik algorytmu to `1, 2, 5, 3, 4, 7, 8, 6` (alfa x3, Beta, Zeta, `Ą` i `A`+U+0328 po normalizacji NFC to ten sam klucz, Łącznik); od najnowszych `5, 6, 3, 1, 2, 7, 8, 4` (remisy po `id`, daty różniące się o 1 ms rozróżnione). Wynik porównania adapterów: test integracyjny porównuje adapter Prisma z pamięciowym dla wszystkich 30 kombinacji `type` x `stock` x `sort` na tym zbiorze - wyniki identyczne (rozbieżność z PDF Lab06 dotycząca `1..6` opisana niżej pozostaje aktualna).
- **Zmiana stanu (lokalna demonstracja):** `npm run db:set-amount -- <id> <stan>` (`scripts/set-amount.ts`) waliduje ID i stan (całkowity 0..2147483647), wykonuje `updateMany` i wymaga `count === 1`; nie ma publicznego API ani formularza (autoryzacja dopiero w Lab09).

### Testy

| Polecenie | Zakres |
|---|---|
| `npm run test` | 285 testów jednostkowych w 13 plikach (`tests/unit`: parametry URL, ID, adapter pamięciowy, strona szczegółów z mockiem, walidacja koszyka, sumy, ścieżka powrotu, konfiguracja auth, akcje koszyka, walidacja i akcja zamówień, logi serwera, konfiguracja puli i celu bazy) |
| `npm run test:integration` | 128 testów na bazie `computer_shop_test` (9 plików w `tests/integration`); `globalSetup` sprawdza nazwę bazy (`*_test`, różna od bazy aplikacji), odtwarza ją od zera i stosuje `migrate deploy` |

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

**Konfiguracja CLI, generator i adapter.** `prisma.config.ts` mówi CLI (validate, migrate, seed), gdzie jest schemat, katalog migracji, polecenie seeda i adres bazy. Generator `prisma-client` tworzy typowanego klienta w `generated/prisma` na podstawie schematu. Adapter uruchomieniowy (`PrismaPg`) przekazuje zapytania klienta do sterownika `pg` w czasie działania aplikacji. Typy klienta opisują kształt danych, a nie ich poprawność: dane od użytkownika (URL, formularze) muszą zostać zwalidowane w czasie wykonania, a ostatnią linią obrony są ograniczenia SQL. Brak modułu bazy w przeglądarce potwierdza `import 'server-only'` w `app/lib/db.ts` i `products.ts` (import z komponentu klienta przerwałby build), brak prefiksu `NEXT_PUBLIC_` oraz fakt, że `use client` występuje tylko w `NavLink`, `Modal` i dwóch plikach `error.tsx`.

**Migracja, generowanie klienta, seed.** Migracja zmienia schemat bazy (zapisana w historii, stosowana raz); generowanie klienta tworzy kod TypeScript z schematu i nie dotyka bazy; seed wstawia/aktualizuje dane i jest uruchamiany jawnie. Transakcja importu gwarantuje wszystko albo nic, ale nie sprawdza poprawności wejścia: dlatego cały plik jest walidowany przed otwarciem transakcji (duplikaty, formaty, zakresy), a baza dodatkowo pilnuje ograniczeń.

**Co zostaje kontraktem repozytorium po zmianie adaptera.** Asynchroniczne sygnatury, model domenowy (`type`, cena w groszach, data ISO z ms), kolejność wyników (nazwa/data + `id`), `null` dla nieznanego ID, pusta lista dla braku wyników, odrzucony Promise przy awarii. **Ograniczenia działające także poza aplikacją:** `CHECK`, `UNIQUE`, klucz obcy i `ON DELETE RESTRICT` są w bazie, więc obowiązują też dla `psql`, skryptów i innych klientów (sprawdzone surowym SQL). **Dlaczego poprawny zapis nie gwarantuje, że buforowana strona go pokaże:** zapis zmienia bazę, ale strona zbudowana lub zapisana w pamięci podręcznej nie wie o zmianie, dopóki nie zostanie unieważniona albo wyrenderowana ponownie; dlatego podstawa używa `connection()` i nie buforuje.

### Źródła Lab08

[Prisma ORM 7](https://www.prisma.io/docs/orm/v7), [Config API](https://www.prisma.io/docs/orm/reference/prisma-config-reference), [Seeding](https://www.prisma.io/docs/orm/prisma-migrate/workflows/seeding), [Transactions](https://www.prisma.io/docs/orm/prisma-client/queries/transactions), [Custom SQL in migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/customizing-migrations), [obraz PostgreSQL](https://hub.docker.com/_/postgres), [Compose healthcheck / `--wait`](https://docs.docker.com/compose/how-tos/startup-order/), [`connection`](https://nextjs.org/docs/app/api-reference/functions/connection), [ograniczenia PostgreSQL](https://www.postgresql.org/docs/17/ddl-constraints.html).

## Lab09: uwierzytelnianie i własny koszyk

### Konfiguracja

1. Aplikacja OAuth na GitHubie (Settings, Developer settings, **OAuth Apps**, nie GitHub App): Homepage `http://localhost:3000`, Authorization callback URL `http://localhost:3000/api/auth/callback/github`. Przy zmianie portu lub ścieżki auth oba adresy trzeba dopasować.
2. Zmienne w `.env` (plik jest w `.gitignore`; w repozytorium jest tylko `.env.example` z pustymi wartościami; żadna nie ma prefiksu `NEXT_PUBLIC_`):

| Zmienna | Znaczenie |
|---|---|
| `BETTER_AUTH_SECRET` | losowy sekret, min. 32 znaki (np. `openssl rand -base64 32`); `app/lib/env.ts` odrzuca krótszy |
| `BETTER_AUTH_URL` | bazowy adres aplikacji, lokalnie `http://localhost:3000` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | dane aplikacji OAuth; sekret używany tylko na serwerze |
| `DATABASE_URL` | baza z Lab08 (jeden klient Prisma/`PrismaPg` w `app/lib/db.ts`, bez drugiego klienta dla logowania) |

Brak zmiennej kończy się błędem `Missing required environment variable ...` (`requireEnv`), a nie rzutowaniem typu. Konfiguracja Better Auth jest tworzona leniwie (`getAuth()`), więc `next build` nie wymaga sekretów.

### Konfiguracja auth i modele

- Wspólne opcje: `app/lib/auth-options.ts` (GitHub z zakresem `user:email`, bez uprawnień do repozytoriów; `session.cookieCache.enabled = false`, dzięki czemu każdy odczyt sesji sprawdza aktualny stan bazy; zabezpieczenia `state`, sprawdzanie `Origin` i bezpieczne cookies pozostają domyślne, `disableCSRFCheck` i `disableOriginCheck` nie są ustawiane, co pilnuje test jednostkowy).
- Runtime: `app/lib/auth.ts` (`server-only`, `betterAuth` + `prismaAdapter(getPrisma(), { provider: 'postgresql' })`). W projekcie kod aplikacji leży w `app/`, więc `lib/auth.ts` z instrukcji to `app/lib/auth.ts` (alias `@/app/lib/...`).
- CLI: `auth.ts` w katalogu głównym (`dotenv/config`, te same opcje, bez adaptera i bez `server-only`). Schemat uzyskano poleceniem `npx --no-install auth generate --config auth.ts --adapter prisma --output auth.prisma`, porównano z `prisma/schema.prisma`, scalono i usunięto plik pomocniczy. Migracje stosuje wyłącznie Prisma CLI (`auth migrate` nie jest używane).
- Handler: `app/api/auth/[...all]/route.ts` (`toNextJsHandler`); klient: `app/lib/auth-client.ts` (`createAuthClient` z `better-auth/react`).
- Migracja `prisma/migrations/20261201151013_auth_cart` dodaje tylko tabele `Session` (unikalny `token`, FK do `User` z kaskadą, indeks po `userId`), `Account` (FK z kaskadą, indeks po `userId`) i `Verification` (indeks po `identifier`). `User`, `Cart`, `CartItem` i ich ograniczenia (m.in. `cartitem_quantity_range`) pochodzą z migracji Lab08 (`20261124145843_cart`), której nie edytowano. Nie ma drugiej tabeli użytkowników: `Cart.userId` (tekst) wskazuje `User.id` z Better Auth. Nie użyto `migrate reset`; seed katalogu nie rusza `User`, `Session`, `Account`.
- Wersje: adapter `@better-auth/prisma-adapter@1.7.14` ma własną kopię `@better-auth/core@1.7.29` (peer), a `better-auth@1.7.7` używa `@better-auth/core@1.7.7`; zestaw jest zgodny z instrukcją i przeszedł testy z prawdziwą biblioteką, ale warto o tym pamiętać przy aktualizacji.

### Kontrakt operacji koszyka (Tabela 5.1)

Moduły: `app/lib/cart-repository.ts` (dostęp do danych, `userId` tylko jako wewnętrzny argument), `app/lib/cart-queries.ts` (`getMyCart`), `app/lib/cart-actions.ts` (`'use server'`, Server Actions), `app/lib/cart-validation.ts`, `app/lib/cart-view.ts`. Żadna operacja dostępna z przeglądarki nie przyjmuje ID właściciela, ceny ani sumy; z `FormData` czytane są tylko `productId`, `itemId` i `quantity`.

| Operacja | Zachowanie |
|---|---|
| `getMyCart()` | koszyk właściciela z sesji; brak rekordu = pusty widok i suma 0; brak sesji = stan `unauthenticated`; awaria bazy jest propagowana (widok błędu `app/basket/error.tsx`), nie udaje pustego koszyka |
| `addProductAction` (`addProduct`) | +1 sztuka; istniejąca pozycja zwiększa ilość; koszyk powstaje dopiero przy pierwszym udanym zapisie |
| `setQuantityAction` (`setQuantity`) | ustawia ilość 1..99, nie większą niż aktualny stan, wyłącznie we własnej pozycji; zero jest błędem (usuwanie to osobna operacja) |
| `removeItemAction` (`removeItem`) | usuwa wyłącznie własną pozycję |

Wynik to zamknięty kontrakt `{ ok: true, quantity } | { ok: false, code, message, field? }` z kodami `UNAUTHENTICATED`, `INVALID_INPUT`, `NOT_FOUND`, `OUT_OF_STOCK`, `LIMIT_REACHED`, `INTERNAL`. Błędy oczekiwane są zwykłym wynikiem, nieoczekiwane wyjątki są logowane po stronie serwera i zamieniane na `INTERNAL` bez treści błędu ORM. Po sukcesie `revalidatePath('/basket')`; w akcjach nie ma `redirect` w bloku `try/catch`.

**Polityka ilości.** Ilość to `Int` 1..99 (`CHECK`) i nie więcej niż `Product.amount` w chwili operacji. Walidacja: `Number.isSafeInteger`, ID produktu z zakresu `1..2147483647` (jak w Lab06), ID pozycji z zakresu `Int` (`CartItem.id`). Nie można dodać produktu niedostępnego. Koszyk nie rezerwuje towaru i nie zmienia `Product.amount`. Po spadku stanu istniejąca pozycja zostaje, widok pokazuje komunikat (`overStock`, `unavailable`), a użytkownik może ją zmniejszyć albo usunąć. Cena jednostkowa i sumy liczone są na serwerze z aktualnych cen (całkowite grosze; wartości pozycji i suma przez `BigInt` z kontrolą `Number.isSafeInteger`, a przekroczenie zakresu to błąd, nie zaokrąglenie); złote formatuje dopiero UI.

**Atomowość `addProduct`.** W jednej transakcji: `INSERT ... ON CONFLICT ("userId") DO UPDATE ... RETURNING id` tworzy koszyk lub zwraca istniejący (blokada wiersza koszyka serializuje równoległe dodania tego samego użytkownika; zwykły `upsert` Prisma w teście wyścigu rzucał `P2002`), następnie jedno zapytanie `INSERT ... SELECT ... WHERE amount >= 1 ON CONFLICT ("cartId","productId") DO UPDATE SET quantity = quantity + 1 WHERE quantity + 1 <= LEAST(99, amount)`. Zero zwróconych wierszy oznacza odmowę (limit, stan, brak produktu), a transakcja jest wtedy wycofywana, więc odrzucone dodanie nie zostawia pustego koszyka. `setQuantity` i `removeItem` to pojedyncze `updateMany`/`deleteMany` z warunkiem `id` i `cart.userId` jednocześnie, bez osobnego sprawdzenia właściciela.

### Sesja i kontrola dostępu

- **Miejsce ustalające właściciela z sesji:** `getCurrentSession()` i `getCurrentUserId()` w [`app/lib/session.ts`](app/lib/session.ts) (odczyt `auth.api.getSession({ headers: await headers() })` przy każdym żądaniu, nie przy imporcie modułu). Używają ich `runForCurrentUser` w [`app/lib/cart-actions.ts`](app/lib/cart-actions.ts) (mutacje) i `getMyCart` w [`app/lib/cart-queries.ts`](app/lib/cart-queries.ts) (odczyt). Dalej `userId` trafia wyłącznie do warunków `where: { cart: { userId } }` w [`app/lib/cart-repository.ts`](app/lib/cart-repository.ts).
- Cudze i nieistniejące `itemId` dają ten sam wynik `NOT_FOUND`; odczyt rozróżniający stan jest zawsze zawężony do właściciela, więc nie ujawnia cudzych danych.
- Moduły danych mają `server-only`; mutacje są w osobnym module `'use server'`, a komponenty klienckie (`AddToCartButton`, `CartLineRow`) importują tylko akcje. Brak `getAllUsersWithCarts` i `transferCart`; `proxy.ts` nie jest używany (nie zastępuje kontroli w funkcjach). Nie ma globalnego stanu bieżącego użytkownika ani wspólnego cache prywatnych wyników; do klienta trafiają tylko pola widoku (bez tokenów OAuth, tokenu sesji i rekordów auth).
- Ochrona mutacji: Server Actions wymagają `POST` i mają wbudowane porównanie `Origin` z hostem w Next.js; dodatkowo każda akcja wymaga ważnej sesji z bazy. Ukryty przycisk nie jest zabezpieczeniem: dla `amount = 0` przycisku nie ma, ale serwer i tak odmawia.
- Powrót po logowaniu: `safeReturnPath` (`app/lib/return-path.ts`) przepuszcza tylko znane ścieżki aplikacji (`/basket`, `/about`, `/order-history`, `/product-list`, `/product-list/<id>`), domyślnie `/basket`; zewnętrzne URL-e są odrzucane.
- Interfejs: nawigacja (`AuthNav`, komponent serwerowy w `Suspense`) pokazuje przycisk logowania albo nazwę użytkownika i wylogowanie na podstawie sesji serwera; `SignInButton` używa `authClient.signIn.social({ provider: 'github' })`, `SignOutButton` używa `authClient.signOut()` i `router.refresh()`. Wylogowanie unieważnia sesję, ale nie usuwa koszyka; ponowne zalogowanie tego samego użytkownika przywraca jego koszyk. Przycisk checkoutu na `/basket` jest nieaktywny dla pustego koszyka i pozycji ponad stan (opis w sekcji rozszerzeń).

### Testy Lab09

| Polecenie | Wynik |
|---|---|
| `npm run lint`, `npx tsc --noEmit` | bez błędów |
| `npm test` | 259 testów w 11 plikach (stan Lab09; w Lab10: 285 w 13) |
| `npm run test:integration` | 128 testów w 12 plikach (baza `computer_shop_test`) |
| `npm run build` | OK; wszystkie trasy jako dynamiczne (`ƒ`), w tym `/api/auth/[...all]` |

Najważniejsze testy:
- **Walidacja** (`tests/unit/cart-validation.test.ts`): zero, wartość ujemna, ułamek, `1e3`, spacje, 100, `NaN`, tekst i ID spoza zakresu.
- **Akcje** (`tests/unit/cart-actions.test.ts`, mock sesji i repozytorium): bez sesji brak wywołania repozytorium i cache; `userId` zawsze z sesji mimo pól `userId`, `price`, `total`, `cartId` w formularzu; awarie jako kontrolowany wynik; `revalidatePath` tylko po sukcesie.
- **Repozytorium A/B** (`tests/integration/cart-repository.test.ts`): dwa fikcyjne konta, podmiana `itemId` na pozycję B (odmowa identyczna jak dla nieistniejącego ID, wiersze B bez zmian), brak duplikatów, limity 99 i stanu, cena z serwera po zmianie `Product.price`, korekta po spadku stanu.
- **Współbieżność** (`tests/integration/cart-concurrency.test.ts`): dwa równoległe dodania daje +2; przy jednej wolnej sztuce dokładnie jedno powodzenie (15 powtórzeń); 98 + 2 równoległe = 99 i jedno powodzenie; wyścig tworzenia koszyka nowego użytkownika = jeden koszyk i jedna pozycja; 10 równoległych dodań przy stanie 3 = dokładnie 3 sukcesy; dwóch różnych użytkowników może dodać ostatnią sztukę (brak rezerwacji).
- **Sesja** (`tests/integration/auth-session.test.ts`): prawdziwy Better Auth na bazie testowej; sesje A i B powstają przez publiczne API biblioteki w instancji istniejącej tylko w teście (nie ma żadnej trasy ani flagi omijającej logowanie w aplikacji). Sprawdzono: poprawne cookie daje `user.id` właściciela, brak cookie, fałszywe cookie, zmieniony podpis i token bez podpisu nie dają sesji, sesja usunięta z bazy i wygasła jest odrzucana od razu (cookieCache wyłączony), wylogowanie nie dotyka sesji drugiego użytkownika; akcje z cookie A i `itemId` z koszyka B są odrzucane, bez sesji, z fałszywym cookie i po unieważnieniu sesji mutacje są odrzucane bez zmiany danych (porównanie stanu tabel przed i po).
- **SQL z pominięciem walidatora** (`tests/integration/cart.test.ts`): ilość 0, -1 i 100 odrzucona przez `CHECK`, 1 i 99 przyjęta, unikalna para, kaskady (usunięcie użytkownika usuwa koszyk, sesje i konta tylko jego), `RESTRICT` na produkcie, unikalny `Session.token`.
- Migracje i seed (`migrations.test.ts`, `seed.test.ts`): nowe tabele i ograniczenia na pustej bazie; seed nie tworzy i nie kasuje użytkowników, kont, sesji ani koszyków.

Sprawdzenie na wersji produkcyjnej (`next start`, zmienne atrapy, bez prawdziwego logowania): `/`, `/about`, `/product-list` (100 produktów, 98 przycisków "Dodaj do koszyka"), filtry w adresie, `/product-list/1`, `/product-list/1/image` zwracają 200, a `/product-list/abc` i `/product-list/99999` 404 jak w Lab07; `/basket` bez sesji pokazuje widok z przyciskiem logowania; `/api/auth/get-session` bez cookie zwraca `null`; żądanie `sign-in/social` z poprawnym `Origin` zwraca adres `github.com` z `state`, zakresem `read:user user:email` (powtórzony `user:email` pochodzi z domyślnych zakresów biblioteki i naszej konfiguracji) i `redirect_uri` równym adresowi callbacku.

### Scenariusze odbioru (Tabela 8.1): procedura ręczna

Wymaga dwóch rzeczywistych kont GitHub w osobnych profilach przeglądarki, wersji produkcyjnej (`npm run build`, `npm run start`) i obserwacji bazy (Prisma Studio lub `psql`), nie tylko komunikatów UI. Wyniki ręcznej próby A/B z prawdziwym OAuth (logowanie, A na danych B, wygasła i unieważniona sesja, restart, awaria bazy) nie zostały jeszcze zapisane w tym pliku; zautomatyzowane odpowiedniki są w tabeli testów powyżej.

| Scenariusz | Jak sprawdzić |
|---|---|
| Logowanie i pusty koszyk | zaloguj się jako A; w `Session` i `Account` pojawiają się wiersze, w `Cart` brak rekordu, `/basket` pokazuje pusty koszyk i sumę 0,00 zł |
| Dodanie, ilość i usunięcie | dodaj z katalogu i ze szczegółów, zmień ilość, usuń; w `CartItem` jeden wiersz na produkt, suma zgodna z cenami z `Product` |
| Błędne dane | ilość 0, -1, 1.5, 100, ponad stan; produkt niedostępny; komunikat przy polu, `CartItem` bez zmian |
| Użytkownik A i dane B | w DevTools zmień `itemId` w ukrytym polu formularza (lub zreplikuj żądanie Server Action ze zmienionym `itemId`) i wyślij jako A; odpowiedź "Nie znaleziono...", wiersze B bez zmian |
| Brak i koniec sesji | wyloguj się i powtórz mutację; `DELETE FROM "Session"` oraz `UPDATE "Session" SET "expiresAt" = now() - interval '1 minute'` i ponowna mutacja; wszystko odrzucone, `CartItem` bez zmian |
| Trwałość i awaria | restart aplikacji i `docker compose restart postgres`, ponowne logowanie przywraca koszyk; `docker compose stop postgres` daje widok błędu, nie pusty koszyk |
| Ograniczenie SQL i równoległe dodanie | pokryte testami integracyjnymi (powyżej); ręcznie `UPDATE "CartItem" SET quantity = 100` jest odrzucone przez `cartitem_quantity_range` |

### Odpowiedzi na pytania "Do wyjaśnienia" (Lab09)

**OAuth (rozdz. 3).** Dostawca potwierdza, że użytkownik kontroluje dane konto GitHub i (po zgodzie) udostępnia profil oraz adres e-mail. Sklep musi sam sprawdzić swoje reguły: czy sesja jest ważna i aktualna w bazie, kim jest właściciel danych i czy ma prawo do danego rekordu. Identyfikator konta GitHub (`Account.accountId`) identyfikuje konto u dostawcy; `User.id` to identyfikator użytkownika w naszej bazie, do którego przypięty jest koszyk; token sesji (`Session.token`, w cookie z podpisem) jest sekretem pojedynczego logowania i można go unieważnić bez zmiany użytkownika. Poprawny callback dowodzi tylko, że logowanie się udało; nie mówi nic o tym, do którego koszyka i jakiej operacji żądanie ma dostęp, więc każdą operację trzeba autoryzować osobno.

**Koszyk (rozdz. 5).** Limit w koszyku nie zapewnia dostępności przy zakupie, bo koszyk nie rezerwuje towaru, a stan może się zmienić po dodaniu (ostatnią sztukę może kupić ktoś inny); dopiero transakcyjny checkout (rozszerzenie) sprawdza i zmniejsza stan atomowo. Unikalna para `(cartId, productId)` zapobiega duplikatom pozycji w obrębie koszyka, ale nie mówi, czyj to koszyk; własność wymusza warunek `cart.userId` w każdej operacji. Cena z przeglądarki nie jest wiarygodna, bo klient może ją dowolnie zmienić; cena i sumy pochodzą z bazy.

**Sesja (rozdz. 6).** `'use server'` tylko udostępnia funkcję jako publiczny punkt wejścia (POST), nie sprawdza, kto go wywołuje; autoryzację trzeba wykonać w środku. Użytkownik może wywołać akcję mimo ukrytego przycisku, wysyłając własne żądanie (DevTools, `curl`, powtórzenie żądania Server Action) z dowolnymi danymi. Przy podmianie `itemId` na pozycję innej osoby warunek `id AND cart.userId = session.user.id` nie znajdzie wiersza i operacja skończy się `NOT_FOUND` bez zmiany danych, tak samo jak dla nieistniejącego ID.

### Źródła Lab09

[Better Auth: instalacja](https://www.better-auth.com/docs/installation), [adapter Prisma](https://www.better-auth.com/docs/adapters/prisma), [integracja z Next.js](https://www.better-auth.com/docs/integrations/next), [GitHub](https://www.better-auth.com/docs/authentication/github), [CLI](https://www.better-auth.com/docs/concepts/cli), [model danych](https://www.better-auth.com/docs/concepts/database), [sesje](https://www.better-auth.com/docs/concepts/session-management), [zabezpieczenia](https://www.better-auth.com/docs/reference/security), [wydanie 1.7.7](https://github.com/better-auth/better-auth/releases), [rejestracja OAuth App](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app), [uwierzytelnianie i autoryzacja w Next.js](https://nextjs.org/docs/app/guides/authentication), [`use server`](https://react.dev/reference/rsc/use-server), [`revalidatePath`](https://nextjs.org/docs/app/api-reference/functions/revalidatePath), [relacje Prisma](https://www.prisma.io/docs/orm/prisma-schema/data-model/relations), [transakcje Prisma](https://www.prisma.io/docs/orm/prisma-client/queries/transactions), [`INSERT ... ON CONFLICT`](https://www.postgresql.org/docs/17/sql-insert.html), [ograniczenia PostgreSQL](https://www.postgresql.org/docs/17/ddl-constraints.html).

### Rozszerzenia Lab09: checkout transakcyjny i historia użytkownika

Migracja `20261201154628_checkout_history` (po `auth_cart`, wcześniejszych migracji nie edytowano; `CHECK` dopisane w SQL przed zastosowaniem).

| Model / pole | Typ w bazie | Uwagi |
|---|---|---|
| `Order.number` | `text`, UNIQUE, `CHECK (number ~ '^ZAM-[0-9]{8,}$')` | numer `ZAM-` + identyfikator z sekwencji uzupełniony zerami, nadawany w tym samym `INSERT` (`nextval`), więc bez kolizji i ponowień |
| `Order.requestKey` | `text`, `CHECK (char_length BETWEEN 8 AND 64)`, UNIQUE `(userId, requestKey)` | klucz idempotencji; unikalny w obrębie użytkownika |
| `Order.userId` | FK -> `User.id` `ON DELETE RESTRICT` | historii nie kasuje usunięcie konta; użytkownika z zamówieniami trzeba zarchiwizować, a nie usunąć |
| `Order.total` | `bigint`, `CHECK (total >= 0)` | suma w groszach poza zakresem `Int` (do 99 szt. produktu po 2 147 483 647 gr przekracza 32 bity); do JS przez `toSafeNumber` |
| `Order.itemCount` | `integer`, `CHECK (itemCount > 0)` | |
| `OrderItem.orderId` | FK -> `Order.id` `ON DELETE CASCADE` | |
| `OrderItem.productId` | `integer` NULL, FK -> `Product.id` `ON DELETE SET NULL` | produkt można usunąć, pozycja zostaje ze snapshotem |
| `OrderItem.productCode`, `productName` | `text`, `CHECK (btrim <> '')` | snapshot kodu i nazwy |
| `OrderItem.unitPrice` | `integer`, `CHECK (>= 0)` | cena jednostkowa w groszach z chwili zakupu |
| `OrderItem.quantity` | `integer`, `CHECK (BETWEEN 1 AND 99)` | |
| `OrderItem.lineTotal` | `bigint`, `CHECK (lineTotal = unitPrice * quantity)` | baza pilnuje spójności wartości pozycji |
| `(orderId, productId)` | UNIQUE | brak duplikatu produktu w zamówieniu |

Suma zamówienia musi równać się sumie pozycji, ale `CHECK` nie czyta innych tabel; zgodność zapewnia transakcja i sprawdza ją test integracyjny.

**Checkout** (`checkout(userId, requestKey)` w [`app/lib/order-repository.ts`](app/lib/order-repository.ts), Server Action `checkoutAction` w [`app/lib/order-actions.ts`](app/lib/order-actions.ts)). Z formularza przychodzi wyłącznie `requestKey`; właściciel pochodzi z `getCurrentUserId()`, a ceny, ilości i sumy z bazy. Jedna transakcja (`READ COMMITTED` z blokadami wierszy):

1. `SELECT ... FROM "Cart" WHERE "userId" = $1 FOR UPDATE`: blokada koszyka właściciela. Serializuje równoległe checkouty tego samego użytkownika oraz `addProduct`, który też modyfikuje wiersz koszyka.
2. Jeśli zamówienie z tym `(userId, requestKey)` już istnieje, zwracane jest ono (`replayed: true`), bez żadnej zmiany. Sprawdzenie następuje po blokadzie, więc równoległe powtórzenia widzą wynik pierwszego.
3. Pozycje koszyka `ORDER BY productId FOR UPDATE` (blokada przeciw `setQuantity` i `removeItem`). Stała kolejność produktów zapobiega zakleszczeniom przy zakupach o wspólnych produktach.
4. Dla każdej pozycji `UPDATE "Product" SET amount = amount - q WHERE id = $ AND amount >= q RETURNING price, code, name`. Warunkowe zmniejszenie jest atomowe, a snapshot (cena, kod, nazwa) pochodzi z tego samego, zablokowanego wiersza. Przy `0` zmienionych wierszy cała transakcja jest wycofywana (`OUT_OF_STOCK`, bez częściowych zmian).
5. `INSERT INTO "Order" ... ON CONFLICT ("userId", "requestKey") DO NOTHING RETURNING` (zabezpieczenie przed wyścigiem klucza), pozycje przez `createMany`, a potem usunięcie pozycji koszyka. Sam wiersz koszyka zostaje.

Wyniki kontrolowane: `EMPTY_CART`, `OUT_OF_STOCK` (z `productId`), sukces z przekierowaniem do `/order-history`; błędy bazy trafiają do logu i zwracają `INTERNAL` bez surowego komunikatu. Redirect jest wywoływany poza `try`/`catch`. Klucz generuje serwer przy renderze `/basket` (`randomUUID()`), więc ponowne wysłanie tego samego formularza (dwuklik, powtórzenie żądania) nie tworzy drugiego zamówienia; nowy render daje nowy klucz. Odrzucone zamówienie nie zużywa klucza (transakcja jest wycofywana).

**Dwa zakupy ostatniej sztuki:** drugi `UPDATE` czeka na blokadę wiersza produktu, po zatwierdzeniu pierwszej transakcji ponownie ocenia `amount >= q`, nie spełnia go i kończy się odrzuceniem; zamówienie i koszyk przegranego pozostają niezmienione. Platność nie jest realizowana.

**Historia użytkownika** (`/order-history`, `/order-history/[id]`, [`app/lib/order-queries.ts`](app/lib/order-queries.ts)): `listOrders` i `getOrder` filtrują po `userId` z sesji (`where: { id, userId }`), więc cudze i nieistniejące zamówienie dają ten sam `not-found`. Lista jest stronicowana (10 na stronę, `?page=`, niepoprawny numer to 404) i posortowana od najnowszego. Wartości pochodzą z kolumn zamówienia i snapshotu pozycji, a nie z `Product`, więc zmiana ceny lub nazwy, a także usunięcie produktu (`SetNull`) nie zmieniają historii. Bez sesji widok pokazuje przycisk logowania.

Testy:
- `tests/integration/order-repository.test.ts`: snapshot, suma w `bigint`, pusty koszyk, brak stanu (stan i koszyk bez zmian), cena z chwili zakupu, idempotencja (powtórka, nowa zawartość koszyka, klucz per użytkownik, klucz nie jest zużywany przy odrzuceniu), historia (tylko własne, kolejność, strony, podmiana `id` na zamówienie B, niezmienność po zmianie ceny/nazwy i po usunięciu produktu), ograniczenia SQL z pominięciem walidatora (numer, klucz, ujemne wartości, ilość 0 i 100, niespójna wartość pozycji, puste snapshoty, duplikaty, `RESTRICT` użytkownika, kaskada pozycji).
- `tests/integration/order-concurrency.test.ts`: dwóch kupujących ostatnią sztukę (12 powtórzeń: dokładnie jedno zamówienie, stan `0`), sześciu kupujących po 2 sztuki ze stanem 5 (dokładnie dwa zamówienia), przeciwna kolejność produktów (10 powtórzeń bez zakleszczeń), pięć równoległych powtórzeń tego samego klucza (jedno zamówienie, jedno zmniejszenie stanu), różne klucze dla tego samego koszyka, `setQuantity` i `addProduct` równolegle z checkoutem (ilość w zamówieniu zgodna ze zmniejszeniem stanu).
- `tests/integration/order-session.test.ts` (prawdziwy Better Auth): checkout i odczyt historii z cookie A, ignorowanie `userId` z formularza, bez sesji, z fałszywym cookie, po unieważnieniu i wygaśnięciu sesji, niepoprawny klucz, awaria bazy (`INTERNAL`), podmiana `id` zamówienia B, powrót po ponownym zalogowaniu.
- Testy jednostkowe: `tests/unit/order-validation.test.ts` i `tests/unit/order-actions.test.ts`.

### Ograniczenia Lab09

- Logowanie tylko przez GitHub (bez e-maila i hasła); błąd OAuth obsługuje domyślna strona Better Auth.
- Nawigacja czyta sesję na serwerze, więc wszystkie strony oparte na layoucie (także `/`, `/about`) są renderowane dynamicznie (`ƒ`), a nie statycznie; zachowanie publicznego katalogu się nie zmieniło.
- Brak automatycznych testów e2e z prawdziwym przepływem OAuth (callback GitHuba); sesje w testach powstają przez API biblioteki z logowaniem e-mail istniejącym tylko w teście.
- Koszyk nie rezerwuje towaru; stan może się zmienić po dodaniu, a dostępność jest sprawdzana dopiero w checkoucie (sekcja rozszerzeń). Płatności nie ma, a zamówienia nie można anulować ani zwrócić do koszyka.
- Klucz idempotencji pochodzi z renderu `/basket`; nieaktualna karta z kluczem użytego już zamówienia zwróci to zamówienie zamiast kupić nową zawartość koszyka. Konto z zamówieniami nie może zostać usunięte (`RESTRICT`).
- Brak własnego limitowania żądań do akcji koszyka (poza domyślnymi mechanizmami Better Auth dla jego endpointów) i brak `proxy.ts`.
- Cookies sesji nie mają flagi `Secure` przy `http://localhost`; w produkcyjnym HTTPS biblioteka ustawia je jako bezpieczne.
- Lokalnie użyto Node.js v26.13.1, a nie 24 LTS; instalacja skryptów `prisma`, `@prisma/engines` i `esbuild` jest blokowana przez npm 11 (CLI działa bez nich).
- Rozszerzenia z rozdziału 10: wykonane checkout transakcyjny i historia użytkownika; sesje na wielu urządzeniach i pogłębiony zapis współbieżny (`setQuantity`/`removeItem`) nie zostały wykonane (test równoległego `addProduct` z części podstawowej i testy współbieżności checkoutu są wykonane).
- PR `lab09` do `main` nie został utworzony (brak GitHuba po stronie narzędzi); gałąź lokalna `lab09` zawiera commity.

## Trasy i kontrakt URL

| URL | Zachowanie |
|---|---|
| `/` | Strona główna |
| `/product-list` | Katalog z filtrami i sortowaniem (dynamiczny, `searchParams`) |
| `/product-list/[id]` | Szczegóły produktu (dynamiczny); błędne/nieznane id -> widok braku produktu |
| `/product-list/[id]/image` | Pełna strona z powiększonym obrazem (wejście bezpośrednie, odświeżenie); z poziomu katalogu i szczegółów ta sama trasa otwiera się jako modal |
| `/basket` | Własny koszyk zalogowanego użytkownika (dynamiczny); bez sesji czytelny widok z przyciskiem logowania |
| `/order-history` | Własne zamówienia zalogowanego użytkownika (10 na stronę, `?page=N`); bez sesji przycisk logowania; niepoprawny `page` to 404 |
| `/order-history/<id>` | Szczegóły własnego zamówienia ze snapshotem pozycji; cudze, nieistniejące i niepoprawne `id` to 404 |
| `/api/auth/[...all]` | Endpointy Better Auth (logowanie GitHub, callback, sesja, wylogowanie) |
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
  lib/db.ts, prisma-product-repository.ts
  lib/auth-options.ts, auth.ts, auth-client.ts, session.ts, env.ts   # Better Auth, sesja serwerowa, zmienne
  lib/cart-repository.ts, cart-queries.ts, cart-actions.ts, cart-store.ts   # koszyk: dane, odczyt, Server Actions
  lib/cart-validation.ts, cart-view.ts, cart-types.ts, return-path.ts       # walidacja, sumy, typy, ścieżka powrotu
  api/auth/[...all]/route.ts        # handler Better Auth
  lib/order-repository.ts, order-queries.ts, order-actions.ts, order-store.ts   # checkout, historia, Server Action
  lib/order-validation.ts, order-types.ts, money.ts                             # klucz, ID, strony, sumy w bigint
  basket/page.tsx, error.tsx        # własny koszyk
  order-history/page.tsx, [id]/page.tsx, error.tsx, not-found.tsx   # historia zamówień
  components/CheckoutForm.tsx
  components/AuthNav.tsx, SignInButton.tsx, SignOutButton.tsx   # nawigacja z sesją
  components/AddToCartButton.tsx, CartLineRow.tsx, SubmitButton.tsx
  lib/product-types.ts, product-validation.ts, name-sort-key.ts   # typy, walidatory, klucz nazwy
prisma/                             # schema.prisma, migrations/ (z wlasnym SQL), seed.ts
prisma/data/products.json           # dane wejściowe seeda i testów
auth.ts                             # konfiguracja Better Auth dla CLI (auth generate)
scripts/set-amount.ts, generate-products.js   # zmiana stanu produktu; generator danych
scripts/db-check.ts, db-target.ts, grant-runtime-role.sql   # kontrola celu i stanu bazy; prawa roli runtime
.github/workflows/ci.yml            # CI/CD: verify (lint, typecheck, testy, build), deploy na Vercel, smoke
vercel.json, .nvmrc                 # instalacja, budowanie i region Vercel; Node 24
tests/unit/                         # testy jednostkowe (npm test)
tests/integration/                  # testy na bazie *_test
tests/support/                      # adapter pamięciowy i atrapa server-only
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

Testy Lab07 (obecnie w `tests/unit`, Vitest; dalsze testy opisano w sekcjach Lab08 i Lab09) obejmują scenariusze z polecenia:

- `catalog-params.test.ts` - interpretacja parametrów: poprawna kombinacja, brak wartości, nieznana wartość, pusty tekst, powtórzony klucz,
- `product-id.test.ts` - walidacja identyfikatora (poprawne `1`, `25`, `2147483647`; błędne `abc`, `12abc`, `0`, `-1`, `01`, `2147483648`, `9007199254740993`),
- `in-memory-product-repository.test.ts` - zapytania repozytorium na zamrożonych (niemutowanych) danych: oba sortowania i remisy, fixture z PDF, filtry łącznie, pusty wynik, produkt o stanie zero, `null` dla nieznanego id, awaria źródła = odrzucony Promise,
- `product-page.test.ts` - błędne/nieznane id -> `notFound()` (przy błędnym formacie bez odczytu repozytorium); awaria repozytorium w stronie szczegółów i osobno w `generateMetadata` **nie** jest zamieniana na `notFound()`.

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

Sprawdzone ręcznie na `next start` (przeglądarka z protokołem CDP): klik otwiera modal, adres `/product-list/27/image`, katalog (21 pozycji) pozostaje pod spodem, fokus na "Zamknij", przewijanie tła zablokowane; zamknięcie przyciskiem, kliknięciem w tło i zdarzeniem `cancel` przywraca adres katalogu oraz fokus na ikonie obrazu; Wstecz zamyka modal, Dalej otwiera go ponownie; link "Przejdź do strony produktu" przechodzi na `/product-list/27` bez modala (slot pusty), a Wstecz z tej strony wraca do katalogu z otwartym modalem (historia); wejście bezpośrednie na `/product-list/27/image` daje pełną stronę bez `<dialog>`.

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

- **Środowisko:** weryfikacja Lab07 wykonana na Node.js v22.17.1, Lab09 na v26.13.1, a nie na zalecanym 24 LTS (`.nvmrc` deklaruje 24).
- **Zależności:** `npm audit` zgłasza 8 podatności (m.in. w przypiętym `next@16.3.8`); wersje nie są podnoszone zgodnie z zasadami labu.
- **Dane:** czytane z PostgreSQL przy każdym żądaniu (brak pamięci podręcznej między żądaniami; w obrębie żądania działa `cache()`); `products.json` służy tylko seedowi i testom. Jedyna operacja zapisu to lokalny skrypt `db:set-amount`.
- **Katalog:** brak paginacji i wyszukiwania tekstowego; obraz jest linkiem do powiększenia, a nazwa do szczegółów; sztuczne opóźnienie 1 s w katalogu (pokazuje `loading.tsx`) pozostaje i wydłuża każdą zmianę filtrów.
- **Widok braku produktu przy wejściu bezpośredniego:** w Next 16.3.8 HTML zawiera pustą powłokę błędu (status 404, `noindex`), a treść pojawia się po hydracji; treść komunikatu zależy więc od wykonania JavaScriptu po stronie klienta (nie testowano bez JS).
- **Awaria metadanych:** przy awarii `generateMetadata` strumieniowana odpowiedź ma status 200, a użytkownik widzi widok błędu (bez tytułu strony).
- **Koszyk i historia zamówień:** koszyk działa od Lab09 (sekcja "Lab09"), historia zamówień pozostaje placeholderem.
- **Testy:** jednostkowe (parametry, id, zapytania repozytorium, strona i `generateMetadata` z mockiem repozytorium); brak testów e2e/komponentów. Modal, panel i interakcje (Wstecz/Dalej, fokus, `aria-current`) sprawdzone ręcznie w przeglądarce.
- **Klawiatura w modalu:** narzędzie przeglądarkowe nie dostarczało prawdziwych naciśnięć klawiszy do strony, więc Esc sprawdzono przez zdarzenie `cancel`, a pułapki fokusu (Tab) nie testowano - opieramy się na zachowaniu natywnego `<dialog>`. Ekran sprawdzony w wąskim oknie (ok. 444 px).
- **Walidator danych:** `validateProduct`/`validateProducts` nadal działają przy odczycie, ale nie mają już osobnych testów (zakres testów ograniczono do scenariuszy z polecenia).
- **Panel polecanych:** wyjątek w slocie bez użycia danych żądania zatrzymałby `build` (patrz tabela awarii); aktualnie slot czyta dane przy żądaniu przez repozytorium.
- **Rozbieżność w PDF Lab06:** oczekiwanie `1..6` dla fixture nazw jest sprzeczne z opisanym kluczem (patrz wyżej).
- **Rozszerzenia z kroku 8:** wykonane Parallel Routes i modal obrazu; `[...slug]`/`[[...slug]]`, `generateStaticParams` i Tailwind 4 pominięte świadomie.
