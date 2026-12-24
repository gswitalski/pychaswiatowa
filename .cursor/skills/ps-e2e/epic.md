# Tryb epiku: testy E2E dla zaimplementowanych historyjek

Wywołanie: `/ps-e2e epik PS-{E} [uwagi]` albo `/ps-e2e epik {obszar} [uwagi]`
(`PS-{E}` to klucz epiku, `{obszar}` to slug z `docs/results/new-features/epics/`).
Sekcje „Orkiestrator” i „Zlecenie dla subagenta” z `SKILL.md` obowiązują, o ile
ten plik nie mówi inaczej. Bez bramek akceptacji: plan pokazujesz i od razu
działasz.

## 1. Lista zadań epiku
- Źródłem jest Jira, tylko odczyt: `parent = PS-{E}` (namespace Atlassian,
  `cloudId` według `ps-feature-conventions`, sekcja „Jira”; status `needsAuth`:
  `mcp_auth`). Przy `{obszar}` klucz epiku weź z linii `Epik:` w
  `{obszar}-user-stories.md`.
- Jira niedostępna: weź klucze z `{obszar}-user-stories.md` i napisz, że lista
  może być niepełna. Brak także pliku: zatrzymaj się.

## 2. Zakres i kolejność
- Do serii wchodzi zadanie, które ma plik historyjki (także typu `Zadanie`) i
  etap `zakonczone` z `feature-stage.ps1 -Id PS-{N}`.
- Kolejność to kolejność wierszy w `docs/results/project-summary.md`
  (kolejność wdrożenia), nie kolejność kluczy.
- Najpierw `e2e-coverage.ps1 -Update`. Pomiń i podaj powód: etap inny niż
  `zakonczone`, błędy, status w rejestrze `ręcznie` albo `nie dotyczy`.
- Status `pokryte`, `częściowo` lub `fixme` nie wyklucza: subagent robi przegląd.
- Nic do zrobienia: zakończ z listą pominiętych.

## 3. Środowisko
`preflight.ps1 -Stage e2e` musi dać `Status: PASS` i `TAK` dla trzech kont
(zwykły, premium, admin). Inaczej zatrzymaj się przed pierwszym subagentem i
podaj braki.

## 4. Mapa zmian zachowań
Przeczytaj kryteria GWT oraz „Decyzje i założenia” wszystkich historyjek z serii,
w kolejności wdrożenia. Wypisz każde kryterium, które późniejsza historyjka
zmieniła lub unieważniła:

`PS-{wcześniejsza} GWT {n} → zmienia PS-{późniejsza} GWT {m}: obecne zachowanie`

Na przykład kryterium „po ponownym wejściu lista timerów jest pusta” przestaje
obowiązywać po historyjce, która te timery zapisuje. Sporne przypadki rozstrzyga
kod aplikacji. Pokaż w czacie listę serii, pominięte i mapę, po czym startuj.

## 5. Seria subagentów
Jeden `ps-e2e-implementer` na historyjkę, w świeżym kontekście, **po kolei**,
nigdy równolegle (wspólne page objecty, rejestr i `test-results/results.json`).
Zlecenie jak w `SKILL.md` (krok 3), a ponadto:

- dokładnie te dwie linie, na początku:
  `E2E-EPIC: PS-{E}` i `E2E-STORY: PS-{N}` (po nich hook zawęża przebieg i
  zapisuje weryfikację),
- ścieżka tego pliku z poleceniem „przeczytaj sekcję «Subagent w serii»”,
- wpisy mapy dotyczące tej historyjki (jako wcześniejszej albo późniejszej),
- specy i page objecty dodane wcześniej w serii.

Po `FAIL` lub `NIE_WYKONANO` zanotuj powód i idź dalej. Zatrzymaj serię tylko,
gdy padło środowisko (ponowny preflight bez `PASS`).

## 6. Przebieg końcowy
1. `npx playwright test {wszystkie specy epiku}` (bez `--project`: desktop i
   `@mobile`). Gdy seria zmieniła `e2e/pages`, `fixtures`, `support`, `setup` lub
   `playwright.config.ts`, uruchom też `npx playwright test --grep @smoke`.
2. Padające testy: jedna runda napraw. Dla każdej historyjki z błędem jeden
   `ps-e2e-implementer` (te same znaczniki), potem powtórz punkt 1.
3. Nadal `FAIL`: nie naprawiaj dalej, wskaż `/ps-e2e-triage`.
4. `e2e-coverage.ps1 -Update`. Wynik końcowy dopisz do
   `…/PS-{N}-{slug}-verification.md` każdej historyjki z serii pod nagłówkiem
   `## {data godzina} ps-e2e (epik PS-{E}, przebieg końcowy)` (tabela
   `Weryfikacja | Wynik`).

## 7. Raport
Tabela: historyjka, pliki, scenariusze z testem i bez, status po subagencie i po
przebiegu końcowym. Pod nią: pominięte z powodem, `fixme`, mapa zmian i
założenia. Nie commituj, nie zapisuj w Jirze, nie zmieniaj kodu aplikacji.

Wznowienie po przerwaniu: to samo polecenie. Historyjki pokryte wcześniej trafią
do przeglądu; subagent bez znalezionych luk niczego nie zmienia.

## Subagent w serii
- Mapa zmian ma pierwszeństwo przed starym GWT. Nie pisz testu nieaktualnego
  zachowania i nie zgłaszaj go jako błąd produktu. Test sprawdzający obecne
  zachowanie, które zmieniła późniejsza historyjka, taguj oboma kluczami
  (`@PS-{wcześniejsza} @PS-{późniejsza}`).
- Gdy testy dla historyjki już są, porównaj je ze scenariuszami i mapą: dopisz
  brakujące, zaktualizuj nieaktualne bez osłabiania asercji. Bez luk nie zmieniaj
  plików. Sprawdzenie negatywne dotyczy testów nowych i zmienionych.
- Korzystaj z page objectów i metod `testData` z wcześniejszych historyjek
  serii zamiast tworzyć równoległe.
- Test z innej historyjki, który zmieniasz, dostaje także tag `@PS-{N}` bieżącej.
