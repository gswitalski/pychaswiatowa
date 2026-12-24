# Przewodnik po skillach, subagentach i hookach

Ściąga operatora: kiedy uruchomić skill, jak go wywołać, jakie ma parametry
i na czym się zatrzymuje. Źródłem prawdy pozostają pliki w `.cursor/skills/`,
`.cursor/agents/` i `.cursor/hooks/`. Ten dokument ich nie zastępuje.

Stan na 2026-12-24: 23 skille, 10 subagentów, 10 skryptów hooków.

## Jak uruchamiać

W czacie Cursora wpisz `/` i nazwę skilla, potem parametry. Przykład:

```text
/ps-new-feature PS-140 dodaj ocenę przepisu
```

Prawie wszystkie skille mają `disable-model-invocation: true`: agent nie
uruchomi ich sam z opisu zadania. Wyjątek to `ps-feature-conventions` —
konwencje, które orkiestratory czytają same.

Parametry w nawiasach kwadratowych są opcjonalne. `PS-{N}` to klucz z Jiry
(projekt PS). Slug obszaru epiku jest angielski, `kebab-case`.

Po przerwaniu procesu wznawiasz **tym samym poleceniem**. Etap historyjki
ustala `feature-stage.ps1` z artefaktów, nie z pamięci rozmowy.

## Który skill wybrać

| Chcę… | Skill |
|---|---|
| Wziąć najwyższe zadanie z Jiry i dowieźć je na staging | `/next-task` |
| Zdecydować, co budować dalej i czym się wyróżnić | `/feature-discovery [obszar lub cel]` |
| Rozpisać nowy obszar na epik i historyjki w Jirze | `/ps-new-epic {obszar} [opis]` |
| Zrealizować konkretną historyjkę `PS-{N}` (bez merge i push) | `/ps-new-feature PS-{N} [opis]` |
| Naprawić błąd | `/ps-bugfix [opis bugu]` |
| Poprawić tylko interfejs, bez backendu | `/ui-improvement [opis]` |
| Napisać testy E2E dla jednej historyjki | `/ps-e2e PS-{N} [uwagi]` |
| Napisać testy E2E dla zaimplementowanych historyjek epiku | `/ps-e2e epik PS-{E} \| {obszar} [uwagi]` |
| Pokryć zaległe pozycje z rejestru E2E | `/ps-e2e-backlog [filtr] [ile]` |
| Ustalić, czy padający test E2E to wina testu, czy kodu | `/ps-e2e-triage …` |
| Niezależne review kodu historyjki | `/ps-code-review` + `PS-{N}` i zakres |
| Review analizy epiku | `/ps-epic-review {obszar}` |
| Retrospektywa procesu historyjki | `/ps-retrospective PS-{N}` |
| Zadanie z krokami ręcznymi (sekrety, panele, deploy) | `/guided-task [opis]` |
| Najpierw doprecyzować dowolne zadanie | `/clarify-first [opis]` |
| Stworzyć nowy skill albo zmienić istniejący | `/skill-builder [efekt lub proces]` |

Review i retrospektywa **nie** wchodzą w `/ps-new-feature` ani `/next-task`.
Uruchamiasz je osobno, gdy chcesz.

Testy E2E też są osobne: proces historyjki ich nie pisze. Po zakończeniu
historyjki: `/ps-e2e PS-{N}`.

## Skille użytkownika

### `/next-task`

**Kiedy:** codzienna praca z tablicą Jira. Bierze pierwsze zadanie typu
historyjka albo błąd z kolumny „Do zrobienia”, zakłada gałąź `PS-N` z
`develop`, realizuje je, czeka na Twoją weryfikację, scala do `develop`,
wypycha i pilnuje pipeline stagingu.

**Parametry:** brak. Nie podajesz `PS-{N}` — klucz bierze z Jiry.

**Wymaga:** MCP Atlassian zalogowany do `gswitalski.atlassian.net`. Czyste
drzewo robocze. Przy brudnym drzewie albo istniejącej gałęzi `PS-N` pyta
i się zatrzymuje.

**Bramki:** sesja pytań; po planach (tylko historyjka); ręczna weryfikacja
po testach; błąd, którego nie da się naprawić. Nie ma bramki po historyjce
ani bramki końcowej z `ps-new-feature`.

**Czego nie robi:** produkcji (`main`, deploy). Statusów Jiry poza „W toku”.
E2E (z wyjątkiem błędu z etykietą `e2e-test`). Review i retrospektywy.

**Po akceptacji:** commit, merge `--no-ff` do `develop`, `git push` (hook
pyta o zgodę), obserwacja `staging-deploy.yml` i E2E smoke (`e2e.yml`).
Przy padniętym pipeline z kodu: do 3 napraw na `develop`.

### `/feature-discovery [obszar lub cel]`

**Kiedy:** nie wiadomo jeszcze, co budować: potrzebna lista funkcji na
najbliższą przyszłość, oparta na problemach użytkowników i porównaniu z innymi
portalami.

**Parametry:** `[obszar lub cel]`, np. `planowanie posiłków`; bez parametru
cały portal.

**Przebieg:** rejestr pomysłów → pytania (runda 1) → stan aplikacji → przegląd
w przeglądarce (lokalnie, bez zapisu danych, AI i płatności) → polskie i
zagraniczne serwisy → Jira (odczyt) → pytania (runda 2: weryfikacja problemów
i pomysłów) → ranking → raport.

**Bramki:** dwie sesje pytań (runda 2 może mieć jedno doprecyzowanie). Lista
nie powstaje przed Twoimi odpowiedziami z rundy 2.

**Wynik:** `docs/results/feature-ideas/{YYYY-MM-DD}-{slug}.md` (8–12 pomysłów,
1–2 wyróżniki, „czego nie robić”, komendy dla 5 najlepszych) i `register.md`.
Przerwany raport (`w toku`) wznawiasz tym samym poleceniem.

**Czego nie robi:** kodu, historyjek, zapisu w Jirze, commita, deployu.

### `/ps-new-epic {obszar} [opis]`

**Kiedy:** nowy obszar produktu, zanim powstaną historyjki do realizacji.

**Parametry:**
- `{obszar}` — wymagany slug, np. `premium-users`
- `[opis]` — cel, zakres, ograniczenia

**Przebieg:** analiza → do 3 rund pytań → zapis analizy → lista historyjek →
bramka → zapis w Jirze → pliki w repo.

**Bramka (jedna):** `Zatwierdź i zapisz w Jirze` / `Popraw listę` /
`Zatrzymaj się`. Przed akceptacją nic nie trafia do Jiry.

**Wynik:** epik i historyjki w „Do zrobienia”; pliki w
`docs/results/new-features/epics/{obszar}/`. Potem `/next-task` albo
`/ps-new-feature PS-{N}`.

**Czego nie robi:** implementacji, commita, review analizy.

### `/ps-new-feature PS-{N} [opis]`

**Kiedy:** konkretna historyjka, bez automatycznego merge i push. Wznawianie
po przerwaniu: to samo polecenie.

**Parametry:**
- `PS-{N}` — wymagany klucz
- `[opis]` — wymaganie, gdy historyjka jeszcze nie istnieje albo trzeba
  doprecyzować

**Przebieg:** historyjka → plany API i widoków → implementacja API →
implementacja widoków → summary.

**Bramki (trzy):** po historyjce, po planach, na końcu. Opcje:
`Kontynuuj` / `Zatrzymaj się` / `Inna`.

**Pytania:** max 2 rundy przy historyjce; przy planach najwyżej jedna runda
i tylko blokery.

**Czego nie robi:** E2E, review, retrospektywy, commita, zdalnego deployu.
Commit robisz Ty.

Skrót przebiegu: `docs/flow/flow-new-feature.md`.

### `/ps-bugfix [opis bugu]`

**Kiedy:** naprawa błędu bez historyjki, planów i wpisu w summary. Priorytet:
niskie zużycie tokenów.

**Parametry:** opis — kroki, oczekiwane vs faktyczne zachowanie, komunikaty.
Bez opisu agent poprosi o niego i nie zgaduje.

**Przebieg:** diagnoza → jedna sesja pytań (albo pominięcie, gdy bug jest
jednoznaczny) → naprawa → krótki raport.

**Czego nie robi:** planów, `feature-stage.ps1`, summary, commita, nowych
testów Playwright. Gdy ekran ma już test E2E, po naprawie uruchamia tylko
ten spec. Błąd z etykietą `e2e-test` zleca naprawę testu, nie aplikacji.

Gdy naprawa wymaga nowej funkcji: zaproponuje `/ps-new-feature` albo
`/ui-improvement`.

### `/ui-improvement [opis problemów i pomysłów]`

**Kiedy:** poprawa wyglądu lub UX wyłącznie we frontendzie (`src/**`).

**Parametry:** opis problemów i pomysłów. Brak `PS-{N}`.

**Przebieg:** rozpoznanie → 1–2 rundy pytań → plan → bramka → implementacja
→ lint, Vitest, build, przegląd 375/768/1280.

**Bramka:** akceptacja planu. Zmiany globalne (motyw, `shared/`, `layout/`)
wymagają osobnej zgody.

**Czego nie robi:** backendu, kontraktów, E2E, summary, subagentów. Gdy
potrzebne jest API, zapisze to w planie i zaproponuje `/ps-new-feature`.

Plan: `docs/results/ui-improvements/{slug}/{slug}-ui-plan.md`. Wznowienie:
to samo polecenie, jeśli plan już istnieje.

### `/ps-e2e PS-{N} [uwagi]`

**Kiedy:** po historyjce, gdy chcesz testy Playwright. Nie zmienia kodu
aplikacji. Nie ma bramek akceptacji.

**Parametry:**
- `PS-{N}` — historyjka (albo pozycja z backlogu, gdy woła to orkiestrator)
- `[uwagi]` — zawężenie scenariuszy, znane ograniczenia środowiska

**Środowisko:** brak Dockera albo Chromium zatrzymuje pracę. Brak lokalnego
Supabase, `functions serve` albo kont ról nie blokuje pisania testów, ale
wynik nie może być `PASS`.

**Czego nie robi:** zmian w `src/**`, `supabase/**`, `shared/**`. Commitu.

### `/ps-e2e epik PS-{E} | {obszar} [uwagi]`

**Kiedy:** po wdrożeniu historyjek epiku, gdy chcesz pokryć je testami jedną
serią. Sam klucz epiku (`/ps-e2e PS-170`) też włącza ten tryb.

**Parametry:**
- `PS-{E}` albo `{obszar}` — klucz epiku w Jirze lub slug, np. `cooking-mode`
- `[uwagi]` — zawężenie zakresu, znane ograniczenia

**Przebieg:** lista zadań z Jiry (zapas: plik epiku) → historyjki w etapie
`zakonczone`, w kolejności wdrożenia z `project-summary.md` → preflight → mapa
kryteriów zmienionych przez późniejsze historyjki → jeden `ps-e2e-implementer`
na historyjkę, po kolei → przebieg wszystkich specy epiku (jedna runda napraw)
→ raport. Historyjki już pokryte dostają przegląd i uzupełnienie braków.

**Środowisko:** wymaga preflightu `PASS` i trzech kont ról, inaczej nie startuje.

**Bramki:** brak. Plan serii pojawia się w czacie, ale agent nie czeka. `FAIL`
jednej historyjki nie zatrzymuje serii; zatrzymuje ją awaria środowiska.

**Czego nie robi:** zmian w kodzie aplikacji, zapisu w Jirze, commita.
Szczegóły: `.cursor/skills/ps-e2e/epic.md`.

### `/ps-e2e-backlog [PS-{N} | obszar | P0 | P1 | P2] [ile]`

**Kiedy:** nadrabianie pokrycia z rejestru `docs/results/e2e/e2e-coverage.md`.

**Parametry:**
- bez argumentów — jedna pozycja o najwyższym priorytecie ze statusem `brak`
- `PS-{N}` — konkretna historyjka
- obszar — np. `recipes` (katalog w `e2e/specs/`)
- `P0` / `P1` / `P2` — filtr priorytetu
- `[ile]` — liczba pozycji; realizowane kolejno, nie równolegle

Każdą wybraną pozycję wykonuje jak `/ps-e2e`.

### `/ps-e2e-triage`

**Kiedy:** padły testy E2E i trzeba rozstrzygnąć: test, kod, środowisko,
niestabilność. Skill niczego nie naprawia (poza `test.fixme` przy błędzie
kodu po akceptacji ticketu).

**Warianty wywołania:**

| Wywołanie | Co robi |
|---|---|
| `/ps-e2e-triage` | pełny zestaw desktop + mobile, potem analiza |
| `/ps-e2e-triage smoke` | tylko `@smoke` |
| `/ps-e2e-triage {obszar}` | specy z `e2e/specs/{obszar}` |
| `/ps-e2e-triage PS-{N}` | testy z tagiem `@PS-{N}` |
| `/ps-e2e-triage raport [ścieżka]` | gotowy raport; domyślnie `test-results/results.json` |
| `/ps-e2e-triage ci [numer lub URL]` | raport z workflow `e2e.yml`; bez numeru — ostatni nieudany przebieg |

**Bramka:** akceptacja zapisu w Jirze (nowy błąd, komentarz, albo nic).
Tickety: typ `Błąd`, etykieta `e2e-triage`; błąd testu dodatkowo `e2e-test`.

Zmiany `fixme` trzeba scommitować przed `/next-task` (wymaga czystego drzewa).

### `/ps-code-review`

**Kiedy:** niezależna ocena zmian historyjki. Orkiestrator tego nie proponuje.

**Parametry (podaj w treści polecenia):**
- `PS-{N}`
- zakres: `api-db` (migracje, RLS, RPC, typy), `api-code` (funkcje, kontrakty),
  `api-tests` (testy backendu), `views` (Angular)
- opcjonalnie runda `r{R}` przy ponownym review

Przykład: `/ps-code-review PS-31 views`

Wynik: `docs/results/new-features/user-stories/PS-{N}/PS-{N}-{slug}-review-{api|views}-r{R}.md`
z werdyktem `AKCEPTACJA` albo `ZMIANY_WYMAGANE`. Reviewer nie zmienia kodu.

### `/ps-epic-review {obszar}`

**Kiedy:** krytyczna ocena zapisanej analizy epiku, zanim albo zamiast iść
dalej. Orkiestrator `/ps-new-epic` tego nie uruchamia.

**Parametry:** `{obszar}` — ten sam slug co przy `/ps-new-epic`.

Wynik: `docs/results/new-features/epics/{obszar}/{obszar}-analysis-review.md`.
Analizy nie zmienia.

### `/ps-retrospective PS-{N}`

**Kiedy:** po historyjce, gdy chcesz ocenić przebieg procesu: pytania, bramki,
weryfikację i aborty.

**Parametry:** `PS-{N}`.

Zapisuje retrospektywę przy historyjce, proponuje do 7 zmian w `.cursor/`
albo `docs/flow/`, pyta które wdrożyć. Nie commituje.

### `/guided-task [opis problemu lub zadania]`

**Kiedy:** praca mieszana — część robi agent, część Ty (panele, sekrety,
urządzenie, deploy, commit). Kończy się dopiero po Twoim jawnym „działa”
albo „gotowe”.

**Parametry:** opis zadania; bez opisu bierze ostatnią prośbę w rozmowie.

Agent sam: kod, lokalne testy, przeglądarka lokalna. Tobie zleca: deploy,
`git commit`/`push`, sekrety, logowanie do paneli, płatności. Jeden krok
ręczny na raz; po nim czeka na wynik.

### `/clarify-first [opis zadania]`

**Kiedy:** dowolne zadanie, zanim agent zacznie edycję. Najpierw czyta repo,
potem jedna sesja pytań z rekomendacjami, potem praca według odpowiedzi.

**Parametry:** opis; bez opisu bierze ostatnią prośbę w rozmowie.

Nie włącza się sam przy innych skillach. Możesz łączyć z opisem, np.
`/clarify-first popraw filtr na Explore`.

### `/skill-builder [efekt lub proces]`

**Kiedy:** chcesz zautomatyzować proces albo zmienić działanie istniejącego
skilla.

**Parametry:** oczekiwany efekt lub opis procesu; bez opisu bierze ostatnią
prośbę w rozmowie.

**Przebieg:** przegląd skilli, subagentów, hooków i reguł → krytyczna analiza
procesu z listą usprawnień → pytania jak w `/clarify-first` → projekt →
bramka → zapis → kontrola → aktualizacja tego przewodnika.

**Wynik:** nowy albo zaktualizowany skill w `.cursor/skills/`; po akceptacji
także subagent, hook lub reguła. Analiza może też wykazać, że skill nie jest
potrzebny.

**Bramki:** wybór usprawnień (w sesji pytań; wdraża tylko zaznaczone) i jedna
akceptacja projektu: `Zatwierdź i zapisz` /
`Zatwierdź, zapisz i przetestuj na subagencie` / `Popraw projekt` /
`Zatrzymaj się`.

**Czego nie robi:** commita, zmian w `~/.cursor/`, pełnego audytu przewodnika
(inne rozbieżności tylko zgłasza).

## Skille wewnętrzne

Tych skilli zwykle **nie wywołujesz**. Orkiestrator albo subagent czyta je
sam. Ręczne wywołanie omija bramki i preflight procesu.

| Skill | Kto używa | Po co |
|---|---|---|
| `ps-feature-conventions` | wszystkie procesy PS | ID, ścieżki, etapy, E2E, Jira, bramki, weryfikacja w przeglądarce |
| `ps-user-story` | `ps-story-analyst` w `/ps-new-feature` i `/next-task` | tryb `pytania`, potem `zapis` historyjki GWT |
| `ps-impl-plan` | `ps-impl-planner` | dwa plany (API + widoki) z historyjki |
| `ps-implement-api` | `ps-api-implementer` | backend według planu API |
| `ps-implement-view` | `ps-view-implementer` | widoki i Vitest według planu widoków |
| `ps-summary-update` | orkiestrator `/ps-new-feature` i `/next-task` | wiersz w `project-summary.md` + `generate-reference.ps1` |
| `ps-epic-analysis` | `ps-story-analyst` w `/ps-new-epic` | analiza obszaru, tryby `pytania` / `zapis` |
| `ps-epic-user-stories` | `ps-story-analyst` w `/ps-new-epic` | lista historyjek, potem zapis z kluczami z Jiry |

`ps-feature-conventions` nie ma `disable-model-invocation`: agent może go
doczytać bez `/`. Pozostałe wewnętrzne mają tę flagę.

## Subagenci

Orkiestrator uruchamia ich w świeżym kontekście. Reviewerów nie woła żaden
proces — tylko Ty.

| Subagent | Model | Uruchamia | Rola |
|---|---|---|---|
| `ps-story-analyst` | jak czat | `/ps-new-feature`, `/ps-new-epic`, `/next-task` | historyjka, analiza epiku, lista historyjek |
| `ps-impl-planner` | GPT-5.6 Luna | `/ps-new-feature`, `/next-task` | plany API i widoków; bez kodu aplikacji |
| `ps-api-implementer` | GPT-5.6 Luna | `/ps-new-feature`, `/next-task` | API, migracje, RPC, kontrakty, `deno test` |
| `ps-view-implementer` | GPT-5.6 Luna | `/ps-new-feature`, `/next-task` | Angular, Vitest, przejście ekranu w przeglądarce |
| `ps-bugfix-api` | jak czat | `/ps-bugfix`, `/next-task` (bug) | wąska naprawa backendu + 1 test regresyjny |
| `ps-bugfix-view` | jak czat | `/ps-bugfix`, `/next-task` (bug) | wąska naprawa frontendu + 1 test + przeglądarka |
| `ps-e2e-implementer` | GPT-5.6 Luna | `/ps-e2e`, `/ps-e2e-backlog`, bug `e2e-test` | specy Playwright; tylko `e2e/**` |
| `ps-e2e-analyst` | jak czat | `/ps-e2e-triage` | werdykt test vs kod; nic nie naprawia |
| `ps-code-reviewer` | Claude Sonnet 5.5 | tylko ręcznie | review API albo widoków |
| `ps-analysis-reviewer` | jak czat | tylko ręcznie | review analizy epiku |

`/ui-improvement`, `/feature-discovery`, `/guided-task`, `/clarify-first`,
`/skill-builder` i `/ps-retrospective` działają w głównym agencie, bez tych
subagentów.
`/skill-builder` może na Twoje życzenie przetestować wynik na ogólnym
subagencie.

Po `ps-api-implementer`, `ps-view-implementer`, `ps-bugfix-api` i
`ps-bugfix-view` hook weryfikuje wynik. Po `ps-e2e-implementer` — typecheck
i dotknięte specy. Przeglądarki hook nie otwiera.

## Hooki

Część działa zawsze w tle. Część agent uruchamia sam jako zwykły skrypt.

### Automatyczne (`.cursor/hooks.json`)

| Zdarzenie | Skrypt | Działanie |
|---|---|---|
| przed poleceniem powłoki | `guard-shell.ps1` | blokuje deploy i `git push --force` / `reset --hard`; pyta o `git push` i `supabase db reset` |
| przed zapisem pliku | `guard-paths.ps1` | blokuje `doc/`, `.env*`, `environment.production.ts`, `docs/prompts/` |
| po subagencie implementacji / bugfix | `verify-implementation.ps1` | lint/testy/build albo węższy zakres przy bugfix; przy historyjce dopisuje `…-verification.md`; przy `FAIL` każe poprawić (limit 2 pętli) |
| po `ps-e2e-implementer` | `verify-e2e.ps1` | typecheck E2E + dotknięte specy (albo `@smoke`, gdy zmieniły się page objecty / fixtures); w serii epiku tylko specy z tagiem bieżącej historyjki; dopisuje weryfikację historyjki |

### Uruchamiane przez agenta

| Skrypt | Parametry | Kiedy |
|---|---|---|
| `feature-stage.ps1` | `-Id PS-{N}` | etap historyjki: `analiza` → `plany` → `implementacja-api` → `implementacja-widokow` → `summary` → `zakonczone` |
| `preflight.ps1` | `-Stage api [-Migrations]`, `-Stage views`, `-Stage e2e` | narzędzia, Docker, porty, konta; przy API z `-Migrations` także dryf migracji |
| `smoke-functions.ps1` | `-Function nazwa1,nazwa2` | worker Edge Function po zmianie API |
| `generate-reference.ps1` | brak | odświeża `docs/results/project-reference.md` przy summary |
| `e2e-coverage.ps1` | bez przełączników; `-Update`; `-Next [-Priority] [-Area] [-Count]`; `-Id PS-{N}` | rejestr pokrycia E2E |
| `e2e-failures.ps1` | `-ResultsPath` (domyślnie `test-results/results.json`) | lista błędów dla `/ps-e2e-triage` |

`preflight.ps1` zawsze kończy się kodem 0. Status jest w tekście:
`PASS` albo `WYMAGA_WERYFIKACJI` z listą braków.

Porty lokalne: aplikacja `4200`, API `54331`, baza `54332`. Konta ról:
`.env.local` (szablon kluczy w `.env.example`). Haseł nie wklejaj do czatu.

## Typowa kolejność

1. Nie wiesz, co dalej: `/feature-discovery`. Nowy obszar:
   `/ps-new-epic {obszar} [opis]` → opcjonalnie `/ps-epic-review {obszar}`.
2. Historyjka z tablicy: `/next-task`. Historyjka wskazana z palca:
   `/ps-new-feature PS-{N}`.
3. Opcjonalnie: `/ps-code-review`, `/ps-retrospective PS-{N}`.
4. E2E: `/ps-e2e PS-{N}`, po całym epiku `/ps-e2e epik {obszar}`, albo
   `/ps-e2e-backlog`. Padnięte testy:
   `/ps-e2e-triage`.
5. Błąd poza tablicą: `/ps-bugfix [opis]`. Poprawka samego UI:
   `/ui-improvement [opis]`.
6. Konfiguracja, sekrety, wdrożenie ręczne: `/guided-task [opis]`.
7. Nowa automatyzacja albo zmiana procesu: `/skill-builder [efekt lub proces]`.

## Powiązane dokumenty

- Konwencje procesu: `.cursor/skills/ps-feature-conventions/SKILL.md`
- Przebieg historyjki: `docs/flow/flow-new-feature.md`
- Strategia E2E: `docs/results/e2e/e2e-strategy.md`
- Pisanie testów E2E: `e2e/README.md`
- Rejestr historyjek: `docs/results/project-summary.md`
