# Testy E2E — strategia i plan wdrożenia

Dokument opisuje, jak w PychaŚwiatowa piszemy, uruchamiamy i utrzymujemy testy E2E
(Playwright), oraz co zmieniono w projekcie, żeby można je było pisać stopniowo: zarówno
dla zaległych historyjek, jak i dla nowych. Przewodnik dla piszącego: `e2e/README.md`.
Rejestr pokrycia: `docs/results/e2e/e2e-coverage.md`.

## 1. Stan wyjściowy (analiza dokumentacji i kodu)

| Obszar | Ustalenie | Skutek |
|---|---|---|
| PRD (sekcja 7) | Deklaruje Playwright jako poziom piramidy i listę 14 scenariuszy E2E/manualnych; odsyła do nieistniejącego `docs/testing/` | Wymagania były, wykonania nie |
| Proces (`ps-*`, `next-task`, `ui-improvement`, `project-brief`) | Wszędzie „nie planuj, nie pisz i nie uruchamiaj Playwright” | Proces aktywnie wykluczał E2E |
| Prompty 032/033 | Zakładały `docs/results/e2e-strategy.md` i przykładowy test; plików brak | Nigdy nie domknięte |
| `e2e/` | 3 specy (`login`, `recipe-flags`, `recipe-note`) + fixture logujący jedno konto przez UI; README opisuje nieistniejący `e2e/.env.example` | Szczątkowa baza; `login.spec` nieaktualny (szukał `role=alert`, nagłówka i „witaj”) |
| CI | `main-deploy.yml` i `staging-deploy.yml`: lint, Vitest, build, Deno; zero E2E, choć `github-action.mdc` je zaleca | Brak bramki |
| Hooki | `verify-implementation.ps1` bez Playwright; przeglądarkę przechodzi agent (`cursor-ide-browser`) | Weryfikacja ekranu nie zostawia powtarzalnego testu |
| Środowisko | Lokalny Supabase (54331) z seedami i kontami `simple@`/`premium@`/`admin@`, `ng serve` łączy się właśnie z nim; Edge Functions wymagają `supabase functions serve` | Dobre, tanie środowisko testowe |
| Aplikacja | Baner zgód Clickio i GTM ładowane z `index.html` przykrywają stronę i przechwytują kliknięcia | Trzeba je blokować w testach |

## 2. Decyzje

| Obszar | Decyzja |
|---|---|
| Środowisko | Lokalny Supabase + `ng serve`; staging jako opcjonalny smoke w przyszłości |
| CI | Osobny workflow `e2e.yml`: `@smoke` na PR do `develop`, pełny zestaw nocą i ręcznie |
| Proces nowej historyjki | Planer zapisuje sekcję „Scenariusze E2E” w planie widoków; test powstaje na żądanie: `/ps-e2e PS-{N}` |
| Zaległe | Rejestr pokrycia z priorytetami P0/P1/P2; `/ps-e2e-backlog` bierze kolejną pozycję |
| Dane | Seedy tylko do odczytu; własne dane przez API aplikacji i sprzątanie; osobne konta per rola |
| Usługi zewnętrzne | AI, Stripe, Google OAuth, e-mail zawsze stubowane; strażnik oblewa test przy niezastubowanym wywołaniu |
| Hooki | Osobny `preflight -Stage e2e` i `verify-e2e.ps1` dla `ps-e2e-implementer`; `verify-implementation` bez zmian |
| Przeglądarki | Chromium: projekty `chromium-desktop` i `chromium-mobile` (Pixel 7) |
| Poza zakresem | Testy wizualne `toHaveScreenshot` (różnice Windows/Linux), a11y, wydajność, Firefox/WebKit, żywe płatności |

## 3. Architektura

```
playwright.config.ts          projekty: setup → chromium-desktop, chromium-mobile
e2e/setup/auth.setup.ts       loguje 3 role raz → e2e/.auth/{rola}.json (storageState)
e2e/fixtures/index.ts         test/expect: userPage, premiumPage, adminPage, testData, strażnik
e2e/support/env.ts            konta z .env.local, adresy, ścieżki sesji
e2e/support/api.ts            ApiClient (JWT roli), AdminClient (lokalny service_role), signUpUser
e2e/support/test-data.ts      TestData.createRecipe / createUser + sprzątanie w odwrotnej kolejności
e2e/support/stubs.ts          stubFunction, stubStripe*, stubGoogleOAuthCancel, installExternalGuard
e2e/pages/                    Page Object Model
e2e/specs/{obszar}/           testy; tytuły z tagami @PS-N / @PRD-N, @smoke, @mobile
```

Zasady, które trzymają całość w ryzach:
- **Sesje raz, role równolegle.** Logowanie przez UI tylko w `setup`; testy dostają gotowy `storageState`.
  Dwie role w jednym teście = dwa konteksty (np. odmowa dostępu).
- **Izolacja danych.** Test tworzy to, co zmienia (`testData`); seedy nie są modyfikowane.
  Operacje globalne dla konta (wylogowanie unieważnia wszystkie sesje, zmiana hasła, usunięcie
  konta) wykonuje tylko na koncie tymczasowym (`createUser`).
- **Strażnik usług zewnętrznych.** `POST/PUT /functions/v1/ai/*`, `POST checkout/sessions`,
  `POST billing/subscription/*`, hosty Stripe i autoryzacja Google są blokowane i zgłaszane; stub
  w teście ma pierwszeństwo przed strażnikiem. Baner zgód (Clickio) i analityka są blokowane po cichu.
- **Tagi.** `@PS-N`/`@PRD-N` łączą test z rejestrem (skrypt liczy pokrycie), `@smoke` to krytyczna
  ścieżka (budżet: smoke ≤ 3 min), `@mobile`/`@mobile-only` włączają projekt mobilny.
- **Statusy.** Pominięty test (np. brak konta roli) to `NIE_WYKONANO`, nigdy `PASS`; `test.fixme`
  oznacza błąd produktu z opisem objawu.

## 4. Procesy

**Nowa historyjka.** `/ps-new-feature PS-N` bez zmian etapów (E2E nie jest etapem). Różnice:
`ps-impl-plan` dopisuje w planie widoków sekcję „Scenariusze E2E” (GWT, rola, tagi, dane, stuby,
„ręcznie” z powodem); `ps-implement-view` stabilnie oznacza elementy z tej sekcji i zgłasza zmianę
nazw dostępnych/tras używanych przez page objecty; bramka 3 podpowiada `/ps-e2e PS-N`.

**Testy na żądanie.** `/ps-e2e PS-N` → preflight E2E → `ps-e2e-implementer` (spec, typecheck, uruchomienie,
sprawdzenie negatywne) → hook `verify-e2e.ps1` (typecheck + dotknięte specy, wynik do pliku
`…-verification.md`) → podsumowanie. `/ps-e2e-backlog [PS-N|obszar|P0..P2]` robi to samo dla
pozycji z rejestru.

**Bugfix.** `ps-bugfix` nie pisze E2E, ale gdy bug dotyczy ekranu z istniejącym testem (`@PS-N`),
uruchamia ten spec po naprawie (jeśli środowisko przechodzi preflight).

**Triaż błędów.** `/ps-e2e-triage [zakres | raport | ci]` → lista błędów (`e2e-failures.ps1`) →
`ps-e2e-analyst` (test czy kod) → akceptacja → `Błąd` w Jirze lub komentarz; `test.fixme` z
`e2e-bug: PS-N` dla błędów kodu. Błędy testów (`e2e-test`) `next-task` kieruje do
`ps-e2e-implementer`.

**Review.** `ps-code-review` ocenia pliki `e2e/**` w diffie według tych zasad; nie wymaga E2E.

**CI.** PR do `develop` → `@smoke`; noc i ręcznie → pełny zestaw. Raport HTML i `test-results`
jako artefakty. Wdrożenia (`main-deploy`, `staging-deploy`) nie zależą od E2E, dopóki zestaw nie
jest stabilny (zob. faza 5).

## 5. Zmiany w repozytorium (wykonane)

| Typ | Pliki |
|---|---|
| Konfiguracja | `playwright.config.ts` (projekty, tagi, locale, trace), `e2e/tsconfig.json`, `package.json` (`test:e2e:smoke`, `:mobile`, `:typecheck`, `e2e:install`), `.gitignore` (`/e2e/.auth`) |
| Infrastruktura E2E | `e2e/{fixtures,support,pages,setup}/**`; specy przeniesione do `e2e/specs/**`, `login.spec.ts` przepisany, `recipe-*` oparte o `testData` |
| Skille nowe | `ps-e2e`, `ps-e2e-backlog` |
| Agent nowy | `ps-e2e-implementer` |
| Skille/agenci zmienione | `ps-feature-conventions` (sekcja „Testy E2E”), `ps-impl-plan`, `ps-implement-view`, `ps-implement-api`, `ps-new-feature`, `ps-bugfix`, `ps-code-review`, `next-task`, `ui-improvement`, agent `ps-bugfix-view` |
| Hooki | `preflight.ps1 -Stage e2e`, `verify-e2e.ps1`, `e2e-coverage.ps1`, wpis `subagentStop` w `hooks.json` |
| Reguły | `playwright.mdc` (przepisana), `project.mdc` (struktura) |
| Dokumentacja | ten plik, `e2e-coverage.md`, `e2e/README.md`, `project-brief.md`, `project-prd.md` (sekcja 7), `project-summary.md` (indeks) |
| CI | `.github/workflows/e2e.yml` (nieuruchomiony na GitHubie — zob. ryzyka) |
| Aplikacja | `role="alert"` na komunikacie błędu logowania (`login-form.component.html`) |

## 6. Zaległe testy: kolejność

Rejestr (`e2e-coverage.md`) obejmuje 8 scenariuszy PRD i wszystkie ukończone historyjki z priorytetem.
Rekomendowana kolejność fal (każda to seria `/ps-e2e-backlog`):

1. **Fala A — P0, bezpieczeństwo i przychód:** logowanie/rejestracja (PRD-1), role i `/admin` (PRD-5),
   przepis CRUD (PRD-3), limit planu Free (PS-65), kredyty i gating AI (PRD-6/7, PS-64), cennik i checkout
   ze stubem Stripe (PRD-8, PS-63, PS-66, PS-67).
2. **Fala B — P1:** kolekcje/plan/zakupy (PRD-4, PS-121, PS-166), Explore i filtry (PS-96), warianty
   (PS-109–111), oceny (PS-99), książki kucharskie (PS-144, PS-154), panel admina (PS-130–134, PS-204).
3. **Fala C — P2:** reszta, w miarę dotykania obszarów; nowe historyjki trafiają do rejestru jako `P2/brak`
   po `e2e-coverage.ps1 -Update` i mogą być awansowane.

Zasada kosztu: na jedną historyjkę jeden spec (≤ ~250 linii); jeden `@smoke` na historyjkę P0.

## 7. Plan wdrożenia

| Faza | Zakres | Status |
|---|---|---|
| 1. Fundament | Konfiguracja, setup ról, fixtures, `support/*`, stuby, POM, migracja 3 specy | Wykonana; pilot (logowanie 3 ról, dostęp do `/admin`) przechodzi lokalnie |
| 2. Proces | Skille, agent, hooki, reguły, dokumentacja, rejestr | Wykonana |
| 3. CI | `e2e.yml` | Napisana; **do pierwszego uruchomienia na GitHubie** (poprawki środowiska możliwe) |
| 4. Fala A | P0 z rejestru | Do zlecenia: `/ps-e2e-backlog P0` |
| 5. Bramka jakości | Po 2 tygodniach zielonych nocnych przebiegów: dodać E2E smoke jako wymagany check PR i rozważyć bramkę w `staging-deploy.yml` | Do decyzji |
| 6. Fale B i C | P1, P2 | W miarę potrzeb |
| 7. Opcjonalnie | Smoke na stagingu po wdrożeniu; testy a11y | Poza obecnym zakresem |

Kryterium „gotowe” fali: wszystkie pozycje fali mają status `pokryte`, `ręcznie` albo `nie dotyczy`;
brak `NIE_WYKONANO`; smoke ≤ 3 min; brak niestabilnych (flaky) testów w trzech kolejnych przebiegach.

## 8. Ryzyka i znane problemy

| Ryzyko / znalezisko | Postępowanie |
|---|---|
| **Błąd produktu odkryty przez pilota:** zalogowany `user` wchodzący zimno (bezpośredni adres) na `/admin` ląduje na `/login?returnUrl=%2Fadmin` w układzie gościa zamiast na `/forbidden`; po wcześniejszym wejściu na inną stronę działa poprawnie | Test `fixme` w `auth/login.spec.ts` (`@PRD-5`); do zbadania jako bug (guard `adminRoleMatchGuard` i route matching) |
| Niestabilność przy pełnym, równoległym przebiegu (Edge Functions „na zimno”, wiele workerów) | Dwa workery w CI, `retries: 2`; w razie flaków zmniejszyć `workers` lokalnie, rozgrzać funkcje w preflightcie |
| Wylogowanie globalne unieważnia sesje wspólnych kont | Test wylogowania używa konta tymczasowego |
| Rejestracja kont tymczasowych bez klucza `service_role` zostawia je w lokalnej bazie | Ustaw `E2E_SUPABASE_SERVICE_ROLE_KEY` w `.env.local` (usuwanie kont) |
| Workflow `e2e.yml` niezweryfikowany na GitHubie (seedy przy `supabase start`, czas startu funkcji, atrapy kluczy) | Pierwsze uruchomienie ręcznie (`workflow_dispatch`, zakres `smoke`) i poprawki |
| `.env.example` jest chroniony hookiem `guard-paths.ps1`, więc nowe klucze E2E opisano w `e2e/README.md` zamiast w szablonie | Dopisz `E2E_SUPABASE_SERVICE_ROLE_KEY=` do `.env.example` ręcznie |
| Dryf nazw dostępnych (zmiana etykiety psuje page object) | Implementery zgłaszają takie zmiany; `ps-code-review` sprawdza `e2e/**` w diffie |
| Koszt czasu przebiegu rośnie z liczbą testów | Smoke ≤ 3 min; pełny zestaw nocą; mobilny tylko dla `@mobile` |

## 9. Utrzymanie

- Po każdej serii testów: `e2e-coverage.ps1 -Update` i przegląd rozjazdów.
- Nowa historyjka: wiersz pojawia się po `-Update` jako `P2/brak`; popraw `Obszar` i `Priorytet`.
- Flaki: najpierw lokator i oczekiwanie na stan, potem dane i izolacja; `retries` nie jest lekarstwem.
- Usuwając funkcję z aplikacji, usuń jej test i ustaw wiersz `nie dotyczy`.
- Raz na kwartał: przegląd `@smoke` (czy nadal krytyczne) i czasu przebiegu.
