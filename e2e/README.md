# Testy E2E — PychaŚwiatowa

Testy end-to-end w Playwright (Chromium). Strategia, priorytety i plan wdrożenia:
`docs/results/e2e/e2e-strategy.md`. Rejestr pokrycia: `docs/results/e2e/e2e-coverage.md`.
Reguły dla agentów: `.cursor/rules/playwright.mdc` i `ps-feature-conventions` (sekcja „Testy E2E”).

## Szybki start (lokalnie)

Wymagania: Docker, Supabase CLI, Node (jak w projekcie).

```powershell
npm install
npm run e2e:install                 # raz: pobiera Chromium dla Playwright
supabase start                      # lokalny Supabase (port 54331), migracje i seedy
supabase functions serve            # Edge Functions (osobny terminal; bez tego API zwraca 503)
npm run test:e2e:smoke              # szybki zestaw @smoke (Playwright sam uruchomi `npm start`)
```

Konta ról czytane są z `.env.local` (szablon kluczy: `.env.example`): `TEST_USER_*`,
`TEST_PREMIUM_*`, `TEST_ADMIN_*`. Muszą istnieć w lokalnym Supabase (seedy tworzą
`simple@`, `premium@`, `admin@pychaswiatowa.pl`). Brak konta roli = testy tej roli są
**pominięte** (to `NIE_WYKONANO`, nie sukces).

Opcjonalnie dopisz do `.env.local` (nie do repozytorium):

```
# klucz service_role LOKALNEGO Supabase: supabase status -o env (pole SERVICE_ROLE_KEY)
E2E_SUPABASE_SERVICE_ROLE_KEY=
```

Z kluczem `testData.createUser()` tworzy konta z dowolną rolą i usuwa je po teście; bez
klucza rejestruje konto roli `user` i potwierdza je linkiem z Mailpit (`54334`; konto
zostaje w lokalnej bazie). Narzędzia odmawiają pracy na adresie innym niż
`localhost`/`127.0.0.1`. Lokalny Auth wymaga potwierdzenia e-mail
(`enable_confirmations = true` w `supabase/config.toml`).

Stan środowiska sprawdzisz: `powershell -NoProfile -File .cursor/hooks/preflight.ps1 -Stage e2e`.

## Komendy

| Komenda | Co robi |
|---|---|
| `npm run test:e2e` | Wszystkie testy (desktop + testy `@mobile` na emulacji mobilnej) |
| `npm run test:e2e:smoke` | Tylko `@smoke` na desktopie (to samo uruchamia CI na PR) |
| `npm run test:e2e:mobile` | Tylko testy `@mobile` / `@mobile-only` (Pixel 7 w Chromium) |
| `npm run test:e2e:ui` / `:debug` | Tryb interaktywny / debugger |
| `npm run test:e2e:report` | Raport HTML ostatniego przebiegu |
| `npm run test:e2e:typecheck` | Typecheck `e2e/**` i `playwright.config.ts` |
| `npx playwright test e2e/specs/auth --project=chromium-desktop` | Wybrany katalog lub plik |
| `npx playwright test --grep @PS-95` | Testy jednej historyjki |

Rejestr pokrycia: `powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1` (podsumowanie),
`-Update` (odśwież statusy z tagów), `-Next` (co dalej), `-Id PS-95` (szczegóły wiersza).

## Struktura

```
e2e/
├── specs/{obszar}/{slug}.spec.ts   # testy (obszary jak w src/app/pages: auth, recipes, admin…)
├── pages/                          # Page Object Model (lokatory + akcje)
├── fixtures/index.ts               # test/expect: role, testData, strażnik usług zewnętrznych
├── support/
│   ├── env.ts                      # konta ról, adresy, ładowanie .env.local
│   ├── api.ts                      # ApiClient (JWT roli), AdminClient (lokalny service_role), signUpUser
│   ├── mailpit.ts                  # odczyt lokalnej skrzynki Mailpit (link aktywacyjny)
│   ├── test-data.ts                # TestData: createRecipe, createUser + sprzątanie
│   └── stubs.ts                    # stuby AI/Stripe/OAuth i strażnik wywołań zewnętrznych
├── setup/auth.setup.ts             # loguje user/premium/admin raz → e2e/.auth/*.json (w .gitignore)
└── tsconfig.json
```

Projekty Playwright: `setup` → `chromium-desktop` (wszystko poza `@mobile-only`) i
`chromium-mobile` (tylko `@mobile` / `@mobile-only`).

## Jak pisać test

```typescript
import { expect, test } from '../../fixtures';

test.describe('Flagi przepisu', () => {
    test('zapisuje ulubiony po odświeżeniu @PS-95 @smoke', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe('user');   // własne dane, sprzątane po teście

        await page.goto(`/recipes/${recipe.id}`);
        await page.getByRole('button', { name: 'Ulubiony przepis' }).click();
        await page.reload();

        await expect(page.getByRole('button', { name: 'Ulubiony przepis' }))
            .toHaveAttribute('aria-pressed', 'true');
    });
});
```

### Zasady
1. **Import** `test`/`expect` z `e2e/fixtures` (nie z `@playwright/test`).
2. **Rola:** `userPage`, `premiumPage`, `adminPage` (zalogowane, osobne konteksty) albo `page` (gość).
3. **Tagi w tytule:** `@PS-{N}` zawsze (po nim liczone jest pokrycie), `@smoke` dla jednej krytycznej
   ścieżki, `@mobile` gdy test ma biec także na emulacji mobilnej, `@mobile-only` gdy tylko tam.
4. **Lokatory:** `getByRole` / `getByLabel` / `getByText`; `getByTestId` tylko w ostateczności.
   Bez selektorów CSS/XPath zależnych od struktury i bez `waitForTimeout`. Powtarzalne akcje do `pages/`.
5. **Dane:** seedy są tylko do odczytu. Test tworzy to, co zmienia (`testData`), i nie zakłada kolejności.
   Test, który wylogowuje, zmienia hasło lub usuwa konto, używa `testData.createUser()`
   (wylogowanie unieważnia sesje konta globalnie i wywróciłoby inne testy).
6. **Usługi zewnętrzne** stubuj przed akcją (`stubFunction`, `stubStripeCheckout`, `stubStripePortal`,
   `stubGoogleOAuthCancel` z `support/stubs.ts`). Niezastubowane wywołanie AI/Stripe/Google oblewa test.
   Skrypty stron trzecich (baner zgód Clickio, GTM) są blokowane automatycznie.
7. **Błąd produktu:** nie dopasowuj testu. Zapisz `test.fixme('…')` z objawem.
8. Wcięcie 4 spacje; tytuły testów po polsku; test niezależny od innych.

### Nowa funkcja lub zaległa historyjka
- Nowa historyjka: `/ps-new-feature` zostawia w planie widoków sekcję „Scenariusze E2E”, a test
  zlecasz osobno: `/ps-e2e PS-{N}`.
- Cały epik po wdrożeniu historyjek: `/ps-e2e epik PS-{E}` albo `/ps-e2e epik {obszar}`.
- Zaległe: `/ps-e2e-backlog` (kolejna pozycja z rejestru) albo `/ps-e2e-backlog P0` / `recipes` / `PS-96`.

## Skille E2E

Skille wywołujesz ręcznie w czacie; żaden nie włącza się sam. Skille nie zmieniają kodu
aplikacji i nie commitują (commit robisz sam).

Przed pierwszym użyciem: Docker Desktop, `supabase start`, w osobnym terminalu
`supabase functions serve`, konta ról w `.env.local`, `npm run e2e:install`. Stan środowiska:
`powershell -NoProfile -File .cursor/hooks/preflight.ps1 -Stage e2e` (skill robi to sam). Brak
Supabase lub kont ról nie blokuje pisania testów, ale test dostaje wtedy `NIE_WYKONANO`, nie `PASS`.

### `/ps-e2e PS-N [uwagi]`: testy dla jednej historyjki

Używaj po zaakceptowaniu implementacji albo gdy chcesz pokryć konkretną historyjkę.

```
/ps-e2e PS-95
/ps-e2e PS-42 tylko scenariusze admina
/ps-e2e PS-60 dodaj wariant mobilny
```

Przebieg:
1. Skill znajduje historyjkę i plan widoków oraz sprawdza stan w rejestrze pokrycia.
2. Odpala preflight środowiska.
3. Uruchamia subagenta `ps-e2e-implementer` w świeżym kontekście; pisze on
   `e2e/specs/{obszar}/{slug}.spec.ts` i page objecty.
4. Subagent uruchamia typecheck i test na desktopie (oraz mobile dla `@mobile`), a potem psuje
   każdą asercję, żeby potwierdzić, że test naprawdę pada.
5. Hook `subagentStop` (`verify-e2e.ps1`) powtarza typecheck i dotknięte specy, a wynik dopisuje do
   `…-verification.md` historyjki.
6. Dostajesz podsumowanie: pliki, scenariusze z testem i bez, stuby, ewentualne `fixme`.

Gdy test ujawni błąd produktu, powstaje `test.fixme` z opisem (objaw, trasa, rola); test nie jest
dopasowywany do błędu.

### `/ps-e2e epik PS-E | obszar [uwagi]`: testy dla całego epiku

Używaj po wdrożeniu historyjek epiku, gdy chcesz pokryć je testami jedną serią. Sam klucz epiku
(`/ps-e2e PS-170`) też włącza ten tryb.

```
/ps-e2e epik PS-170
/ps-e2e epik cooking-mode
```

Wymaga pełnego środowiska: preflight ze statusem `PASS` i trzy konta ról. Inaczej seria nie
startuje (w trybie jednej historyjki testy można pisać także bez nich).

Przebieg:
1. Skill bierze listę zadań epiku z Jiry (tylko odczyt); gdy Jira nie działa, z pliku epiku
   w `docs/results/new-features/epics/{obszar}/`.
2. Do serii wchodzą historyjki w etapie `zakonczone`, w kolejności wdrożenia z
   `project-summary.md`. Pozycje `ręcznie` i `nie dotyczy` są pomijane.
3. Ustala, które kryteria wcześniejszych historyjek zmieniły późniejsze, żeby test sprawdzał
   obecne zachowanie. Plan serii pokazuje w czacie i startuje bez czekania na akceptację.
4. Uruchamia po jednym subagencie `ps-e2e-implementer` na historyjkę, po kolei. Historyjki już
   pokryte dostają przegląd i uzupełnienie braków.
5. Hook po subagencie uruchamia tylko specy z tagiem bieżącej historyjki.
6. Na końcu uruchamia wszystkie specy epiku (i `@smoke`, gdy zmieniły się wspólne pliki w `e2e/`).
   Dla padających testów robi jedną rundę napraw, potem wskazuje `/ps-e2e-triage`.

`FAIL` jednej historyjki nie zatrzymuje serii; zatrzymuje ją awaria środowiska. Przerwaną serię
wznawiasz tym samym poleceniem. Szczegóły: `.cursor/skills/ps-e2e/epic.md`.

### `/ps-e2e-backlog [PS-N | obszar | P0 | P1 | P2] [ile]`: zaległe testy

Używaj do stopniowego uzupełniania pokrycia według rejestru `docs/results/e2e/e2e-coverage.md`.

```
/ps-e2e-backlog                  # jedna pozycja o najwyższym priorytecie ze statusem „brak”
/ps-e2e-backlog P0 3             # trzy najważniejsze zaległości
/ps-e2e-backlog recipes 2        # dwie pozycje z obszaru przepisów
/ps-e2e-backlog PS-31            # konkretna pozycja
```

Skill odświeża rejestr (`e2e-coverage.ps1 -Update`), wybiera pozycje (`-Next`; pomija `ręcznie` i
`nie dotyczy`) i dla każdej wykonuje proces `/ps-e2e`, po kolei, nie równolegle. Po każdej pokazuje
stan pokrycia. Pyta o kolejną pozycję tylko wtedy, gdy zleciłeś kilka, a poprzednia skończyła się
`FAIL` albo `NIE_WYKONANO`. Historyjki sprzed wdrożenia E2E nie mają sekcji „Scenariusze E2E”:
scenariusze są wtedy wybierane z GWT i zapisywane jako założenia w raporcie (plany nie są edytowane).

### `/ps-e2e-triage`: błędy testów → tickety w Jirze

```
/ps-e2e-triage                  # uruchom pełny zestaw i przeanalizuj
/ps-e2e-triage smoke            # także: auth, recipes, PS-95
/ps-e2e-triage raport           # gotowy test-results/results.json
/ps-e2e-triage ci               # ostatni nieudany przebieg e2e.yml (albo: ci 50854480865)
```

1. Skill pobiera raport i wyciąga błędy (`.cursor/hooks/e2e-failures.ps1`; kopia raportu i
   artefaktów trafia do `test-results/triage/`).
2. Subagent `ps-e2e-analyst` uruchamia padające testy ponownie i ustala, czy winny jest test,
   czy kod (także: flaky, środowisko, nieaktualne, niepewne).
3. Skill szuka otwartych ticketów i pokazuje listę do akceptacji. Bez niej nic nie zapisuje.
4. Powstaje jeden `Błąd` na przyczynę (etykieta `e2e-triage`, dla błędu testu także `e2e-test`)
   albo komentarz w istniejącym. Flaky i błędy środowiska zostają tylko w raporcie.
5. Test z błędem kodu dostaje `test.fixme` z komentarzem `// e2e-bug: PS-N`; `ps-bugfix` i
   `next-task` zdejmują go przy naprawie. Zmiany commitujesz sam.

Raport z CI wymaga zalogowanego `gh`; artefakty są przechowywane 14 dni.

### Polecane rytmy pracy
- **Nowa funkcja:** `ps-new-feature` → po bramce 3 podpowie `/ps-e2e PS-N`.
- **Gotowy epik:** `/ps-e2e epik {obszar}` po wdrożeniu jego historyjek.
- **Nadrabianie zaległości:** `/ps-e2e-backlog P0 3`, potem P1, potem P2.
- **Bugfix:** `ps-bugfix` może sam uruchomić spec pokrywający dany obszar.
- **Czerwony przebieg w CI:** `/ps-e2e-triage ci`.

### Przydatne komendy
```powershell
npm run test:e2e:smoke
npm run test:e2e:mobile
npm run test:e2e:typecheck
powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1 -Next -Priority P0 -Count 5
```

Nie dopisuj `--reporter=...` do `npx playwright test`: nadpisuje to konfigurację i hook nie znajdzie
`test-results/results.json`.

## Diagnostyka

- Błąd testu: trace, zrzut i wideo w `test-results/artifacts/`; `npx playwright show-trace <ścieżka>/trace.zip`.
- `codegen`: `npx playwright codegen http://localhost:4200` tylko jako szkic do przepisania na page objecty.
- Edge Functions zwracają `503`: uruchom `supabase functions serve`.
- Testy ról są pominięte: uzupełnij `TEST_*` w `.env.local` i uruchom ponownie (projekt `setup` zapisuje sesje).
- Sesja roli wygasła/unieważniona: usuń `e2e/.auth/` i uruchom testy ponownie.

## CI

Workflow `.github/workflows/e2e.yml`: push i PR do `develop` → `@smoke`; noc (02:00 UTC, kod z
`develop`) i ręcznie (wybrana gałąź) → pełny zestaw. Stos Supabase działa w runnerze (Docker), Edge Functions z atrapami kluczy; raport
HTML i `test-results` trafiają do artefaktów. W CI: 2 workery, 2 ponowienia, `forbidOnly`.
