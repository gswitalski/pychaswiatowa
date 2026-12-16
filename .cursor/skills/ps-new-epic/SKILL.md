---
name: ps-new-epic
description: Orkiestruje epik: analiza wymagań, do 3 rund pytań, lista historyjek do akceptacji i po niej zapis Epiku i historyjek w Jirze (kolumna „Do zrobienia”).
disable-model-invocation: true
---
# Nowy epik

Wywołanie: `/ps-new-epic {obszar} [opis]`. `{obszar}` to angielski slug
`kebab-case` (np. `premium-users`).

Proces: **analiza wymagań → rundy pytań (max 3) → zapis analizy → lista
historyjek → bramka akceptacji → zapis w Jirze → zapis plików w repo**.
Każdą historyjkę realizuje się później przez `/next-task` albo
`/ps-new-feature PS-{N}`.

## Zasady
1. Przeczytaj `ps-feature-conventions` (sekcje „Pytania do użytkownika”,
   „Bramka epiku”, „Jira”). Subagenta `ps-story-analyst` uruchamiaj w świeżym
   kontekście; przekazuj obszar, opis, ścieżki, tryb i odpowiedzi z poprzednich
   rund. Nie wklejaj treści plików, które subagent może przeczytać sam.
2. Pytania zadajesz tylko w etapie 1: **max 3 rundy**, jedna sesja
   `AskQuestion` na rundę. Po limicie pozostałe kwestie stają się założeniami.
3. Jest **jedna bramka**: akceptacja listy historyjek (etap 3). Przed nią nic
   nie zapisuj w Jirze. Poprawki listy na bramce nie zużywają limitu rund.
4. Jira jest zapisywana wyłącznie po akceptacji i wyłącznie przez narzędzia
   namespace `atlassian` (`GetDynamicTools`; status `needsAuth`: `mcp_auth`;
   nadal niedostępny: zatrzymaj się po etapie 2 i podaj instrukcję z
   `next-task`, etap 1). Nie dotykaj istniejących zadań, nie usuwaj niczego.
5. Reviewer analizy (`ps-analysis-reviewer`, `ps-epic-review`) nie jest częścią
   procesu: nie uruchamiaj go ani nie proponuj. Użytkownik wywoła go ręcznie.
6. Nie wdrażaj, nie commituj. Pliki w repo zostają niezacommitowane.

## Etapy
1. **Analiza wymagań i pytania.** Wywołaj `ps-story-analyst` w trybie
   `pytania` według `ps-epic-analysis` (aktualny kod, migracje, RLS, brief,
   PRD). Powtarzaj rundy do `STATUS: BRAK_PYTAŃ` albo limitu 3. Rundy 2–3
   wynikają tylko z odpowiedzi z poprzedniej rundy. Każdą rundę zadaj jedną
   sesją `AskQuestion` (treść pytań bez skracania sensu).
2. **Zapis analizy.** `ps-story-analyst` według `ps-epic-analysis` zapisuje
   `docs/results/new-features/epics/{obszar}/{obszar}-analysis.md` z decyzjami
   i założeniami z rund. Bez bramki.
3. **Lista historyjek i bramka.** `ps-story-analyst` według
   `ps-epic-user-stories` w trybie `lista` (niczego nie zapisuje) zwraca listę
   w kolejności implementacji. Pokaż ją użytkownikowi: tabela (nr tymczasowy
   `S1…Sn`, tytuł, zależności, rozmiar S/M/L) i pod nią dla każdej pozycji
   krótki opis oraz kryteria GWT. Dodaj założenia i zakres wyłączony. Zapytaj
   przez `AskQuestion`: `Zatwierdź i zapisz w Jirze`, `Popraw listę` (własna
   instrukcja: wykonaj przez subagenta, pokaż ponownie), `Zatrzymaj się`.
4. **Zapis w Jirze (po `Zatwierdź`).**
   - `cloudId` z `getAccessibleAtlassianResources`. Sprawdź duplikaty:
     `project = PS AND summary ~ "{tytuł epiku}"` oraz tytuły historyjek. Gdy
     zadanie o tym tytule już istnieje, nie twórz go ponownie: użyj istniejącego
     klucza i napisz o tym w raporcie.
   - Utwórz `Epik` (`createJiraIssue`, `issueType: "Epik"`, tytuł po polsku,
     opis: cel obszaru, zakres, lista historyjek).
   - Utwórz historyjki **po kolei, w kolejności implementacji**
     (`issueType: "Story"`, `parent`: klucz epiku). Kolejność tworzenia
     ustawia ranking tablicy, a `next-task` bierze zadania po rankingu.
     Opis (markdown): cel („Jako… chcę… aby…”), zakres i zakres wyłączony,
     zależności (z kluczami `PS-N` utworzonych wcześniej), kryteria
     Given-When-Then, przypadki brzegowe, sekcja „Decyzje i założenia”.
   - Zapisuj mapowanie `S{k}` → `PS-{N}` na bieżąco.
   - Każde nowe zadanie (epik i historyjki) ma być w statusie „Do zrobienia”
     (id `10039`). Sprawdź status z odpowiedzi; gdy jest inny, wykonaj
     przejście według sekcji „Jira” w konwencjach. Brak takiego przejścia:
     zaznacz w raporcie i kontynuuj.
   - Po utworzeniu wszystkich historyjek dodaj linki zależności
     (`addGraphContext`, `jira-work-item-blocks-jira-work-item`:
     `objectIdentifier` = blokujące, `targetObjectIdentifier` = blokowane).
   - Błąd w trakcie: zatrzymaj się, wypisz klucze już utworzone i miejsce
     błędu, niczego nie usuwaj i nie twórz ponownie. Wznowienie tym samym
     poleceniem pominie istniejące zadania dzięki kontroli duplikatów.
5. **Zapis w repo.** Zapisz
   `docs/results/new-features/epics/{obszar}/{obszar}-user-stories.md`
   (według `ps-epic-user-stories`, tryb `zapis`): dla każdej historyjki klucz
   `PS-{N}`, angielski slug, zależności i kryteria GWT, plus klucz epiku.
   Slug ustalasz raz; użyje go później `ps-story-analyst` w
   `docs/results/new-features/user-stories/PS-{N}/`.
6. **Raport.** Maks. ~10 linii: klucz i link epiku, tabela `PS-N` (tytuł,
   zależności), pliki w repo, założenia, rzeczy pominięte (np. brak przejścia
   statusu). Poinformuj, że historyjki czekają w „Do zrobienia” i są gotowe
   dla `/next-task`.
