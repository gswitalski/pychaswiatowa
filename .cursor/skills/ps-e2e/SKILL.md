---
name: ps-e2e
description: Pisze testy E2E Playwright na żądanie dla historyjki PS-N (lub wskazanego obszaru) albo dla wszystkich zaimplementowanych historyjek epiku, po jednym subagencie na historyjkę.
disable-model-invocation: true
---
# Testy E2E dla historyjki lub epiku

Wywołanie:
- `/ps-e2e PS-{N} [uwagi]` — jedna historyjka (ten plik),
- `/ps-e2e epik PS-{E} | {obszar} [uwagi]` — cały epik.

Tryb epiku włącza słowo `epik` albo klucz, który w Jirze jest epikiem (nie ma
własnej historyjki). Wtedy przeczytaj [epic.md](epic.md) i prowadź według niego.

Zadanie jest osobne od procesu historyjki
(`ps-new-feature`): nie zmienia kodu aplikacji i nie ma bramek akceptacji.
Przeczytaj `ps-feature-conventions` (sekcja „Testy E2E”) i `.cursor/rules/playwright.mdc`.

## Orkiestrator
1. Ustal wejście: `PS-{N}` albo pozycja z `/ps-e2e-backlog`. Ścieżki historyjki
   i planu widoków weź z `powershell -NoProfile -File .cursor/hooks/feature-stage.ps1 -Id PS-{N}`.
   Stan pokrycia: `powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1 -Id PS-{N}`.
2. Środowisko: `powershell -NoProfile -File .cursor/hooks/preflight.ps1 -Stage e2e`.
   Brak lokalnego Supabase, `functions serve` albo kont ról **nie blokuje** pisania
   testów, ale test nie może wtedy dostać `PASS` (zapisz `NIE_WYKONANO` z powodem).
   Brak Dockera lub Chromium: zatrzymaj się i podaj, czego brakuje.
3. Uruchom `ps-e2e-implementer` w świeżym kontekście. Pierwsza linia zlecenia:
   `E2E-STORY: PS-{N}` (tam hook zapisze weryfikację). Przekaż: ID, slug, ścieżki
   historyjki i planu widoków, wynik preflightu i ewentualne uwagi użytkownika.
   Nie wklejaj treści plików, które subagent przeczyta sam.
4. Hook `subagentStop` (`verify-e2e.ps1`) uruchamia typecheck i dotknięte specy oraz
   dopisuje wynik do `…/PS-{N}-{slug}-verification.md`. Jeśli wpisu brakuje,
   uzupełnij go z raportu subagenta.
5. Pokaż użytkownikowi krótkie podsumowanie: pliki, scenariusze z testem i bez,
   statusy, stuby, `fixme`/błędy produktu. Nie commituj; commit robi użytkownik.

## Zlecenie dla subagenta
1. Przeczytaj historyjkę (scenariusze GWT, role, „Decyzje i założenia”), sekcję
   „Scenariusze E2E” planu widoków oraz istniejące `e2e/pages/**`, `e2e/fixtures/**`,
   `e2e/support/**` i najbliższy spec w tym obszarze (`e2e/specs/**`).
   Zakres: scenariusze z planu; bez tej sekcji wybierz GWT, które użytkownik
   przechodzi w przeglądarce, i zapisz to jako założenie w raporcie.
2. Napisz spec `e2e/specs/{obszar}/{slug}.spec.ts` (4 spacje wcięcia, polskie tytuły
   testów, każdy test z `@PS-{N}`). Zasady:
   - **Role:** fixtures `userPage`/`premiumPage`/`adminPage` (sesje z projektu `setup`);
     gość to `page`. Porównanie dwóch ról w jednym teście jest dozwolone.
   - **Lokatory:** `getByRole`, `getByLabel`, `getByText`; `getByTestId` tylko gdy nic
     innego nie działa. Powtarzalne akcje wydziel do page objectu w `e2e/pages/`.
   - **Dane:** nie modyfikuj danych seedowych. Twórz je w teście przez `testData`
     (`createRecipe`, `createUser`, …; rozbuduj `e2e/support/test-data.ts`, gdy
     brakuje metody) i polegaj na automatycznym sprzątaniu.
   - **Zewnętrzne usługi:** każde wywołanie AI/Stripe/OAuth/e-mail stubuj przez
     `e2e/support/stubs.ts` przed akcją. Nie wywołuj płatnych usług.
   - **Oczekiwanie:** tylko asercje webowe Playwright (auto-retry) i oczekiwanie na
     stan (`expect(...).toBeVisible()`, `toHaveURL`); zakaz `waitForTimeout`
     i selektorów CSS/XPath zależnych od struktury.
   - **Konta wspólne:** nie wylogowuj, nie zmieniaj hasła ani nie usuwaj kont ról
     z `.env.local`; używaj `testData.createUser()`.
   - **Tagi:** `@PS-{N}` zawsze; `@smoke` dla jednej krytycznej ścieżki historyjki;
     `@mobile`, gdy układ mobilny jest częścią scenariusza (np. Bottom Bar).
   - **Błąd produktu:** gdy test ujawnia błąd aplikacji, nie dopasowuj testu do błędu.
     Zapisz `test.fixme` z komentarzem (objaw, trasa, rola) i opisz w raporcie.
3. Uruchom `npm run test:e2e:typecheck`, potem celowo
   `npx playwright test {spec} --project=chromium-desktop` (oraz `--project=chromium-mobile`
   dla testów `@mobile`). Wynik czytaj z końcówki wyjścia i z `test-results/results.json`.
   Padający test napraw (najpierw lokator i oczekiwanie, dopiero potem produkt).
4. Sprawdzenie negatywne: dla każdego testu raz zepsuj asercję lub dane i potwierdź,
   że test pada; przywróć zmianę (`git diff` bez śladów).
5. `powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1 -Update` i zakończ
   raportem z `ps-e2e-implementer`.

## Naprawa istniejącego testu
Zlecenie z ticketu `e2e-test` (`next-task`, `ps-bugfix`). Zamiast kroków 1–2
powyżej: przeczytaj opis ticketu (linie `E2E-ID:`, przyczyna, oczekiwane
zachowanie), wskazane specy i page objecty. Popraw przyczynę w `e2e/**` bez
osłabiania asercji i bez `test.fixme`. Kroki 3–5 obowiązują dla zmienionych
testów. Gdy aplikacja jednak łamie wymaganie, nic nie dopasowuj i zgłoś to w
raporcie.

## Limity
Jeden spec na historyjkę (kilka `describe` dozwolone), ≤ ~250 linii; większy
zakres podziel na pliki w tym samym katalogu. Bez przepisywania historyjki w
komentarzach: komentarz wskazuje numer GWT.
