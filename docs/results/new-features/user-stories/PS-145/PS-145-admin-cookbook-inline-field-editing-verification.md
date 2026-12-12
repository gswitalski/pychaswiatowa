## 2026-12-12 20:05 ps-api-implementer

Wpis uzupełniony z raportu implementera. Hook `subagentStop` nie dopisał sekcji. Smoke GET uruchomił orkiestrator, bo skrypt `smoke-functions.ps1` pada na Windows PowerShell 5 (`SkipHttpErrorCheck`).

| Weryfikacja | Wynik |
|---|---|
| Preflight Deno/Supabase/Docker | PASS |
| Migracja lokalna/RLS/RPC | PASS |
| Generowanie typów | NIE_DOTYCZY |
| deno check / deno test | PASS |
| Smoke test workera | PASS |

Migracji i nowych RPC nie było; schemat bez zmian, więc typów bazy nie generowano. `deno check` i `deno test` funkcji `admin`: 44/44 według implementera. Weryfikacja mutacyjna ACL: test padł po zdjęciu zabezpieczenia i przeszedł po przywróceniu. Smoke: `GET /functions/v1/admin` zwrócił 404 z kodu funkcji (`Unknown admin endpoint`).

## 2026-12-12 20:20 ps-view-implementer

Hook `subagentStop` nie dopisał sekcji. Po poprawce formularza tworzenia orkiestrator powtórzył lint, Vitest, build i `deno test`.

| Weryfikacja | Wynik |
|---|---|
| npm run lint | PASS |
| npm run test:run | PASS |
| npm run build | PASS |
| deno test | PASS |
| Przeglądarka | PASS |

Vitest: 638 zaliczonych, 10 pominiętych (stare testy usuniętego okna edycji). `deno test`: 340 zaliczonych, 0 niezaliczonych. Build kończy się ostrzeżeniem budżetu SCSS strony książki (4,51 kB przy limicie 4 kB), tak jak inne istniejące ostrzeżenia, i nie przerywa kompilacji.

Przeglądarka, konto administratora: utworzenie książki samym tytułem przechodzi na stronę książki; podtytuł zapisany ptaszkiem zostaje po odświeżeniu; krzyżyk przywraca tytuł; przełącznik „Opublikowana” zostaje włączony na stronie i na liście, „Promowana” zostaje wyłączona; ołówek z listy otwiera stronę książki, nie okno edycji. Przy 375 px pola są jedno pod drugim, bez poziomego przewijania.

## 2026-12-12 20:29 poprawka podwójnego tytułu

Bez okładki `h1` i przycisk edycji pokazywały ten sam tytuł. `h1` jest teraz zawsze ukryty wizualnie; widoczny tytuł to tylko przycisk „Edytuj tytuł”. Napis na okładce bez zmian.

| Weryfikacja | Wynik |
|---|---|
| npm run lint | PASS |
| npm run test:run | PASS |
| npm run build | PASS |
| deno test | PASS |
| Przeglądarka | PASS |

Vitest po poprawce: 639 zaliczonych, 10 pominiętych. `deno test` bez ponownego uruchomienia — backend się nie zmienił, poprzedni wynik 340 zaliczonych zostaje. Na `/admin/cookbooks/6` („Obiady”, bez okładki) widać jeden tytuł; `h1` ma 1×1 px.
