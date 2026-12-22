---
name: skill-builder
description: "Meta-skill: z opisu oczekiwanego efektu lub procesu tworzy nowy skill albo aktualizuje istniejący, po krytycznej analizie procesu, skilli, subagentów, hooków i reguł oraz sesji pytań; uzupełnia docs/skills-guide.md. Wywoływany wyłącznie ręcznie przez `/skill-builder`."
disable-model-invocation: true
---
# Budowanie i aktualizacja skilli

Wywołanie: `/skill-builder [oczekiwany efekt lub proces]`. Bez opisu weź
ostatnią prośbę w rozmowie, a gdy jej nie ma, poproś o opis i zaczekaj.
Całość: **rozpoznanie → analiza krytyczna → pytania → projekt i bramka →
zapis → kontrola → przewodnik → raport**.

## Zasady
- Do akceptacji na bramce tylko czytasz: żadnych edycji ani poleceń
  zmieniających stan.
- Zapisujesz wyłącznie w projekcie (`.cursor/`, `docs/`). Nie dotykasz
  `~/.cursor/`.
- Nie commitujesz i nie wypychasz.
- Sformułowania, które użytkownik podał do umieszczenia w skillu, przenieś
  dosłownie.

## 1. Rozpoznanie
1. Zinwentaryzuj `.cursor/skills/*/SKILL.md`, `.cursor/agents/*.md`,
   `.cursor/hooks.json`, `.cursor/hooks/*.ps1` i `.cursor/rules/*.mdc`
   (`Glob` oraz `Grep` po `name:` i `description:`).
2. W całości czytaj tylko kandydatów: elementy o zbliżonym celu, te do
   ponownego użycia i te, które wołają zmieniany element (`Grep` po nazwie).
3. Zajrzyj do kodu i dokumentów, których dotyka proces, na tyle, by wiedzieć,
   że opisane kroki są wykonalne.

## 2. Analiza krytyczna
Oceń proces użytkownika, nie przepisuj go bezkrytycznie. Sprawdź:
- wyzwalacz, dane wejściowe i mierzalny warunek zakończenia,
- kolejność kroków, brakujące kroki i ścieżki błędów, wznawianie po przerwaniu,
- działania nieodwracalne i zewnętrzne (push, deploy, zapis w Jirze): bramki,
- kroki deterministyczne, które lepiej wykona skrypt lub hook,
- kroki warte świeżego kontekstu lub innego modelu (subagent),
- zbędne kroki, bramki i koszt tokenów,
- duplikaty z istniejącymi skillami oraz sprzeczności z regułami i hookami
  (w tym `guard-shell.ps1`, `guard-paths.ps1`).

W czacie podaj krótko:
- co już istnieje i czego użyć ponownie,
- rekomendowany wariant: **nowy skill**, **aktualizacja** (którego) albo
  **skill niepotrzebny** (wystarczy reguła, hook lub drobna zmiana),
- usprawnienia `U1`, `U2`…, najwyżej 7: problem, propozycja, koszt lub ryzyko.
  Tylko takie, które wynikają z analizy; brak uwag też jest wynikiem.

## 3. Sesja pytań
Przeczytaj `.cursor/skills/clarify-first/SKILL.md` i zastosuj jego „Zasady”
oraz kroki „Pytania” i „Doprecyzowanie”. Dalej obowiązuje przebieg z tego
pliku.

W tej samej sesji `AskQuestion` dodaj pytanie o usprawnienia: każde `U` jako
osobna opcja oraz `Żadne`, z `allow_multiple: true`. Wdrażasz tylko wybrane.
Pytaj o wariant (nowy, aktualizacja, bez skilla), gdy nie jest oczywisty.

## 4. Projekt i bramka
Pokaż w czacie:
- wariant i nazwę,
- wywołanie, parametry, wyniki,
- kroki, bramki, czego skill nie robi,
- listę plików z oznaczeniem `nowy` / `zmiana`, w tym potrzebnych subagentów,
  hooków i reguł, z uzasadnieniem każdego,
- przyjęte założenia.

Następnie jedna bramka `AskQuestion`:
- `Zatwierdź i zapisz (Rekomendowane)`
- `Zatwierdź, zapisz i przetestuj na subagencie`
- `Popraw projekt`
- `Zatrzymaj się`

Po poprawkach pokaż projekt i bramkę ponownie. Zapisujesz tylko pliki z
zaakceptowanej listy; gdy lista musi się rozszerzyć, wróć do bramki.

## 5. Zapis
**Skill** (`.cursor/skills/{nazwa}/SKILL.md`):
- `nazwa` po angielsku, `kebab-case`, taka jak katalog; prefiks `ps-` tylko dla
  procesów historyjek i epików PS,
- frontmatter `name`, `description` (co robi i kiedy, trzecia osoba),
  `disable-model-invocation: true`; flagę pomiń tylko, gdy agent ma sam
  doczytywać skill,
- treść po polsku, zwięzła, najwyżej 500 linii: tylko to, czego agent nie wie
  sam; szczegóły do plików obok, linkowanych z `SKILL.md`,
- odwołuj się do istniejących skilli, reguł i skryptów zamiast je kopiować
  (np. `ps-feature-conventions`),
- ze struktury skilli w tym repo przejmij: wywołanie, przebieg, bramki,
  warunek zakończenia, „czego nie robi”.

**Aktualizacja:** zmieniaj minimalnie, w stylu pliku, i nie usuwaj zachowań,
o które nikt nie prosił. Przy zmianie nazwy, parametrów lub wyniku popraw
wszystkie odwołania (`Grep`).

**Subagent, hook, reguła** (tylko z zaakceptowanej listy):
- subagent: `.cursor/agents/{nazwa}.md`, frontmatter jak w istniejących
  (`name`, `description`, `model`, `readonly`),
- hook: skrypt PowerShell w `.cursor/hooks/`; automatyczny zarejestruj w
  `.cursor/hooks.json`, a dla `subagentStop` ustaw `matcher`,
- reguła: `.cursor/rules/{nazwa}.mdc`.

Gdy zmienia się przebieg historyjki, zaktualizuj
`docs/flow/flow-new-feature.md`. Nowy katalog wymaga wpisu w strukturze w
`.cursor/rules/project.mdc`. Oba pliki muszą być na liście z bramki.

## 6. Kontrola
Zawsze sprawdź i popraw:
- frontmatter jest kompletny, `name` zgadza się z nazwą katalogu lub pliku,
- każda przywołana ścieżka, skill, subagent i skrypt istnieje,
- `description` i zakres nie kolidują z innym skillem,
- brak sprzeczności z regułami i hookami, odwołujący się nadal pasują,
- `hooks.json` parsuje się jako JSON, a zmieniony `.ps1` nie ma błędów
  składni.

**Próba na subagencie** (tylko gdy wybrana na bramce): `generalPurpose` w
świeżym kontekście dostaje ścieżkę skilla i przykładowe zadanie, ma bez zmian
w plikach opisać swoje kolejne kroki i wskazać niejasności. Popraw te, które
prowadzą do złego wyniku. Jedna runda.

## 7. Przewodnik
Zaktualizuj `docs/skills-guide.md` w miejscach związanych ze zmianą:
- tabela „Który skill wybrać”,
- opis w „Skille użytkownika” (Kiedy, Parametry, przebieg, bramki, czego nie
  robi) albo wiersz w „Skille wewnętrzne”,
- tabele subagentów i hooków oraz zdania wymieniające skille z nazwy,
- data „Stan na” i liczniki, policzone z plików.

Inne zauważone rozbieżności przewodnika z plikami tylko zgłoś w raporcie.

## 8. Raport
Krótko: wariant i wywołanie, zmienione pliki, usprawnienia wdrożone i
odrzucone, wynik kontroli (i próby), założenia, zauważone rozbieżności.
