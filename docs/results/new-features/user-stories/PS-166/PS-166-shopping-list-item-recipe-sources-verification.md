# Weryfikacja PS-166

## 2026-12-19 20:20 ps-api-implementer

| Weryfikacja | Wynik |
|---|---|
| Preflight Deno/Supabase/Docker | PASS |
| Migracja lokalna/RLS/RPC | PASS |
| Generowanie typów | PASS |
| deno check / deno test | PASS |
| Smoke test workera | PASS |

Brak nowych migracji. `deno test` pokrywa helper `isRecipeAvailable`. Smoke: 401 bez JWT.

## 2026-12-19 21:00 ps-view-implementer

| Weryfikacja | Wynik |
|---|---|
| npm run lint | PASS |
| npm run test:run | PASS |
| npm run build | PASS |
| Przeglądarka | FAIL |

Pierwsze przejście: panel źródeł otwierał się, ale wiersz `mat-list-item` zostawał na 48 px i ucinał nazwę oraz listę.

## 2026-12-19 21:10 ps-bugfix-view

| Weryfikacja | Wynik |
|---|---|
| tsc | PASS |
| vitest related | PASS |
| Przeglądarka | PASS |

Wiersz z otwartym panelem dostaje wysokość auto. Nazwa i linki są widoczne.

## 2026-12-19 21:12 ps-bugfix-api

| Weryfikacja | Wynik |
|---|---|
| deno check | PASS |
| deno test | PASS |
| Migracja lokalna | NIE_DOTYCZY |

PATCH pozycji RECIPE zwraca `recipe_available`. Po oznaczeniu „posiadane” link źródła zostaje.

## 2026-12-19 21:14 orkiestrator

| Weryfikacja | Wynik |
|---|---|
| npm run test:run | PASS |
| deno test (CI) | PASS |
| npm run lint | PASS |
| npm run build | PASS |
| Przeglądarka | PASS |

Konto zwykłe, `/shopping`, 1280 i 375. Najechanie i kliknięcie otwierają źródła scalonej soli (`Bigos · Klasyczny`, `Żurek`) i kapusty z ilością. Link prowadzi na `/explore/recipes/1-bigos`. Pozycja ręczna bez panelu. Pozycja posiadana zachowuje link. Gość trafia na `/login?returnUrl=%2Fshopping`. Niedostępnego przepisu nie było na liście testowej.
