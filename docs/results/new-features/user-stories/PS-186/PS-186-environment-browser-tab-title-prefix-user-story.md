# PS-186: Przedrostek środowiska w tytule zakładki

Źródło: [PS-186 — „Nazwy zakłdek rózne w zaleźności od środowiska”](https://gswitalski.atlassian.net/browse/PS-186).

Slug: `environment-browser-tab-title-prefix`.

Typ w Jirze: Story.

## Cel

Jako osoba korzystająca z PychaŚwiatowa lokalnie albo na stagingu chcę widzieć na zakładce przeglądarki przedrostek środowiska przed dotychczasowym tytułem, abym od razu odróżnił kartę lokalną i stagingową od produkcji. Na produkcji tytuł zostaje jak dziś.

## Zakres

W zakresie:

- Lokalnie, gdy aplikacja jest otwarta na tym komputerze albo w tej samej sieci lokalnej, każdy dotychczasowy tytuł karty dostaje przedrostek „L - ” (litera, spacja, myślnik, spacja). Przykłady: „L - PychaŚwiatowa”, „L - Żurek”.
- Na stagingu ten sam dotychczasowy tytuł dostaje przedrostek „S - ”. Przykłady: „S - PychaŚwiatowa”, „S - Żurek”.
- Na produkcji, w tym `pychaswiatowa.pl` i `pychaswiatowa.web.app`, tytuł zostaje bez przedrostka.
- Przedrostek stoi przed każdym obecnym tytułem: marką poza szczegółami, przyciętą nazwą dania na szczegółach przepisu i w trybie Gotuj oraz tytułem książki na publicznej stronie książki.
- Ten sam przedrostek widzą gość, zwykłe konto, premium i administrator.
- Testy jednostkowe tytułu uwzględniają przedrostek. Bez zmian API, kontraktów, migracji i RLS.

Poza zakresem:

- Zmiana dotychczasowych reguł tytułu poza dołożeniem przedrostka (marka, nazwa dania, tytuł książki, powrót do marki przy braku nazwy).
- Manifest PWA (`name` i `short_name`: „Pychaswiatowa”), Open Graph i `meta description`.
- Nagłówki na stronie: `h1`, tytuł przepisu, tytuł książki.
- Zmiana statycznego `<title>` w pierwszym HTML. Na produkcji pierwszy HTML i późniejszy tytuł zostają bez przedrostka.
- Testy E2E.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- `BrowserTabTitleService` ustawia tytuł przez Angular `Title`. Marka to `BRAND_TITLE` = „PychaŚwiatowa”. Pusta albo nieznana nazwa wraca do marki. Szczegóły `/recipes/:id-:slug` i `/explore/recipes/:id-:slug` oraz tryb Gotuj na tych ścieżkach pokazują przyciętą `recipe.name`. Publiczna książka `/cookbooks/:id` po udanym odczycie pokazuje tytuł książki przez `setRecipeTitle`. Poza tymi widokami, przy ładowaniu bez nazwy i przy błędzie zakładka wraca do marki.
- Statyczny `<title>` w `src/index.html` to „PychaŚwiatowa”. Manifest PWA ma `name` i `short_name` „Pychaswiatowa”.
- `environment.development.ts` i `environment.ts` mają `production: false` i lokalne API. `ng build` podmienia plik na `environment.production.ts` z `production: true`. Staging (`staging-deploy.yml`) i produkcja (`main-deploy.yml`) dziś wstawiają ten sam kształt konfiguracji: `production: true` oraz adres i klucz bazy. Flaga produkcji i adres bazy nie odróżniają lokalnego `ng build` od stagingu i produkcji.
- Testy `browser-tab-title.service.spec.ts` oczekują tytułu bez przedrostka.

Zależności: PS-113 (marka i nazwa przepisu na zakładce), tryb Gotuj (PS-171), publiczna książka (PS-144).

## Reguły

- **R1. Kształt.** Przedrostek to dokładnie „L - ” albo „S - ”, potem dotychczasowy tytuł bez zmian. Tytuł ma co najwyżej jeden przedrostek.
- **R2. Kolejność rozpoznania.** Najpierw lokalne otwarcie → „L - ”. Potem oznaczony staging → „S - ”. W pozostałych przypadkach (produkcja) bez przedrostka.
- **R3. Lokalnie.** Lokalne otwarcie to host `localhost`, `127.0.0.1`, `[::1]` albo prywatny adres IP (np. `192.168.x.x`, a także `10.x.x.x` i `172.16.x.x`–`172.31.x.x`). Dotyczy `ng serve` i lokalnie otwartego `ng build`. Ten sam build otwarty na hoście produkcyjnym zostaje bez przedrostka.
- **R4. Staging.** Staging dostaje „S - ” tylko gdy wdrożenie oznaczy środowisko w konfiguracji aplikacji. To szczegół realizacji; sama flaga `production: true` i adres bazy nie wystarczą.
- **R5. Dotychczasowy tytuł.** Marka, przycięta nazwa dania, tytuł książki i powrót do marki zostają jak dziś. Historyjka dokłada wyłącznie przedrostek.
- **R6. Osoby i nagłówki.** Rola nie zmienia tytułu. Nagłówki na stronie zostają bez przedrostka.

## Kryteria akceptacji (Given–When–Then)

Wspólna reguła, o ile scenariusz nie mówi inaczej: po starcie aplikacji tytuł karty to przedrostek środowiska plus dotychczasowy tytuł z R5; produkcja nie dokłada przedrostka.

1. **Lokalna marka.** *Given* aplikacja otwarta lokalnie (`localhost`, `127.0.0.1` albo `[::1]`), *When* osoba jest na stronie innej niż szczegóły przepisu, tryb Gotuj z znaną nazwą albo udana strona książki, *Then* tytuł karty to „L - PychaŚwiatowa”.
2. **Lokalna nazwa dania i książka.** *Given* to samo lokalne otwarcie i przepis „Żurek” albo książka o znanym tytule, *When* szczegóły, tryb Gotuj albo strona książki pokażą tę nazwę, *Then* tytuł to „L - Żurek” albo „L - ” plus tytuł książki. Nagłówek na stronie zostaje bez przedrostka.
3. **Lokalny build i sieć lokalna.** *Given* lokalny `ng build` otwarty na `localhost` albo aplikacja otwarta z telefonu pod prywatnym adresem IP komputera, *When* strona się uruchomi, *Then* tytuł ma przedrostek „L - ”. *Given* ten sam build otwarty na hoście produkcyjnym, *When* strona się uruchomi, *Then* przedrostka nie ma.
4. **Staging.** *Given* wdrożenie stagingu z oznaczonym środowiskiem, *When* osoba otwiera markę, przepis „Żurek” albo książkę, *Then* tytuł to „S - PychaŚwiatowa”, „S - Żurek” albo „S - ” plus tytuł książki.
5. **Produkcja bez zmian.** *Given* produkcja, w tym `pychaswiatowa.pl` i `pychaswiatowa.web.app`, *When* osoba otwiera te same widoki, *Then* tytuł zostaje dotychczasowy: „PychaŚwiatowa”, „Żurek” albo tytuł książki, bez „L - ” i bez „S - ”.
6. **Pierwszy HTML.** *Given* dowolne środowisko, *When* przeglądarka czyta `<title>` zanim aplikacja ustawi tytuł, *Then* napis to „PychaŚwiatowa”. *When* aplikacja wystartuje lokalnie albo na stagingu, *Then* tytuł dostaje właściwy przedrostek. Na produkcji pierwszy HTML i późniejszy tytuł zostają bez przedrostka.
7. **Pusta nazwa i kolejne zmiany.** *Given* lokalne albo stagingowe otwarcie, *When* nazwa przepisu albo tytuł książki jest pusty, nieznany albo strona wraca do marki, *Then* tytuł to przedrostek plus „PychaŚwiatowa”. *When* tytuł zmienia się ponownie (inna strona, inny przepis, wyjście z Gotuj), *Then* przedrostek nie dubluje się.
8. **Role i zakres poza kartą.** *Given* gość, zwykłe konto, premium albo administrator na tym samym środowisku, *When* otwierają ten sam widok, *Then* widzą ten sam tytuł. Manifest PWA, Open Graph, `meta description` i nagłówki na stronie zostają jak przed historyjką.

## Przypadki brzegowe

- Białe znaki na końcach nazwy dania albo tytułu książki nadal znikają; przedrostek dokleja się do przyciętego tekstu.
- Przejście ze szczegółów do trybu Gotuj i z powrotem zostawia dotychczasową nazwę dania; lokalnie i na stagingu z jednym przedrostkiem.
- Dwie karty przeglądarki mają niezależne tytuły; każda dostaje przedrostek swojego środowiska.
- Otwarcie stagingu albo produkcji z adresu lokalnego (tunel na `localhost`) liczy się jako lokalne otwarcie i dostaje „L - ”, bo R2 stawia lokalne otwarcie przed oznaczeniem stagingu.
- Host spoza listy lokalnej i bez oznaczenia stagingu zostaje bez przedrostka.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Lokalnie przedrostek to „L - ”, na stagingu „S - ” (litera, spacja, myślnik, spacja), potem dotychczasowy tytuł. Przykład: „L - PychaŚwiatowa” i „S - Żurek”.
2. Przedrostek stoi przed każdym obecnym tytułem, także przed nazwą przepisu („Żurek”) i tytułem książki.
3. Przedrostek L pojawia się zawsze, gdy aplikacja jest otwarta lokalnie na komputerze, także po lokalnym `ng build`.

Założenia z analizy, włączone do zakresu:

- A1. Obecne reguły tytułu zostają: marka „PychaŚwiatowa” poza szczegółami; przycięta nazwa dania na szczegółach przepisu i w trybie Gotuj; tytuł książki na publicznej stronie książki. Historyjka dokłada wyłącznie przedrostek środowiska.
- A2. Produkcja (wdrożenie na żywo, w tym `pychaswiatowa.pl` i `pychaswiatowa.web.app`) zostaje bez przedrostka.
- A3. Staging i produkcja dziś budują się tą samą konfiguracją produkcyjną i różnią się tylko adresem bazy. Żeby staging dostał „S - ”, wdrożenie stagingu musi oznaczyć środowisko w konfiguracji aplikacji. To szczegół realizacji.
- A4. Ten sam przedrostek widzą gość, zwykłe konto, premium i administrator. Rola nie zmienia tytułu.
- A5. Manifest PWA (`name` i `short_name`: „Pychaswiatowa”), Open Graph i `meta description` zostają poza zakresem. Zmienia się tytuł karty przeglądarki.
- A6. Nagłówki na stronie (`h1`, tytuł przepisu, tytuł książki) zostają bez przedrostka.
- A7. Statyczny `<title>` w pierwszym HTML może przez chwilę pokazać „PychaŚwiatowa”; po starcie aplikacji tytuł dostaje przedrostek właściwy dla środowiska. Na produkcji pierwszy HTML i późniejszy tytuł zostają bez przedrostka.
- A8. Brak zmian API, kontraktów, migracji i RLS.
- A9. Testy E2E nie są częścią tej historyjki. Testy jednostkowe tytułu trzeba dostosować do przedrostka w środowisku lokalnym.
- A10. Slug: `environment-browser-tab-title-prefix`.
- A11. „Lokalnie” oznacza adres otwarty na tym komputerze albo w tej samej sieci lokalnej: `localhost`, `127.0.0.1`, `[::1]` oraz prywatny adres IP (np. `192.168.x.x` przy teście z telefonu). Sam lokalny `ng build` nie wystarcza: flaga produkcji i adres bazy nie odróżniają lokalnego buildu od stagingu i produkcji. Ten sam build otwarty na hoście produkcyjnym zostaje bez przedrostka.
- A12. Kolejność rozpoznania: najpierw lokalne otwarcie → „L - ”; potem oznaczony staging → „S - ”; w pozostałych przypadkach (produkcja) bez przedrostka.
- A13. Przedrostek nie dubluje się przy kolejnych zmianach tytułu. Tytuł to zawsze co najwyżej jeden przedrostek plus dotychczasowa nazwa.
- A14. Pusta albo nieznana nazwa nadal wraca do marki; lokalnie i na stagingu marka też ma przedrostek, np. „L - PychaŚwiatowa”.

Założenie doprecyzowane przy zapisie (stan kodu, nie było osobnego pytania):

- A15. Prywatny adres IP obejmuje też `10.0.0.0/8` i `172.16.0.0/12`, nie tylko przykład `192.168.x.x`. Tytuł książki idzie dziś przez `setRecipeTitle`; przedrostek dokłada się w tym samym miejscu co przy nazwie dania.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Sposób oznaczenia stagingu w konfiguracji aplikacji i dokładne testy jednostkowe zostają planom implementacji.

## Definition of Done

- Kryteria 1–8 spełnione. W przeglądarce lokalnie (`http://localhost:4200`): marka na liście albo stronie głównej to „L - PychaŚwiatowa”; szczegóły przepisu i tryb Gotuj pokazują „L - ” plus nazwę dania; publiczna książka pokazuje „L - ” plus tytuł książki; `h1` zostaje bez przedrostka. Staging i produkcja na żywo: `NIE_WYKONANO` z powodem, jeśli środowiska nie są dostępne w tej weryfikacji; wtedy ocena testów jednostkowych rozpoznania środowiska.
- Vitest obejmuje: lokalny przedrostek przy marce, nazwie dania i tytule książki; brak dublowania przedrostka; powrót do marki z przedrostkiem przy pustej nazwie; staging z oznaczeniem środowiska; produkcję bez przedrostka; lokalny host przy `production: true`. Istniejące testy tytułu są dostosowane do przedrostka w środowisku lokalnym.
- `npm run lint` i `npm run build` przechodzą bez błędów. Bez `deno test` (brak zmian funkcji) i bez E2E.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
|
