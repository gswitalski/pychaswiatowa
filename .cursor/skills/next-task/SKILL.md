---
name: next-task
description: Pobiera najwyższe zadanie z kolumny „Do zrobienia” w Jirze (projekt PS), zakłada gałąź PS-N z develop, realizuje je jak ps-new-feature (historyjka) lub ps-bugfix (bug), czeka na ręczną weryfikację, scala do develop, wypycha i pilnuje pipeline na stagingu.
disable-model-invocation: true
---
# Następne zadanie z Jiry

Wywołanie: `/next-task`. Całość: **Jira → gałąź PS-N → implementacja (jak
`ps-new-feature` albo `ps-bugfix`) → testy → ręczna weryfikacja → merge do
`develop` + push → kontrola pipeline → ewentualne poprawki**. Na tym praca się
kończy.

## Zasady
1. Przeczytaj `ps-feature-conventions` oraz skill właściwego procesu
   (`ps-new-feature` dla historyjki, `ps-bugfix` dla buga) i stosuj go ze
   zmianami opisanymi niżej. Gdzie ten skill milczy, obowiązuje `ps-new-feature`
   / `ps-bugfix`.
2. **Zatrzymujesz się tylko w czterech miejscach:**
   - sesja pytań (historyjka: etap 1 i opcjonalnie blokery przed planami;
     bug: jedna sesja po diagnozie),
   - bramka po planach API i widoków (tylko historyjka),
   - bramka ręcznej weryfikacji po testach (etap 6),
   - bramka po błędzie, którego nie da się naprawić (etap 8) albo gdy zadanie
     wymaga decyzji (etap 1–2).
   Bramki po historyjce i bramki końcowej z `ps-new-feature` **nie ma**; jej
   rolę przejmuje bramka ręcznej weryfikacji.
3. **Nigdy nie dotykaj produkcji:** żadnych operacji na `main`, żadnego
   merge/PR/push do `main`, żadnego uruchamiania `main-deploy.yml`
   (`gh workflow run` ani inaczej), żadnych komend deploy (`supabase functions
   deploy`, `supabase db push`, `supabase secrets set`, `firebase deploy`).
   Wdrożenie na staging robi wyłącznie CI po pushu do `develop`.
4. `git push` wymaga potwierdzenia użytkownika przez hook `guard-shell`; nie
   próbuj go obchodzić. Nigdy `--force` ani `git reset --hard`.
5. Reviewerzy (`ps-code-reviewer`, `ps-analysis-reviewer`) i retrospektywa nie
   należą do procesu. Testy jednostkowe: Vitest i `deno test`. Nie pisz ani nie
   uruchamiaj Playwright (`e2e/**`); testy E2E użytkownik zleca osobno
   (`/ps-e2e PS-{N}`, `/ps-e2e-backlog`). Wyjątki: bug z etykietą `e2e-test`
   (etap 3) i zdejmowanie `test.fixme` z kluczem buga (`ps-bugfix`, zasada 1).
   Zmieniony ekran i tak przechodzisz w przeglądarce (`ps-feature-conventions`).
6. Jira służy do **odczytu**; jedyna dozwolona zmiana to przejście zadania na
   „W toku” (etap 2). Pozostałe statusy zmienia użytkownik.

## Etapy
1. **Pobranie zadania (Jira, MCP Atlassian).**
   - `GetDynamicTools` z namespace `atlassian` (lub wzorcem `jira|atlassian`).
     Brak namespace lub status `needsAuth`: uwierzytelnij przez `mcp_auth`
     (zob. opis `GetDynamicTools`); gdy nadal niedostępny, zatrzymaj się i podaj
     użytkownikowi instrukcję:
     1. Cursor Settings → Tools & MCP → włącz serwer `atlassian` (wpis jest w
        `.cursor/mcp.json`, URL `https://mcp.atlassian.com/v2/mcp`).
     2. Kliknij „Connect”/„Authenticate” i zaloguj się kontem Atlassian z
        dostępem do `gswitalski.atlassian.net`; zatwierdź zgodę OAuth.
     3. Uruchom `/next-task` ponownie (serwer musi pokazywać narzędzia Jira).
   - Wyznacz `cloudId` dla `gswitalski.atlassian.net` (narzędzie listujące
     dostępne zasoby Atlassian), potem wyszukaj JQL:
     `project = PS AND status = 10039 ORDER BY Rank ASC`
     (status „Do zrobienia” po **id**: zapytanie po nazwie zwraca w tym projekcie
     błąd walidacji, zob. „Jira” w `ps-feature-conventions`; kolejność rankingu
     tablicy 35; najwyższe zadanie jest pierwsze). Pobierz
     pola: klucz, typ, tytuł, opis, komentarze, etykiety.
   - Pusta kolumna: napisz to jednym zdaniem i zakończ.
   - Weź pierwsze zadanie, którego typ to **historyjka** (`Story`,
     `Historyjka`, `User Story`) albo **bug** (`Bug`, `Błąd`). Inne typy
     (Task, Epic, Sub-task) pomiń i wymień je w raporcie jako pominięte.
     Brak pasującego zadania: zakończ z listą pominiętych.
   - `PS-N` = klucz zadania; tytuł i opis z Jiry są wejściem procesu (opis
     historyjki dla `ps-story-analyst`, opis bugu dla diagnozy).
2. **Gałąź.**
   - Sprawdź `git status --porcelain` i `git branch --list PS-N` oraz
     `git branch -r --list origin/PS-N`. Niepuste drzewo robocze lub istniejąca
     gałąź `PS-N`: **zatrzymaj się i zapytaj** użytkownika (nie przełączaj się,
     nie nadpisuj, nie stashuj).
   - `git switch develop`, `git pull --ff-only origin develop`,
     `git switch -c PS-N`. Pull niemożliwy fast-forwardem: zatrzymaj się.
   - Przejdź w Jirze na „W toku” (`listJiraIssueTransitions`, potem przejście,
     którego status docelowy ma id `10040`; nie szukaj po nazwie). Brak takiego
     przejścia: zaznacz w raporcie i kontynuuj.
3. **Proces według typu.**
   - **Historyjka** (jak `ps-new-feature`, ID `PS-N`, etapy z
     `feature-stage.ps1`):
     1. Historyjka: rundy pytań `ps-story-analyst` (maks. 2) i zapis. **Bez
        bramki po zapisie**; od razu etap planów.
     2. Plany: `ps-impl-planner`; ewentualne blokery jedną sesją pytań.
        **Bramka po planach:** pokaż założenia planów, zmiany historyjki i
        „Czynności ręczne” z planu API; opcje `Kontynuuj`, `Zatrzymaj się`,
        `Inna`.
     3. Implementacja API (`preflight.ps1 -Stage api -Migrations`,
        `ps-api-implementer`) i widoków (`preflight.ps1 -Stage views`,
        `ps-view-implementer`) oraz `ps-summary-update`, dokładnie jak w
        `ps-new-feature`; dalej bez pytań (poza bezpieczeństwem danych:
        dryf migracji i `supabase db reset`).
   - **Bug** (jak `ps-bugfix`): diagnoza, **jedna sesja pytań** (lub jej
     pominięcie przy jednoznacznym buggie), zlecenie `ps-bugfix-api` /
     `ps-bugfix-view`, bez historyjki, planów i `feature-stage.ps1`. Wąska
     weryfikacja z `ps-bugfix` jest zastąpiona pełną z etapu 4.
   - **Bug z etykietą `e2e-test`** (wadliwy test, z `/ps-e2e-triage`): zamiast
     `ps-bugfix` uruchom `preflight.ps1 -Stage e2e`, potem `ps-e2e-implementer`
     (`ps-e2e`, sekcja „Naprawa istniejącego testu”) z kluczem i opisem ticketu.
     Zmiany tylko w `e2e/**`. Etapy 4 i 5 zastępuje: `npm run test:e2e:typecheck`
     i padające dotąd specy (`PASS` z hooka `verify-e2e` wystarcza); bez testów
     jednostkowych i przeglądarki. Gdy subagent uzna, że winna jest aplikacja:
     zatrzymaj się i zapytaj.
4. **Pełna weryfikacja (historyjka i bug).** Uruchom, nie powtarzając tego, co
   hook `subagentStop` już zakończył `PASS` dla bieżącego stanu kodu:
   - `npm run test:run` (Vitest, całość),
   - `deno test --allow-all --unstable --node-modules-dir=none supabase/functions`
     (jak w CI),
   - `npm run lint` i `npm run build` (bramki CI; dla historyjki zwykle
     zrobił je hook).
   Brak Deno lokalnie lub inny brak narzędzia: status `WYMAGA_WERYFIKACJI` z
   powodem (nie `PASS`). `FAIL` napraw (subagent właściwej warstwy), uruchom
   test ponownie; nie przechodź do etapu 5 z `FAIL` ani `NIE_WYKONANO`.
   - Przeglądarka, gdy zmianę widać na ekranie: nie powtarzaj jej, jeśli
     subagent ma już `PASS` dla bieżącego diffa. Inaczej wykonaj ją sam
     (`ps-feature-conventions`, sekcja „Weryfikacja w przeglądarce”). Brak
     ekranu: „nie dotyczy”. `FAIL` i `NIE_WYKONANO` blokują etap 5 tak samo
     jak testy.
5. **Testy dla zmian.** Historyjka: Vitest i `deno test` dla nowego kodu
   dodają implementery zgodnie z planami; bug: jeden test regresyjny w
   istniejącym pliku testowym. Upewnij się, że testy powstały, zanim
   uruchomisz etap 4.
6. **Bramka ręcznej weryfikacji.** Pokaż krótko: zadanie (klucz, tytuł), typ,
   zmienione obszary (`git diff --stat`), tabelę statusów testów, założenia,
   „Czynności ręczne” (historyjka). Zapytaj przez `AskQuestion`:
   `Akceptuję` (commit, merge i push), `Zgłaszam błąd` (opis wpisuje
   użytkownik) albo `Inna`. Dopóki nie ma akceptacji, **nic nie commituj**.
   - `Zgłaszam błąd`: zdiagnozuj i napraw jak w `ps-bugfix` (bez nowej sesji
     pytań, o ile opis jest jednoznaczny; subagent warstwy), powtórz etap 4 i
     ponów bramkę.
7. **Commit, merge, push (po akceptacji).**
   - Na gałęzi `PS-N`: `git add` tylko plików zadania, commit w stylu
     repozytorium (angielski, conventional: `feat: …` / `fix: …`, bez `PS-N`
     w prefiksie typu; klucz zadania może być w treści).
   - `git switch develop`, `git pull --ff-only origin develop`,
     `git merge --no-ff PS-N`. Konflikt: **zatrzymaj się** i opisz go; nie
     rozstrzygaj na ślepo. Gałąź `PS-N` zostaje (nie usuwaj jej).
   - `git push origin develop` (użytkownik potwierdza przez hook). Nie pushuj
     gałęzi `PS-N` ani `main`.
8. **Pipeline po pushu.**
   - Znajdź przebieg dla pushniętego SHA:
     `gh run list --branch develop --workflow staging-deploy.yml --limit 5
     --json databaseId,headSha,status,conclusion,url` (wybierz po `headSha`
     z `git rev-parse HEAD`; gdy jeszcze nie ma, odczekaj i ponów
     kilkukrotnie). Obserwuj: `gh run watch <id> --exit-status` (przy braku
     wyniku w jednym wywołaniu ponawiaj krótkimi interwałami).
   - Ten sam push uruchamia E2E smoke: znajdź i obserwuj go tak samo
     (`--workflow e2e.yml`, ten sam `headSha`). Nie blokuje wdrożenia, ale
     zadanie kończy się dopiero po wyniku obu przebiegów.
   - Sukces (oba przebiegi; w `staging-deploy.yml` wszystkie joby:
     lint/testy/build, Deno, deploy backendu i frontendu): przejdź do etapu 9.
   - Porażka E2E: `gh run view <id> --log-failed`. Błąd aplikacji napraw jak
     błąd kodu niżej (wspólny limit 3 prób). Gdy winny jest test albo
     przyczyna jest niejasna: nie zmieniaj `e2e/**`, zatrzymaj się z raportem
     i wskaż `/ps-e2e-triage ci <id>`.
   - Porażka: `gh run view <id> --log-failed`, ustal przyczynę. Jeśli to błąd
     kodu lub testu, napraw go (subagent właściwej warstwy, lokalna
     weryfikacja jak w etapie 4), zrób commit `fix: …` **bezpośrednio na
     `develop`**, wypchnij (potwierdzenie) i sprawdź pipeline ponownie.
     **Maksymalnie 3 próby napraw**; potem zatrzymaj się z raportem (job,
     krok, błąd, co próbowano).
   - Porażka nie z kodu (sekrety, uprawnienia, niedostępność usług, deploy):
     nie naprawiaj; zatrzymaj się z raportem i wskazaniem, co zrobić ręcznie.
9. **Raport końcowy i koniec.** Maks. ~10 linii: zadanie i typ, gałąź i commit
   merge, wyniki wdrożenia i E2E smoke (z linkami do przebiegów), wykonane naprawy, pominięte
   zadania, „Czynności ręczne” (historyjka), założenia. Poinformuj, że zmiany
   są na stagingu i że praca agenta na tym się kończy.
   - Gdy użytkownik w tej samej rozmowie zgłosi błąd po weryfikacji na
     stagingu: napraw go jak w bramce etapu 6 (diagnoza, subagent, pełne
     testy), a po jego akceptacji wykonaj etapy 7–9 dla poprawki
     (`fix: …` na `develop`, push, pipeline). Limit 3 prób dotyczy napraw
     samego pipeline w jednym przebiegu.

## Awarie
Awarie narzędzi (brak Dockera, Deno, Supabase CLI) nie są pytaniem: zastosuj
procedurę z `ps-new-feature` i zapisz status `WYMAGA_WERYFIKACJI`/`NIE_WYKONANO`.
Pytaj dopiero na bramce, gdy etap jest zablokowany.
