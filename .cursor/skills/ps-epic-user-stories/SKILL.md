---
name: ps-epic-user-stories
description: Tworzy listę historyjek epiku (tryb lista) i zapisuje ją z kluczami PS-N z Jiry (tryb zapis).
disable-model-invocation: true
---
Podstawą jest zapisana analiza `{obszar}-analysis.md` (decyzje i założenia z
rund pytań). Każda historyjka ma angielski slug (`kebab-case`, ok. pięciu
słów), zależności i kryteria Given-When-Then (numerowane scenariusze).

## Tryb `lista`
Niczego nie zapisuj. Zwróć historyjki **w kolejności implementacji** (elementy
blokujące przed zależnymi), każda z: numerem tymczasowym `S{k}`, polskim
tytułem, slugiem, rozmiarem S/M/L, opisem „Jako… chcę… aby…”, zakresem i
zakresem wyłączonym, zależnościami (przez `S{k}` albo istniejące `PS-{N}`),
kryteriami GWT, przypadkami brzegowymi i decyzjami/założeniami. Granice między
historyjkami mają być rozłączne; jedna historyjka = jeden możliwy do
zaakceptowania przyrost. Nie wymyślaj numerów `PS-N`: nadaje je Jira.
Poprawki na bramce (`Popraw listę`) nanoś na tę samą listę i zwróć ją w całości.

## Tryb `zapis`
Wywoływany po utworzeniu zadań w Jirze, z mapowaniem `S{k}` → `PS-{N}`.
Zapisz `{obszar}-user-stories.md`: klucz epiku w Jirze, a dla każdej
historyjki `PS-{N}`, slug, zależności (już jako `PS-{N}`) i kryteria GWT.
Nie zgaduj numerów: bez potwierdzonego klucza z Jiry nie zapisuj historyjki.
