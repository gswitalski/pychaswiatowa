# PS-160: Etykieta okładki książki

Źródło: [PS-160 — „Etykieta okładki książki”](https://gswitalski.atlassian.net/browse/PS-160).

Slug: `cookbook-cover-label-snapshot`.

## Cel

Jako czytelnik chcę na okładce książki zobaczyć etykietę z chwili jej ustawienia, aby późniejsza zmiana zdjęcia przepisu nie zmieniała po cichu znaczenia okładki.

## Zakres

W zakresie:

- Udane ustawienie okładki ze zdjęcia kopiuje plik i w tej samej operacji pochodzenie oraz blokadę, które wskazane zdjęcie ma w tej chwili. Robi to wyłącznie administrator, dotychczasowymi operacjami `admin_set_cookbook_cover` i `admin_set_cookbook_ai_cover` (tylko `service_role`).
- Ponowne ustawienie tej samej książki, także z tego samego przepisu, jest nowym ustawieniem. Późniejsza zmiana pliku albo pochodzenia przepisu okładki nie rusza. Nieudany zapis zostawia poprzedni plik i poprzednią etykietę.
- Zapis wyniku generatora ustawia wizualizację z blokadą, czyści wskazanie przepisu i o pochodzenie nie pyta. Podgląd przed zapisem oficjalnej etykiety nie dostaje. Anulowanie zostawia dotychczasową okładkę.
- Osobnej poprawki etykiety przy tym samym pliku okładki nie ma. Inna klasyfikacja wymaga nowego źródła.
- Ten sam komponent co przy zdjęciu przepisu pokazuje pełne zdanie i oficjalną ikonę UE tam, gdzie widok już rysuje plik okładki: publiczna lista opublikowanych książek, szczegóły opublikowanej książki, promocja na stronie głównej oraz lista i szczegóły w panelu książek, także gdy książka nie jest opublikowana ani promowana.
- Na karcie-łączu książki nazwa dostępna łącza zawiera to zdanie. Fotografia, brak pliku i puste pochodzenie etykiety nie mają. Gdy plik się nie wczyta, etykieta znika razem ze znakiem braku okładki.
- Przy wdrożeniu uzupełniane są tylko okładki z plikiem i wciąż pustym pochodzeniem. Zapis migracji PS-156 zostaje.
- Napis nie wchodzi w piksele pliku. Zapis i odczyt etykiety kredytów nie zużywa. Etykieta jest rysowana od razu.

Poza zakresem:

- Zdjęcia przepisów w spisie książki i na pozostałych powierzchniach etykiety zdjęcia. To PS-159. Mogą mieć inną etykietę niż okładka.
- Kolekcja. Nadal pokazuje aktualne zdjęcie przepisu i nie korzysta z kopii okładki.
- Wybór pochodzenia przy wgraniu przepisu i poprawka klasyfikacji na edycji przepisu. To PS-157. Taka poprawka okładki nie przepisuje.
- Etykieta tekstu wariantu, dopisek o błędach i dopisek diety.
- Regulamin. PS-158 jest już opublikowany.
- Nowe role, nowa pula kredytów, wykrywanie treści pliku i osobne czyszczenie samej okładki.

## Zależności i stan obecny

Zależności wejściowe: PS-156, PS-157 i PS-159. PS-158 jest opublikowany, a PS-159 rysuje etykiety bez osobnego przełącznika, więc ta historyjka też rysuje etykietę od razu.

- Okładka to własny plik (`cover_image_path`) oraz własne pochodzenie i blokada (`cover_image_origin`, `cover_image_origin_locked`) z PS-156. Okładka ze zdjęcia zapisuje `cover_recipe_id`. Generator (`admin_set_cookbook_ai_cover`) zapisuje plik, czyści wskazanie przepisu i dziś nie ustawia pochodzenia w tej operacji.
- Migracja PS-156 uzupełniła puste pochodzenie: plik ze wskazaniem przepisu dostał niezablokowaną modyfikację, plik bez wskazania dostał zablokowaną wizualizację, brak pliku został bez etykiety. Bieżące ustawienie okładki nadal pomija te kolumny, więc okładka ustawiona po tamtej migracji może mieć plik i puste pochodzenie.
- Ustawienie ze zdjęcia przyjmuje przepis, który jest w książce, publiczny, nieusunięty i ma plik zdjęcia. Gość i zalogowany użytkownik tych operacji nie wywołują. Tabela `cookbooks` nie jest czytana bezpośrednio przez `anon` ani `authenticated`.
- Odpowiedzi publicznej listy, szczegółów opublikowanej książki, promocji na stronie głównej oraz listy i szczegółów w panelu rysują ścieżkę okładki bez jej pochodzenia. Karta-łącze (`/cookbooks` i promocja na stronie głównej) ma nazwę dostępną równą samemu tytułowi. Miniatura w tabeli panelu i okładka szczegółów nie są tym łączem.
- Okno generowania ma podgląd i zapis „Użyj tej okładki”. Przed zapisem oficjalnej etykiety nie ma. Usunięcie książki usuwa rekord. Osobnej czynności wyczyszczenia samej okładki nie ma.
- Zdjęcie przepisu ma już etykietę PS-159. Spis książki rysuje te zdjęcia, nie plik okładki. Kolekcja nie ma własnego pliku.

## Kryteria akceptacji (Given–When–Then)

1. **Kopia ze zdjęcia.** *Given* administrator ustawia okładkę ze zdjęcia przepisu, *When* zapis się udaje, *Then* w tej samej operacji książka dostaje skopiowany plik oraz pochodzenie i blokadę, które to zdjęcie ma w tej chwili. Ponowne ustawienie tej samej książki z tego samego przepisu jest nowym ustawieniem: plik jest kopiowany od nowa, a etykieta bierze stan z tej chwili. Etykieta poprzedniego źródła nie zostaje, gdy nowe źródło ma inną klasyfikację.
2. **Klasyfikacja kopii.** *Given* ustawienie ze zdjęcia się udaje, *When* źródłem jest zablokowana wizualizacja, *Then* okładka ma wizualizację z blokadą. Niezablokowana modyfikacja albo wizualizacja wybrana przy wgraniu daje tę samą klasyfikację bez blokady. Fotografia daje fotografię. Puste pochodzenie przy istniejącym pliku zdjęcia jest kopiowane jako puste. Blokada nie zmienia tekstu etykiety.
3. **Przepis zmienia się później.** *Given* okładka jest już ustawiona, *When* później zmienia się plik albo pochodzenie wskazanego przepisu, także po poprawce administratora na edycji przepisu, *Then* plik okładki, jej pochodzenie i blokada zostają kopią z chwili ustawienia.
4. **Nieudany zapis.** *Given* książka ma okładkę albo jeszcze jej nie ma, *When* ustawienie ze zdjęcia albo zapis wyniku generatora się nie udaje, *Then* zostaje poprzedni plik i poprzednia etykieta. Nieudana pierwsza okładka nie dopisuje etykiety.
5. **Generator.** *Given* administrator otwiera generowanie okładki, *When* widzi podgląd i jeszcze nie zapisuje wyniku, *Then* podgląd nie dostaje oficjalnej etykiety, a anulowanie zostawia dotychczasową okładkę. *When* zapisuje wynik, *Then* okładka dostaje wizualizację z blokadą, wskazanie przepisu jest wyczyszczone, a pytanie o pochodzenie się nie pojawia. Uprawnienie zostaje przy administratorze. Nowej puli kredytów nie ma.
6. **Bez osobnej poprawki.** *Given* okładka ma plik, także gdy kopia nie jest zablokowana, *When* administrator szuka poprawki samej etykiety przy tym samym pliku, *Then* takiej czynności nie ma. Inna klasyfikacja wymaga nowego ustawienia ze zdjęcia albo nowego wyniku generatora.
7. **Gdzie widać zdanie.** *Given* okładka ma plik oraz pochodzenie modyfikacji albo wizualizacji, *When* jest na publicznej liście opublikowanych książek, w szczegółach opublikowanej książki, w promocji na stronie głównej albo na liście i w szczegółach panelu, *Then* ten sam komponent co przy zdjęciu przepisu pokazuje pełne zdanie i oficjalną ikonę UE. Modyfikacja: „Zdjęcie zmodyfikowane z wykorzystaniem AI”. Wizualizacja: „Wizualizacja potrawy wygenerowana przez AI”. Ikona jest dekoracyjna, bo zdanie jest widoczne i jest nazwą dla czytnika. Na karcie-łączu nazwa dostępna łącza zawiera to zdanie razem z tytułem. Panel pokazuje etykietę także wtedy, gdy książka nie jest opublikowana ani promowana. Łamanie zdania na karcie i przy miniaturze w tabeli panelu ustala plan widoków.
8. **Bez etykiety i znak braku okładki.** *Given* pochodzenie okładki to fotografia albo jest puste, albo pliku okładki nie ma, *When* widok rysuje kartę, szczegóły albo miniaturę, *Then* etykiety nie ma, a nazwa łącza karty zostaje przy tytule. *Given* plik się nie wczytuje i widok pokazuje znak braku okładki, *When* znak jest na ekranie, *Then* etykieta znika razem z obrazem, a nazwa łącza karty nie zawiera zdania o AI.
9. **Kto ustawia i skąd jest odczyt.** *Given* gość albo zalogowany użytkownik, który nie jest administratorem, ogląda okładkę, *When* nie ma operacji administratora, *Then* etykiety nie ustawia i tabeli `cookbooks` nie czyta. Pochodzenie okładki wychodzi w odpowiedziach, które już rysują plik okładki: publiczna lista opublikowanych książek, szczegóły opublikowanej książki, promocja na stronie głównej oraz lista i szczegóły w panelu. Odpowiedź, która rysuje plik i pochodzenia nie niesie, zostawia obraz bez oznaczenia.
10. **Domknięcie luki.** *Given* przy wdrożeniu okładka ma plik i wciąż puste pochodzenie, *When* uzupełnienie zapisuje etykietę, *Then* okładka ze wskazanym przepisem bierze aktualne pochodzenie i blokadę jego zdjęcia, także gdy przepis jest prywatny, miękko usunięty albo nie jest już w książce, o ile plik zdjęcia nadal jest. Gdy plik wskazanego przepisu jest pusty albo wiersza przepisu nie da się odczytać, okładka dostaje niezablokowaną modyfikację. Plik przy pustym `cover_recipe_id` dostaje zablokowaną wizualizację. Okładka bez pliku zostaje bez etykiety, także gdy wskazanie przepisu jest ustawione. Pochodzenie już zapisane, w tym przez migrację PS-156, zostaje. Ponowne uzupełnienie pustego pola nie nadpisuje pola, które pochodzenie już ma.
11. **Usunięcie książki.** *Given* książka ma okładkę, *When* administrator usuwa książkę, *Then* okładka znika razem z rekordem. Osobnego czyszczenia samej okładki w produkcie nie ma, więc samej etykiety nie da się zdjąć bez nowego źródła albo usunięcia książki.
12. **Spis, kolekcja, kredyty i plik.** *Given* czytelnik patrzy na okładkę, spis tej samej książki albo kolekcję, *When* spis rysuje zdjęcia przepisów, *Then* te zdjęcia zostają przy PS-159 i mogą mieć inną etykietę niż okładka. Kolekcja dalej pokazuje aktualne zdjęcie przepisu. Zapis i odczyt etykiety nie zużywają kredytów. Adres pliku zostaje samym obrazem, bez etykiety w pikselach. Etykieta okładki jest rysowana od razu.

## Przypadki brzegowe

- Kwalifikacja przepisu do ustawienia okładki zostaje jak dziś: przepis jest w książce, publiczny, nieusunięty i ma plik zdjęcia. Ta historyjka dokłada do udanego zapisu kopię pochodzenia, a nie poszerza, kogo wolno wybrać.
- Puste pochodzenie skopiowane ze zdjęcia nie jest fotografią ani modyfikacją i etykiety nie pokazuje.
- Plik okładki jest, gdy ścieżka po obcięciu spacji jest niepusta. Sama spacja oznacza brak okładki i nie dostaje etykiety.
- Domknięcie luki czyta aktualny stan zdjęcia, bo chwila ustawienia okładki z pustym pochodzeniem nie została zapisana. Nie stosuje jednolitej modyfikacji z migracji PS-156 do pola, które tamta migracja już wypełniła.
- Przepis prywatny, miękko usunięty albo zdjęty ze spisu bierze udział tylko w domknięciu luki i tylko wtedy, gdy jego plik zdjęcia nadal jest. Bieżące ustawienie okładki takiego przepisu nie przyjmuje.
- Klucz obcy nie pozwala skasować przepisu wskazanego przez okładkę. Reguła „wiersza nie da się odczytać” i tak daje wtedy niezablokowaną modyfikację, jeśli plik okładki jest, a pochodzenie okładki nadal puste.
- Znak braku okładki w tabeli panelu, na szczegółach panelu i na szczegółach publicznej książki nie zatrzymuje etykiety. Na karcie-łączu nazwa łącza wraca do samego tytułu.
- Zdanie etykiety nie wchodzi w warstwę tytułu namalowanego na okładce, która jest ukryta przed czytnikiem. Inaczej karta i tak ma je w nazwie łącza, ale szczegóły i miniatura tabeli by go nie usłyszały.
- Generowanie zostaje przy dotychczasowej ścieżce administratora. Sam podgląd, anulowanie, zapis etykiety i jej odczyt puli kredytów nie ruszają.
- Miękkie usunięcie przepisu użytego wcześniej jako źródło nie czyści okładki. Usunięcie książki usuwa okładkę razem z rekordem.

## Decyzje i założenia

Runda pytań: `BRAK_PYTAŃ`. Pytań do użytkownika nie było. Poniższe punkty są założeniami przyjętymi w tej rundzie.

Decyzje z opisu historyjki:

- Okładka kopiuje etykietę w chwili ustawienia i nie jest później przepisywana ze zdjęcia przepisu.
- Generator okładki jest pełną wizualizacją z blokadą. Autor nie zdejmuje jej osobnym przełącznikiem.
- Osobnego ekranu etykiety okładki nie ma. Administrator poprawia okładkę nowym ustawieniem albo nowym generowaniem.
- Kolekcja, poza tą historyjką, pokazuje aktualną etykietę wskazanego zdjęcia.

Założenia:

1. Okładkę ze zdjęcia i okładkę z generatora ustawia wyłącznie administrator, tak jak dziś: `admin_set_cookbook_cover` i `admin_set_cookbook_ai_cover` są tylko dla `service_role`. Gość i zalogowany użytkownik, który nie jest administratorem, etykiety nie ustawiają. Tabela `cookbooks` nie jest czytana bezpośrednio przez `anon` ani `authenticated`. Pochodzenie okładki wychodzi w tych odpowiedziach, które już rysują plik okładki: publiczna lista opublikowanych książek, szczegóły opublikowanej książki, promocja na stronie głównej oraz lista i szczegóły w panelu książek, także gdy książka nie jest opublikowana ani promowana.
2. Każde udane ustawienie ze zdjęcia kopiuje plik i w tej samej operacji pochodzenie oraz blokadę, które wskazane zdjęcie ma w tej chwili. Ponowne ustawienie tej samej książki z tego samego przepisu jest nowym ustawieniem: plik i tak jest kopiowany od nowa, więc etykieta też bierze stan z tej chwili. Sama późniejsza zmiana pliku albo pochodzenia przepisu, w tym poprawka administratora na edycji przepisu, okładki nie rusza. Nieudany zapis zostawia poprzedni plik i poprzednią etykietę.
3. Zdjęcie zablokowane jako wizualizacja daje okładce wizualizację z blokadą. Niezablokowana modyfikacja albo wizualizacja wybrana przy wgraniu daje tę samą klasyfikację bez blokady. Fotografia daje fotografię, więc etykiety nie widać. Puste pochodzenie przy istniejącym pliku zdjęcia jest kopiowane jako puste i etykiety nie pokazuje. Blokada nie zmienia tekstu. Osobnej poprawki etykiety przy tym samym pliku okładki nie ma, także gdy kopia nie jest zablokowana.
4. Generator okładki przy zapisie wyniku ustawia wizualizację z blokadą, czyści wskazanie przepisu i o pochodzenie nie pyta. Podgląd w oknie generowania, zanim administrator zapisze wynik, oficjalnej etykiety nie dostaje. Anulowanie okna zostawia dotychczasową okładkę. Generowanie zostaje przy dotychczasowych uprawnieniach administratora i nie dostaje puli kredytów. Sam zapis i odczyt etykiety kredytów nie zużywa.
5. Przy wdrożeniu uzupełniane są tylko okładki z plikiem i wciąż pustym pochodzeniem. Zapis z migracji PS-156 zostaje. Okładka ze wskazanym przepisem bierze aktualne pochodzenie i blokadę jego zdjęcia, także gdy przepis jest prywatny, miękko usunięty albo nie jest już w książce, o ile plik zdjęcia nadal jest. Zdjęcia nie ma, gdy plik wskazanego przepisu jest pusty albo wiersza przepisu nie da się odczytać: wtedy okładka dostaje niezablokowaną modyfikację. Plik przy pustym `cover_recipe_id` dostaje zablokowaną wizualizację. Okładka bez pliku zostaje bez etykiety, także gdy wskazanie przepisu jest ustawione. Usunięcie książki usuwa okładkę razem z rekordem. Osobnego czyszczenia samej okładki w produkcie nie ma.
6. Ten sam komponent co przy zdjęciu przepisu pokazuje pełne zdanie i oficjalną ikonę UE: „Zdjęcie zmodyfikowane z wykorzystaniem AI” albo „Wizualizacja potrawy wygenerowana przez AI”. Fotografia, brak pliku i puste pochodzenie etykiety nie mają. Na karcie-łączu książki nazwa dostępna łącza zawiera to zdanie, bo dziś `aria-label` karty jest samym tytułem i inaczej czytnik zdania nie usłyszy. Gdy plik się nie wczyta i widok pokazuje znak braku okładki, etykieta znika razem z obrazem. Zdjęcia przepisów w spisie tej samej książki zostają przy PS-159 i mogą mieć inną etykietę niż okładka. Kolekcja dalej pokazuje aktualne zdjęcie przepisu.
7. PS-158 jest już opublikowany, a PS-159 rysuje etykiety bez osobnego przełącznika. Ta historyjka też rysuje etykietę od razu. Napis nie wchodzi w piksele pliku.

## Otwarte kwestie

Brak decyzji produktowych. Łamanie zdania na karcie okładki i przy miniaturze w tabeli panelu zostaje planowi widoków.

## Definition of Done

- Kryteria 1–12 spełnione: kopia pochodzenia i blokady w udanym ustawieniu ze zdjęcia, nowe ustawienie tego samego przepisu, brak przepisywania po zmianie przepisu, nietknięta poprzednia etykieta po błędzie, wizualizacja z blokadą przy zapisie generatora, brak etykiety w podglądzie, brak osobnej poprawki, zdanie i ikona na liście, w szczegółach, w promocji i w panelu, nazwa łącza karty, zniknięcie etykiety przy znaku braku okładki, domknięcie tylko pustego pochodzenia bez nadpisania PS-156 oraz brak etykiety na okładce bez pliku.
- Testy jednostkowe: Vitest dla obu zdań, dekoracyjnej ikony, nazwy łącza karty książki, ukrycia przy fotografii, pustym pochodzeniu i znaku braku okładki oraz braku etykiety w podglądzie generatora; `deno test` dla kopii pochodzenia przy ustawieniu ze zdjęcia, zapisu generatora, pozostawienia poprzedniej etykiety po błędzie, domknięcia pustego pochodzenia i obecności pochodzenia w odpowiedziach, które rysują plik okładki.
- `npm run lint` i `npm run build` przechodzą. Zmienione funkcje Deno przechodzą lint, sprawdzenie typów i `deno test`. Bez testów Playwright.
- Zmienione ekrany sprawdzone w przeglądarce: publiczna karta książki jako gość, szczegóły opublikowanej książki, promocja na stronie głównej oraz lista i szczegóły w panelu administratora, w tym książka nieopublikowana. Szerokość 1280 i 375, bo zdanie na karcie i przy miniaturze w tabeli jest częścią układu.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
