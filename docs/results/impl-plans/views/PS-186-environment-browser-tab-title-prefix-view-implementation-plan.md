# PS-186 — plan implementacji widoków

## Zakres i pliki

Zmiana dotyczy tytułu karty (`document.title`) przez istniejący
`BrowserTabTitleService`. Routing, layouty, nagłówki strony, manifest PWA,
Open Graph i `meta description` zostają. Plan API: brak zmian.

Modyfikować:

- `src/app/core/services/browser-tab-title.service.ts` i `.spec.ts`
- `src/environments/environment.ts`, `environment.development.ts`,
  `environment.production.template.ts`
- `.github/workflows/staging-deploy.yml` (oba zapisy
  `environment.production.ts`)
- `.github/workflows/main-deploy.yml` (oba zapisy
  `environment.production.ts`)
- `src/environments/README.md` — dopisać pole `staging`

Nie zmieniać: `src/index.html`, `public/manifest.webmanifest`, wywołań
`setBrandTitle` / `setRecipeTitle` w szczegółach, Gotuj i książce,
specyfikacji stron (mockują serwis), `environment.production.ts` w gicie
(plik jest ignorowany). Nie tworzyć komponentu, trasy ani serwisu API.

## Oznaczenie środowiska

Dodać do obiektu `environment` pole `staging: boolean`.

- `environment.ts` i `environment.development.ts`: `staging: false`
- szablon produkcyjny i oba zapisy w `main-deploy.yml`: `staging: false`
- oba zapisy w `staging-deploy.yml` (jakość i wdrożenie frontendu):
  `staging: true`

Serwis czyta `environment.staging === true`. Brak pola albo `false` oznacza
„nie staging”. Lokalny `environment.production.ts` dewelopera może zostać
bez pola: host lokalny i tak daje „L - ”.

`production: true` i adres bazy nie wybierają przedrostka.

## Rozpoznanie i składanie tytułu

Wydzielić czyste funkcje (ten sam plik serwisu albo sąsiedni
`browser-tab-title-prefix.ts`):

1. Host lokalny: `localhost`, `127.0.0.1`, `::1`, `[::1]` oraz IPv4
   z `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`. Inne hosty, w tym
   `*.local`, `169.254.0.0/16` i IPv6 ULA, nie są lokalne.
2. Kolejność: host lokalny → `'L - '`; inaczej `staging === true` → `'S - '`;
   inaczej `''`.
3. Tytuł = przedrostek + dotychczasowa baza (`BRAND_TITLE` albo przycięta
   nazwa). Przedrostek liczyć raz przy starcie serwisu z
   `window.location.hostname`. Każde `setTitle` składa tytuł od zera z bazy,
   więc kolejne zmiany nie dublują przedrostka.

Konstruktor, `setBrandTitle`, `setRecipeTitle` i reset przy nawigacji
przechodzą przez to składanie. `BRAND_TITLE` zostaje `'PychaŚwiatowa'`.
Pusta albo nieznana nazwa nadal wraca do marki, już z przedrostkiem.
Przycięcie białych znaków bez zmian. Rola nie wchodzi do serwisu.

Hostname w testach: `InjectionToken` z fabryką
`globalThis.location?.hostname ?? ''`, żeby specyfikacja mogła podstawić
host bez ruszania `window.location`.

## Testy Vitest

Dostosować istniejące asercje w `browser-tab-title.service.spec.ts` do
przedrostka przy domyślnym hoście jsdom (`localhost` → „L - ”). Dodać
przypadki z numerami GWT:

- 1: lokalny host, marka → `L - PychaŚwiatowa`
- 2: lokalny host, `setRecipeTitle('Żurek')` i tytuł książki przez tę samą
  metodę → `L - Żurek` / `L - ` + tytuł; stała `BRAND_TITLE` bez przedrostka
- 3: `192.168.1.10`, `10.0.0.2`, `172.16.0.1` → `L - `; host
  `pychaswiatowa.pl` przy `staging: false` → bez przedrostka; lokalny host
  zostaje `L - ` także gdy w teście ustawiono zachowanie jak przy
  `production: true`
- 4: host publiczny i `staging: true` → `S - PychaŚwiatowa`, `S - Żurek`,
  `S - ` + tytuł książki
- 5: host `pychaswiatowa.pl` i `pychaswiatowa.web.app`, `staging: false` →
  dotychczasowy tytuł
- 6: serwis nie zmienia `index.html`; po utworzeniu ustawia tytuł z
  przedrostkiem właściwym dla hosta i flagi
- 7: pusta nazwa → przedrostek + marka; druga zmiana tytułu ma jeden
  przedrostek; przejście szczegół → Gotuj zostawia nazwę z jednym
  przedrostkiem
- 8: serwis nie czyta roli; brak zmian manifestu i meta w tym zakresie

Dopisać testy hostów `127.0.0.1`, `[::1]`, tunelu `localhost` przy
`staging: true` (nadal `L - `) oraz hosta spoza listy bez flagi (bez
przedrostka). Uruchomić specyfikację serwisu, `npm run lint` i
`npm run build`. Bez `deno test` i bez Playwright.

## Scenariusze E2E

Historyjka wyłącza E2E z DoD. Poniżej tylko projekt na później.

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1 | gość | `@smoke` | brak danych; brak usług | — |
| 2 | gość | — | publiczny przepis i książka z API | — |
| 3 | gość | — | lokalny build / IP | ręcznie: telefon i host produkcyjny |
| 4 | gość | — | staging | ręcznie: wymaga wdrożenia stagingu |
| 5 | gość | — | produkcja | ręcznie: wymaga produkcji |
| 6 | gość | — | brak | pierwszy HTML; E2E widzi już aplikację |
| 7 | user | — | przepis z pustą nazwą albo powrót | — |
| 8 | gość / user / premium / admin | — | ten sam widok | — |

Testy Playwright są osobnym artefaktem `/ps-e2e`; nie implementować ich tutaj.

## Czynności ręczne

Po implementacji na `http://localhost:4200` (gość): lista albo strona główna
→ tytuł karty `L - PychaŚwiatowa`; szczegóły i Gotuj → `L - ` + nazwa dania;
publiczna książka → `L - ` + tytuł; `h1` bez przedrostka. Staging i produkcja
na żywo: `NIE_WYKONANO` z powodem, gdy środowiska nie ma; wtedy ocena Vitest.
Oznaczyć `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Staging oznacza wyłącznie `staging: true` w konfiguracji buildu; host
  stagingu (`*.web.app`) sam nie włącza „S - ”.
- Brak `staging` w starym lokalnym `environment.production.ts` = nie staging.
- Lokalność tylko z listy R3/A15; bez `*.local`, link-local i ULA.
- IPv6 loopback akceptować jako `::1` i `[::1]`.
- Przedrostek liczony raz; składanie zawsze od bazy bez przedrostka.
- Specyfikacje stron bez zmian, bo mockują serwis tytułu.
- Historyjka bez zmian: sposób oznaczenia stagingu zostaje w tym planie.

## Historia zmian wymagań

Brak zmian historyjki PS-186.
