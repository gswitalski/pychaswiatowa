---
name: ps-e2e-backlog
description: Wybiera z rejestru pokrycia kolejną niepokrytą pozycję (lub obszar) i zleca napisanie testów E2E.
disable-model-invocation: true
---
# Zaległe testy E2E

Wywołanie: `/ps-e2e-backlog [PS-{N} | obszar | P0 | P1 | P2] [ile]`. Bez argumentów
bierze jedną najwyżej priorytetową pozycję ze statusem `brak`. Rejestr:
`docs/results/e2e/e2e-coverage.md` (priorytety i zasady w `e2e-strategy.md`).

## Kroki
1. Odśwież rejestr: `powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1 -Update`
   (dopisuje nowe historyjki jako `P2/brak`, wykrywa pokrycie po tagach `@PS-{N}`).
2. Wybierz pozycje: `powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1 -Next [-Priority P0] [-Area recipes] [-Count 3]`.
   Pozycje `ręcznie` i `nie dotyczy` pomijaj. Gdy wskazano `PS-{N}`, użyj tej pozycji.
3. Dla każdej wybranej pozycji wykonaj `ps-e2e` (orkiestrator: preflight, subagent,
   hook, podsumowanie). Pozycje z jednego obszaru mogą dzielić page objecty, więc
   uruchamiaj je kolejno, nie równolegle.
4. Gdy historyjka nie ma sekcji „Scenariusze E2E” (powstała przed wdrożeniem E2E), wynik
   jej wyboru scenariuszy trafia do raportu jako założenia; nie edytujesz planów.
5. Po każdej pozycji pokaż stan: `e2e-coverage.ps1` (pokryte/łącznie wg priorytetu).
   Zakończ pytaniem o kolejną pozycję tylko wtedy, gdy zlecono więcej niż jedną i
   poprzednia skończyła się `FAIL`/`NIE_WYKONANO`.

## Priorytety
- `P0` krytyczne ścieżki biznesowe i bezpieczeństwo (logowanie, role, przepisy CRUD,
  limity planu, kredyty AI, płatności, panel admina).
- `P1` ważne funkcje użytkowe (kolekcje, plan, lista zakupów, Explore, flagi, oceny, kategorie).
- `P2` pozostałe (kosmetyka UI, etykiety, tytuły, drobne rozszerzenia).
Zmiana priorytetu wymaga edycji rejestru (tylko kolumna `Priorytet`) i jednego zdania uzasadnienia
w odpowiedzi.
