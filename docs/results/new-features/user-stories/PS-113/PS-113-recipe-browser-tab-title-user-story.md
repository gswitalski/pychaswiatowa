# PS-113: Nazwa przepisu w tytule zakładki

## Opis

Jako **osoba oglądająca szczegóły przepisu**,
chcę **widzieć na zakładce przeglądarki nazwę dania**,
aby **odróżnić otwarte przepisy, gdy mam kilka kart**.

Jako **osoba na każdej innej stronie**,
chcę **widzieć na zakładce nazwę marki „PychaŚwiatowa”**,
aby **napis zgadzał się z logo**.

Zgłoszenie: dziś zakładka to „Pychaswiatowa”. Po załadowaniu szczegółów przepisu ma być nazwa przepisu. Poza tym widokiem pisownia marki to „PychaŚwiatowa”.

---

## Kontekst (stan obecny, sprawdzony w kodzie)

- Tytuł dokumentu jest statyczny: `<title>Pychaswiatowa</title>` w `src/index.html`. Aplikacja nie ustawia tytułu przy zmianie trasy (brak `Title` / `TitleStrategy`).
- Logo, stopka i ekrany logowania używają „PychaŚwiatowa”. Manifest PWA (`public/manifest.webmanifest`) ma `name` i `short_name` „Pychaswiatowa”. W `index.html` nie ma Open Graph ani `meta description`.
- Szczegóły właściciela: `recipe-detail-page` na `/recipes/:id-:slug` (matcher w `recipes.routes.ts`, konto zalogowane). Szczegóły publiczne: `explore-recipe-detail-page` na `/explore/recipes/:id-:slug`. Gość z `/recipes/:id` jest przekierowywany na `/explore/recipes/:id`. Same `:id` bez sluga to krótka normalizacja adresu, nie widok przepisu.
- Oba ekrany szczegółów liczą `pageTitle`: przy `active_variant_count >= 2` zwracają `recipe.name · variant_name`, w przeciwnym razie `recipe.name`, a bez przepisu „Szczegóły przepisu”. Ten tekst idzie do `pych-page-header` z `showTitle` równym false, więc pasek akcji go nie rysuje. Widoczny `h1` w `recipe-header` to sama `recipe.name`. Nazwa wariantu jest w przełączniku.
- Ponowne ładowanie (także przełączenie wariantu) ustawia `isLoading` i zostawia poprzedni przepis w stanie. Błąd dopisuje `error` i też nie czyści przepisu. Szablon pokazuje treść tylko gdy przepis jest i nie ma błędu.
- Formularz (`/recipes/new`, `/recipes/:id/edit`, przegląd wariantu), listy, kolekcje i panel admina mają własne nagłówki na stronie. Na zakładce i tak zostaje tytuł z `index.html`.

---

## Zakres

### W zakresie

1. Po udanym pokazaniu przepisu na obu trasach szczegółów zakładka pokazuje przyciętą `recipe.name`.
2. Poza tym widokiem, w tym zanim nazwa jest znana, zakładka pokazuje dokładnie „PychaŚwiatowa”. Ten sam napis dostaje statyczny `<title>` w `index.html`.
3. Testy jednostkowe Vitest tytułu zakładki. Bez zmian API, kontraktów i RLS.

### Poza zakresem

- Manifest PWA (`name`, `short_name` zostają „Pychaswiatowa”).
- Open Graph, `meta description`, tytuły udostępniania.
- Nagłówek na stronie: `h1`, `pageTitle`, przełącznik wariantów, formularz, listy, kolekcje, panel admina.
- Skracanie długiej nazwy w aplikacji. Wąską zakładkę obcina przeglądarka.
- E2E.

### Zależności

Brak zależności blokujących. Przełącznik wariantów (PS-110) zostaje; ta historyjka nie zmienia jego tekstów.

---

## Reguły

- **R1. Marka.** Poza widokiem szczegółów z znaną nazwą tytuł dokumentu to dokładnie „PychaŚwiatowa” (jedno słowo, „Ś” jak w logo). Dotyczy też pierwszego HTML z `index.html`.
- **R2. Kiedy jest nazwa dania.** Tylko gdy ekran szczegółów pokazuje przepis (przepis jest w stanie i nie ma błędu) i `recipe.name` po `trim` nie jest puste. Zakładka dostaje ten przycięty tekst: bez `variant_name`, bez marki, bez „Szczegóły przepisu”.
- **R3. Wariant.** Przełączenie wariantu nie dopisuje `variant_name`. Skoro ładowanie zostawia poprzedni przepis na ekranie, zakładka zostaje przy jego przyciętej nazwie i nie mruga marką. Po odpowiedzi tytuł to przycięta nazwa przepisu z tej odpowiedzi.
- **R4. Brak nazwy.** Ładowanie bez przepisu w stanie, ekran błędu (także gdy stary przepis został w stanie), pusta nazwa po `trim` oraz opuszczenie szczegółów: zakładka wraca do „PychaŚwiatowa”.
- **R5. Te same osoby.** Gość, właściciel i administrator na trasach szczegółów dostają ten sam tytuł. Rola nie dokleja się do zakładki.
- **R6. Nagłówek strony.** `h1` (`recipe.name`) i computed `pageTitle` (przy co najmniej dwóch aktywnych wariantach nadal „nazwa · wariant”, pasek akcji dalej go nie rysuje) zostają. Zakładka nie bierze tekstu z `pageTitle`.
- **R7. Długość.** Aplikacja wstawia pełną przyciętą nazwę. Nie ucina jej znakami ani wielokropkiem.

---

## Kryteria akceptacji (Given-When-Then)

1. **Marka poza przepisem.** *Given* dowolna trasa inna niż szczegóły przepisu (lista, kolekcja, formularz tworzenia lub edycji, przegląd wariantu w formularzu, panel admina, logowanie), *When* strona jest otwarta, *Then* tytuł dokumentu to „PychaŚwiatowa”.
2. **Statyczny tytuł.** *Given* `index.html`, *When* przeglądarka czyta `<title>` zanim aplikacja ustawi tytuł trasy, *Then* napis to „PychaŚwiatowa”.
3. **Szczegóły właściciela.** *Given* zalogowany właściciel i przepis o nazwie „  Żurek  ” z wariantem „Wegańska” oraz co najmniej dwoma aktywnymi wariantami, *When* `/recipes/:id` skończy ładowanie i pokaże przepis, *Then* zakładka to „Żurek”, a `h1` i `pageTitle` są jak przed tą historyjką.
4. **Szczegóły publiczne.** *Given* gość albo zalogowany użytkownik na `/explore/recipes/:id` z tą samą nazwą, *When* przepis się pokaże, *Then* zakładka to „Żurek”. Administrator na tej samej trasie widzi ten sam tytuł.
5. **Przełączenie wariantu.** *Given* szczegóły z widoczną nazwą „Żurek”, *When* użytkownik wybiera inny wariant i odpowiedź wraca z tą samą `recipe.name`, *Then* w trakcie ładowania i po nim zakładka zostaje „Żurek” (bez „ · Wegańska”).
6. **Nazwa jeszcze nieznana.** *Given* wejście na szczegóły, *When* przepis jeszcze nie przyszedł, odpowiedź jest błędem (400, 403, 404) albo `name` po `trim` jest puste, *Then* zakładka to „PychaŚwiatowa”, a nie „Szczegóły przepisu” ani komunikat błędu.
7. **Wyjście.** *Given* zakładka pokazuje nazwę dania, *When* użytkownik przechodzi na listę, do edycji albo na inną stronę, *Then* zakładka wraca do „PychaŚwiatowa”.
8. **Długa nazwa.** *Given* nazwa dłuższa niż szerokość zakładki, *When* przepis jest pokazany, *Then* tytuł dokumentu zawiera ją w całości po `trim`.
9. **Manifest i meta.** *Given* ta historyjka wdrożona, *Then* `name` i `short_name` manifestu zostają „Pychaswiatowa”, a Open Graph i `meta description` pozostają nieobecne.

---

## Przypadki brzegowe

- Białe znaki tylko na końcach `recipe.name` znikają. Spacje wewnątrz nazwy zostają.
- `name` równe `null` albo samych białych znaków traktujemy jak brak nazwy (R4).
- Spóźniona odpowiedź starszego żądania nie nadpisuje tytułu nowszego przepisu (istniejące `requestId`).
- Normalizacja sluga (`replaceUrl`) i przekierowanie gościa `/recipes/:id` → `/explore/recipes/:id` nie wprowadzają trzeciego napisu. Zanim przepis jest na ekranie, obowiązuje R4.
- Błąd przełączenia wariantu, który zostawia stary przepis w stanie, ale pokazuje ekran błędu: zakładka to marka (R4), nie nazwa dania schowana pod błędem.
- Dwie karty przeglądarki mają niezależne tytuły.

## Decyzje i założenia

**Decyzje użytkownika (runda 1):**

1. Poza przepisem marka na zakładce to „PychaŚwiatowa” (jedno słowo, jak logo). Spację ze zgłoszenia („Pycha Światowa”) traktujemy jako literówkę; dopisujemy brakujące „Ś”.
2. Zakładka przepisu to zawsze sama nazwa dania, bez nazwy wariantu.

**Założenia wcielone z rundy pytań:**

- A1. Slug: `recipe-browser-tab-title`.
- A2. Poza szczegółami tytuł to dokładnie „PychaŚwiatowa”. Statyczny `<title>` w `index.html` (dziś „Pychaswiatowa”) dostaje tę samą pisownię.
- A3. Manifest PWA (`name` i `short_name`: „Pychaswiatowa”) zostaje. Zgłoszenie dotyczy zakładki przeglądarki, nie nazwy zainstalowanej aplikacji.
- A4. Widok szczegółów to trasa właściciela (`/recipes/:id`) i trasa publiczna (`/explore/recipes/…`). Formularz tworzenia i edycji, listy, kolekcje, panel admina oraz przegląd wariantu w formularzu zostają przy nazwie marki.
- A5. Po udanym załadowaniu zakładka pokazuje `recipe.name` po obcięciu białych znaków, bez nazwy wariantu i bez marki. Przełączenie wariantu nie dopisuje `variant_name`.
- A6. Nagłówek na stronie zostaje jak dziś. Widoczny `h1` to sama nazwa. Computed `pageTitle` przy co najmniej dwóch aktywnych wariantach nadal składa „nazwa · wariant” i dalej nie jest rysowany (`showTitle` false). Decyzja dotyczy tylko tytułu zakładki.
- A7. Dopóki nazwa nie jest znana (ładowanie bez przepisu, błąd, pusta nazwa po przycięciu) oraz po opuszczeniu szczegółów, zakładka wraca do „PychaŚwiatowa”. Na zakładce nie pojawia się trzeci napis w rodzaju „Szczegóły przepisu”.
- A8. Ten sam tytuł dla gościa, właściciela i admina oglądającego szczegóły. Brak zmian w Open Graph i `meta description`.
- A9. Aplikacja nie skraca długiej nazwy dania; obcięcie na wąskiej zakładce zostawia przeglądarka.

**Założenie doprecyzowane przy zapisie (stan kodu, nie było osobnego pytania):**

- A10. Przełączenie wariantu nie czyści przepisu na czas żądania, więc nazwa na ekranie jest znana i zakładka nie mruga marką (R3). Ekran błędu wraca do marki, nawet gdy stary przepis został w stanie (R4).

## Otwarte kwestie

Brak.

## Definition of Done

- GWT 1–9 pokryte testami jednostkowymi Vitest (marka poza szczegółami, przycięta nazwa na obu ekranach szczegółów, brak wariantu w tytule przy przełączeniu, powrót do marki przy ładowaniu, błędzie, pustej nazwie i wyjściu ze szczegółów, pełna długa nazwa). Bez E2E i bez `deno test` (brak zmian funkcji).
- `ng lint` i `ng build` przechodzą.
- Test ręczny: szczegóły właściciela i publiczne, przełączenie wariantu, błąd 404, wyjście do listy i do edycji, pierwsza zakładka przed hydracją — wynik w weryfikacji.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| 2026-12-07 | Analiza | Utworzono historyjkę | Zapis po rundzie pytań (pisownia marki i sama nazwa dania na zakładce) |
