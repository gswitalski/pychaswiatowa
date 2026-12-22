---
name: ps-feature-conventions
description: Jedno źródło prawdy dla numeracji, slugów, ścieżek i etapów historyjek PychaŚwiatowa.
---
# Konwencje funkcjonalności

## Identyfikatory i ścieżki
- Historyjka ma ID `PS-{N}` zgodne z Jirą; slug jest angielski, `kebab-case`,
  ok. pięciu słów, ustalany raz. Epic ma slug obszaru (np. `premium-users`).
- `PS-{N}-{slug}` oznacza:
  - historyjka: `docs/results/new-features/user-stories/PS-{N}/PS-{N}-{slug}-user-story.md`
  - plan API: `docs/results/impl-plans/endpoints/PS-{N}-{slug}-api-implementation-plan.md`
  - plan widoków: `docs/results/impl-plans/views/PS-{N}-{slug}-view-implementation-plan.md`
  - weryfikacja z hooka: `…/user-stories/PS-{N}/PS-{N}-{slug}-verification.md`
  - retrospektywa (tylko na żądanie): `…/PS-{N}-{slug}-retrospective.md`
  - review (tylko ręczne): `…/PS-{N}-{slug}-review-{api|views}-r{R}.md`
- Epiki: `docs/results/new-features/epics/{obszar}/{obszar}-{analysis|analysis-review|user-stories}.md`.
- Kontrakty: `shared/contracts/types.ts`.
- E2E: `docs/results/e2e/e2e-strategy.md`, `docs/results/e2e/e2e-coverage.md`,
  weryfikacja E2E dopisywana do `…/PS-{N}-{slug}-verification.md`.
- Dokumentacja projektu (`docs/results/`): `project-summary.md` (rejestr, jeden wiersz
  na historyjkę), `project-brief.md` (skrót dla planerów), `project-reference.md`
  (generowany z kodu przez `.cursor/hooks/generate-reference.ps1`, nie edytuj ręcznie),
  `project-prd.md` (PRD, stabilny).

## Etap
Etap ustala skrypt `.cursor/hooks/feature-stage.ps1 -Id PS-{N}` (analiza →
plany → implementacja-api → implementacja-widokow → summary → zakonczone).
Nie ustalaj etapu ręcznym przeglądem plików.

## Statusy i testy
- Status weryfikacji: `PASS`, `FAIL`, `NIE_WYKONANO`, `WYMAGA_WERYFIKACJI`.
  `NIE_WYKONANO` nie jest równoważne z `PASS`.
- Testy automatyczne w procesie historyjki to Vitest (Angular) i `deno test`
  (Edge Functions). Testy E2E (Playwright, `e2e/**`) są osobnym, opcjonalnym
  artefaktem: piszą je tylko `/ps-e2e` i `/ps-e2e-backlog` (agent `ps-e2e-implementer`),
  nigdy implementery, bugfixy ani `next-task` (zob. „Testy E2E”). Wyjątki wynikają z
  `/ps-e2e-triage`: naprawa testu z ticketu `e2e-test` i zdejmowanie `test.fixme`.
- Zmieniony ekran sprawdzasz osobno w przeglądarce (sekcja niżej). To nie jest
  test E2E i nie zastępuje Vitest.

## Testy E2E
Strategia i plan wdrożenia: `docs/results/e2e/e2e-strategy.md`; rejestr pokrycia:
`docs/results/e2e/e2e-coverage.md` (stan liczy `.cursor/hooks/e2e-coverage.ps1`);
przewodnik pisania: `e2e/README.md`.
- **Gdzie:** `e2e/specs/{obszar}/{slug}.spec.ts` (obszary jak w `src/app/pages`),
  page objecty w `e2e/pages/`, fixtures w `e2e/fixtures/`, narzędzia w `e2e/support/`.
- **Tagi w tytule testu:** `@PS-{N}` (obowiązkowy, po nim liczone jest pokrycie),
  `@smoke` (krytyczna ścieżka, odpalana na każdym PR), `@mobile` (uruchamiany
  także w projekcie mobilnym) albo `@mobile-only`.
- **Scenariusze:** z historyjki (GWT) i sekcji „Scenariusze E2E” planu widoków.
  Test nie powstaje, gdy scenariusz oznaczono „ręcznie”.
- **Dane:** seedy są tylko do odczytu; test tworzy własne dane przez `testData`
  i sprząta. Testy zmieniające konto (wylogowanie, hasło) używają
  `testData.createUser()`, nie wspólnych kont ról.
- **Usługi zewnętrzne** (AI, Stripe, Google OAuth, e-mail) są zawsze stubowane
  (`e2e/support/stubs.ts`); niezastubowane wywołanie oblewa test.
- **Statusy:** `PASS`, `FAIL`, `NIE_WYKONANO` (np. pominięty z powodu braku konta
  roli lub środowiska). Pominięcie bez `fixme` nigdy nie jest `PASS`.
- **Środowisko:** `.cursor/hooks/preflight.ps1 -Stage e2e` (lokalny Supabase z
  `supabase functions serve`, Chromium Playwright, trzy konta w `.env.local`).
- **Rejestr:** po zapisaniu testu `e2e-coverage.ps1 -Update` ustawia status
  wiersza; ręcznie zmieniasz tylko `Priorytet`, `ręcznie` i `nie dotyczy`.
- **Triaż błędów:** `/ps-e2e-triage` (agent `ps-e2e-analyst`) rozstrzyga, czy winny
  jest test, czy kod. Tickety mają typ `Błąd` i etykietę `e2e-triage`, błędy testów
  dodatkowo `e2e-test`. Test z błędem kodu dostaje `test.fixme` z komentarzem
  `// e2e-bug: PS-{N} — …`, usuwanym przy naprawie tego buga.

## Weryfikacja w przeglądarce
Przejście zmienionego ekranu narzędziem `cursor-ide-browser`. Hook
`verify-implementation.ps1` przeglądarki nie otwiera — robi to agent przed
zakończeniem. `FAIL` i `NIE_WYKONANO` blokują „gotowe”. Brak ekranu (sama
migracja albo funkcja bez widoku): pomiń i napisz „nie dotyczy”.

Konta czytaj z `.env.local` (szablon kluczy: `.env.example`). Nie wypisuj haseł
w czacie, raporcie, diffie ani artefaktach. Pusty klucz: `NIE_WYKONANO` z nazwą
klucza.
- zwykły użytkownik: `TEST_USER_EMAIL` / `TEST_USER_PASSWORD`
- premium: `TEST_PREMIUM_EMAIL` / `TEST_PREMIUM_PASSWORD`
- administrator: `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD`

Rola: trasa `/admin` → administrator; ekran premium → premium; inna zalogowana
trasa → zwykły; gość → bez logowania. Gdy scenariusz dotyczy odmowy dostępu,
sprawdź też konto, które nie powinno wejść.

Aplikacja: `http://localhost:4200` (`npm start`), API lokalne
`http://127.0.0.1:54331`. Gdy port nie odpowiada, uruchom brakujący proces.
Gdy się nie uda: `NIE_WYKONANO` z powodem.

Przed pierwszym wywołaniem pobierz schemat namespace `cursor-ide-browser`
(`GetDynamicTools`), potem `CallDynamicTool`:
1. `browser_tabs` z `action: list`.
2. `browser_navigate` na `http://localhost:4200/login` (gość: od razu na trasę).
3. `browser_lock` z `action: lock` na czas przejścia.
4. Inna sesja niż potrzebna rola: menu użytkownika → „Wyloguj się”. Logowanie:
   pola „Email” i „Hasło”, przycisk „Zaloguj się”. Potem trasa zmiany.
5. Wejście jak użytkownik: klik, wpisanie, zapis. Oceniaj wynik na stronie.
   Po istotnym kroku `browser_snapshot`. Zrzut ekranu co najwyżej raz, gdy
   snapshot nie rozstrzyga wyglądu. Szerokość 1280; szerokość 375 tylko, gdy
   zmiana dotyczy układu.
6. `browser_lock` z `action: unlock`.

Brak narzędzia `cursor-ide-browser` u subagenta: `NIE_WYKONANO` z tym powodem.
Orkiestrator (`ps-new-feature`, `ps-bugfix`, `next-task`) wykonuje wtedy to
samo przejście sam i nadpisuje status.

## Pytania do użytkownika
Pytania zadajesz tylko w analizie wymagań (max 2 rundy; w epiku `ps-new-epic`
max 3 rundy) i opcjonalnie raz przed planami implementacji (tylko blokery).
Subagent w trybie `pytania` niczego nie
zapisuje i zwraca `STATUS: PYTANIA` (2–5 pytań) albo `STATUS: BRAK_PYTAŃ`,
a do tego listy `Założenia` i `Otwarte kwestie`. Przed pytaniem sprawdź w kodzie,
migracjach i RLS fakty, na których opierają się opcje; równoważne opcje połącz.

Pytaj tylko o to, czego nie rozstrzyga kod ani opis i co zmienia wynik. Resztę
rozstrzygnij wariantem rekomendowanym i zapisz jako „Założenie”. Pytanie musi być
zrozumiałe bez otwierania plików:
1. **Tytuł** — jedno zdanie w języku funkcjonalności.
2. **Kontekst** — 1–3 zdania: jak system działa dziś i czego brakuje.
3. **Opcje** — 2–3, każda jednym zdaniem ze skutkiem widocznym dla
   użytkownika/zespołu i jej ceną; bez skrótów z artefaktów (`API-1`, `G4`).
4. **Rekomendacja** — jedna opcja i powód w jednym zdaniu.

Runda 2 (i 3 w epiku) wynika wyłącznie z odpowiedzi z poprzedniej rundy
(sprzeczności, odpowiedzi „Inna”, skutki decyzji) i nie powtarza pytań
rozstrzygniętych. Orkiestrator zadaje
pytania rundy jedną sesją `AskQuestion`, przekazując treść subagenta bez
skracania sensu. Po limicie rund pozostałe kwestie stają się założeniami.

## Bramki akceptacji
Dla historyjki są trzy (epik ma osobną bramkę, zob. „Bramka epiku”): po historyjce, po planach implementacji i na końcu (po API, widokach i
summary). Orkiestrator pokazuje krótkie podsumowanie (artefakty, statusy,
założenia) i pyta przez `AskQuestion`: `Kontynuuj`, `Zatrzymaj się` (proces
wznawia to samo polecenie) albo `Inna` (własna instrukcja; wykonaj i ponów bramkę).
Awarie narzędzi nie są bramką: zastosuj procedurę awaryjną i zapisz status.

## Bramka epiku
`ps-new-epic` ma jedną bramkę: akceptację listy historyjek (po rundach pytań i
analizie, przed zapisem w Jirze). Opcje: `Zatwierdź i zapisz w Jirze`, `Popraw
listę` (własna instrukcja; wykonaj i ponów bramkę; poprawki nie zużywają limitu
rund pytań) albo `Zatrzymaj się` (nic nie zapisuj w Jirze).

## Jira (projekt PS)
- Site `gswitalski.atlassian.net`; `cloudId` wyznacz przez
  `getAccessibleAtlassianResources`. Typy: `Story` (id 10145), `Epik` (id 10045),
  `Błąd` (id 10079).
- Statusy po **id**, nigdy po nazwie: „Do zrobienia” = `10039`, „W toku” =
  `10040`, „Gotowe” = `10041`. JQL po nazwie (`status = "Do zrobienia"`) zwraca
  w tym projekcie błąd walidacji, więc używaj `status = 10039`. Przejście
  wykonuj przez `listJiraIssueTransitions` i wybór przejścia, którego status
  docelowy ma dany id.
- Klucz `PS-{N}` nadaje Jira przy tworzeniu zadania. Historyjka z epiku dostaje
  go dopiero po zapisie w Jirze.
- Zapis w Jirze wolno wykonać tylko po akceptacji użytkownika (bramka epiku,
  bramka `ps-e2e-triage`, zmiana statusu na „W toku” w `next-task`).

## Poprawki UI
Skill `ui-improvement` (tylko frontend) zapisuje plan w
`docs/results/ui-improvements/{slug}/{slug}-ui-plan.md`; slug angielski,
`kebab-case`, ok. czterech słów, ustalany raz. Bez `PS-N` i bez wpisu w
`project-summary.md`. Pytania zadaje w formacie z sekcji „Pytania do
użytkownika” (max 2 rundy); ograniczenie pytań do analizy wymagań go nie
dotyczy. Jedna bramka: akceptacja planu.

## Limity rozmiaru
Historyjka ≤ ~15 KB, każdy plan implementacji ≤ ~10 KB. Plany odwołują się do
scenariuszy GWT po numerze, nie przepisują historyjki, a SQL/RLS cytują dosłownie
tylko tam, gdzie błąd byłby kosztowny.

Nie twórz plików w `doc/**` ani z małymi literami `ps-`.
