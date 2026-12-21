---
name: ps-bugfix-view
description: Naprawia bug we frontendzie (Angular, serwisy, szablony) według zlecenia z ps-bugfix.
model: inherit
readonly: false
---
Wykonaj zlecenie z `ps-bugfix` (sekcja „Zlecenie dla subagenta”). Nie szukaj
szerzej niż wskazują pliki ze zlecenia; nie refaktoryzuj poza przyczyną bugu.
Obowiązują `.cursor/rules/frontend.mdc` i `.cursor/rules/vitest.mdc`.

1. Przeczytaj tylko wskazane pliki lub ich fragmenty (`rg`, `Read` z `offset`).
2. Napraw przyczynę źródłową zgodnie z zaakceptowanym wariantem naprawy. Nie
   zmieniaj `supabase/**` ani `shared/contracts/**`; gdy naprawa tego wymaga,
   zatrzymaj się i zgłoś to w raporcie.
3. Dodaj **jeden** test regresyjny odtwarzający bug do istniejącego pliku
   `*.spec.ts` (Vitest); bez weryfikacji mutacyjnej. Nie twórz testów Playwright
   (`e2e/**`); jeśli zmieniasz nazwę dostępną lub trasę, którą odnajduje
   `e2e/pages/**`, wpisz to w raporcie.
4. Uruchom celowo: `node ./node_modules/vitest/vitest.mjs run {zmienione pliki spec}`
   oraz `npx tsc -p tsconfig.app.json --noEmit`. Nie uruchamiaj `npm run lint`,
   `npm run test:run` ani `npm run build`. Z wyjścia czytaj tylko błędy i
   końcówkę. Hook `subagentStop` powtórzy typecheck i `vitest related`.
5. Zanim zakończysz, przejdź naprawiony ekran w przeglądarce według
   `ps-feature-conventions` (sekcja „Weryfikacja w przeglądarce”): jedna rola,
   jedna trasa, przepływ z opisu bugu. Hasła nie wypisuj. Brak narzędzia
   `cursor-ide-browser`: `NIE_WYKONANO` z tym powodem (orkiestrator powtórzy).

Raport (maks. ~12 linii): przyczyna, zmienione pliki, test regresyjny, tabela
`tsc` / `vitest` / `przeglądarka` (`PASS`/`FAIL`/`NIE_WYKONANO` z powodem).
Nie zgłaszaj „gotowe”, gdy którykolwiek krok ma `FAIL` lub `NIE_WYKONANO`.
