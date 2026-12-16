# PS-156: Zapis pochodzenia zdjęcia i migracja istniejących obrazów

Źródło: [PS-156 — „Zapis pochodzenia zdjęcia i migracja istniejących obrazów”](https://gswitalski.atlassian.net/browse/PS-156).

Slug: `image-origin-storage-and-migration`.

## Cel

Jako właściciel serwisu chcę mieć w danych pochodzenie zdjęcia i tekstu oraz jednorazowe oznaczenie dotychczasowych obrazów, aby późniejsze etykiety miały trwałą podstawę.

## Zakres

W zakresie:

- Przy wariancie pole pochodzenia zdjęcia o trzech wartościach: fotografia, istotna modyfikacja, pełna wizualizacja. Brak zdjęcia zostaje brakiem pochodzenia. Osobna flaga blokady, domyślnie wyłączona. Osobne pole pochodzenia tekstu, które mieści też późniejsze wartości wariantu AI i przepisu utworzonego przez AI. Ta historyjka zapisuje w nim wyłącznie „człowiek”.
- Przy książce własne pole etykiety okładki o tych samych trzech wartościach obrazu i własna flaga blokady. Książka nie dostaje pochodzenia tekstu.
- Migracja uzupełnia wyłącznie puste pochodzenie. Nie jest wartością domyślną nowych zapisów. Każdy istniejący wiersz przepisu i wariantu dostaje pochodzenie tekstu „człowiek”, jeśli to pole jest puste. Pochodzenie zdjęcia „istotna modyfikacja” i wyłączoną blokadę dostaje tylko wiersz z plikiem, także prywatny i w koszu.
- Okładka z plikiem i ustawionym przepisem źródłowym dostaje własną modyfikację, bez blokady. Okładka z plikiem i pustym przepisem źródłowym dostaje wizualizację z blokadą. Okładka bez pliku nie dostaje etykiety.
- Na świeżej bazie wiersze demo, które mają zdjęcie albo plik okładki, dostają te same jawne wartości co migracja, bez wartości domyślnej kolumny.

Poza zakresem:

- Ekrany, wybór przy wgraniu, blokada generatora przepisu, rysowanie etykiet.
- Bieżące kopiowanie okładki i wariantu.
- Dopisek diety, regulamin, zapis pomocy redakcyjnej.
- Kolumny poziomu weryfikacji i pomocy redakcyjnej.
- Własne kolumny kolekcji. Kolekcja nie dostaje własnej kopii etykiety.
- Zmiana odpowiedzi API, widoku szczegółów i reguł dostępu.

## Zależności i stan obecny

Zależności wejściowe: brak. Ten przyrost i wybór przy wgraniu wchodzą razem, zanim pojawią się nowe wgrania; sam wybór przy wgraniu jest osobną historyjką.

- Wariant ma jedno zdjęcie (`recipes.image_path`) i miękkie usunięcie (`deleted_at`). Pól pochodzenia obrazu i tekstu nie ma.
- Okładka książki to własny plik (`cover_image_path`). Okładka ze zdjęcia wariantu zapisuje `cover_recipe_id`. Generator okładki administratora (`admin_set_cookbook_ai_cover`) zapisuje plik i zostawia puste `cover_recipe_id`.
- Kolekcja nie ma własnego pliku: `collections.cover_recipe_id` wskazuje przepis.
- Odczyt przepisów: zalogowany widzi nieusunięty własny albo publiczny wiersz. Zapisu z konta nie ma. Książki zostają przy roli serwisu.
- Dane demo dochodzą w seedach po migracjach i ustawiają ścieżki zdjęć oraz okładek.

## Kryteria akceptacji (Given–When–Then)

1. **Przepis ze zdjęciem.** *Given* wiersz przepisu albo wariantu ma plik zdjęcia i puste pochodzenie, *When* przejdzie migrację, *Then* pochodzenie zdjęcia to istotna modyfikacja, blokada jest wyłączona, a pochodzenie tekstu to człowiek.
2. **Prywatny i w koszu.** *Given* przepis prywatny ze zdjęciem oraz przepis w koszu ze zdjęciem mają puste pochodzenie, *When* oba przejdą migrację, *Then* oba mają tę samą niezablokowaną modyfikację i pochodzenie tekstu człowiek.
3. **Bez zdjęcia.** *Given* wiersz przepisu albo wariantu nie ma pliku (pusta ścieżka, sama spacja albo brak ścieżki), *When* przejdzie migrację, *Then* nie ma pochodzenia zdjęcia, blokada zostaje wyłączona, a pochodzenie tekstu to człowiek.
4. **Okładka skopiowana.** *Given* książka ma plik okładki i ustawiony przepis źródłowy, *When* przejdzie migrację, *Then* okładka ma własną modyfikację, bez blokady. Wskazanie wystarcza: przepis może być w koszu, niepubliczny, zdjęty ze spisu książki albo bez własnego zdjęcia.
5. **Okładka generatora.** *Given* książka ma plik okładki i puste wskazanie przepisu źródłowego, *When* przejdzie migrację, *Then* okładka ma pełną wizualizację i włączoną blokadę.
6. **Okładka bez pliku.** *Given* książka nie ma pliku okładki, także gdy wskazanie przepisu jest ustawione, *When* przejdzie migrację, *Then* okładka nie ma etykiety, a jej blokada zostaje wyłączona. Książka nie dostaje pochodzenia tekstu.
7. **Ponowna migracja.** *Given* po migracji ktoś zmieni pochodzenie zdjęcia, tekstu albo okładki, *When* migracja wykona się ponownie, *Then* już ustawiona wartość zostaje, także po późniejszej zmianie. Flaga blokady przy polu, które już ma pochodzenie, też zostaje. Świadome wyczyszczenie pola z powrotem do pustego znów podlega uzupełnieniu tą samą regułą co za pierwszym razem.
8. **Nowy zapis i kopia.** *Given* kolumny pochodzenia istnieją, *When* powstaje nowy wiersz albo bieżące kopiowanie wariantu albo okładki zapisuje wiersz dotychczasową listą kolumn, *Then* pochodzenie zdjęcia i pochodzenie tekstu zostają puste, a blokada wyłączona. Kolumna nie wstawia po cichu modyfikacji ani treści człowieka. Puste pochodzenie zdjęcia dodanego po migracji zostaje puste aż do wyboru przy wgraniu.
9. **Nietknięte pola wiersza.** *Given* wiersz ma datę aktualizacji, nazwę, widoczność i datę kosza, *When* migracja uzupełnia puste pochodzenie, *Then* te pola zostają tak, jak były. Uzupełnienie nie ustawia „właśnie edytowano” i nie rusza daty kosza wariantu skasowanego osobno.
10. **Dostęp, kolekcja i demo.** *Given* migracja jest wykonana, *When* ktoś czyta przepisy albo książki, *Then* odczyt zostaje jak dziś i nowych reguł dostępu nie ma. Kolekcja nie dostaje własnych kolumn. Na świeżej bazie migracja widzi puste tabele; późniejsze wiersze demo ze zdjęciem albo plikiem okładki dostają te same jawne wartości co migracja.

## Przypadki brzegowe

- Plik jest, gdy ścieżka po obcięciu spacji jest niepusta. Sama spacja oznacza brak zdjęcia albo brak okładki.
- Migracja nie zagląda do Storage: plik bez wiersza nie dostaje etykiety. Starych zdjęć przepisów nie rozróżniamy po ścieżce.
- Okładka z plikiem i wskazaniem przepisu jest okładką skopiowaną, także gdy przepis jest w koszu. Samo wskazanie bez pliku nie tworzy etykiety.
- Klucz obcy okładki nie pozwala skasować przepisu, na który okładka wskazuje, więc urwany identyfikator w bieżących danych nie występuje. Reguła i tak patrzy na samo wskazanie.
- Kolekcja nie dostaje własnej kopii.
- Istniejące zapisy wymieniają kolumny z pominięciem nowych pól, więc kopia zostaje z pustym pochodzeniem do późniejszej historyjki kopiowania.
- Ta migracja nie zapisuje fotografii, wariantu AI ani przepisu utworzonego przez AI. Te wartości pole mieści na później.

## Decyzje i założenia

Runda pytań: `BRAK_PYTAŃ`. Pytań do użytkownika nie było.

Decyzje z opisu historyjki:

- Startowa etykieta starych zdjęć to modyfikacja. Tekst starych przepisów i wariantów zostaje ludzki. Skopiowana okładka dostaje modyfikację, rozpoznana okładka generatora dostaje wizualizację.
- Migracja uzupełnia puste pochodzenie i nie jest wartością domyślną nowych zapisów.
- Ten przyrost i wybór przy wgraniu wchodzą razem, zanim pojawią się nowe wgrania. Wybór przy wgraniu pozostaje poza tą historyjką.

Założenia:

1. Przy wariancie pochodzenie zdjęcia ma trzy wartości: fotografia, istotna modyfikacja, pełna wizualizacja, albo brak. Osobna flaga blokady jest domyślnie wyłączona. Osobne pole pochodzenia tekstu mieści też późniejsze wartości wariantu AI i przepisu utworzonego przez AI; ta migracja zapisuje wyłącznie „człowiek”. Kolumny poziomu weryfikacji i pomocy redakcyjnej nie powstają.
2. Okładka książki ma własne pole o tych samych trzech wartościach obrazu i własną flagę blokady. Książka nie dostaje pochodzenia tekstu.
3. Nowe wiersze startują z pustym pochodzeniem zdjęcia, pustym pochodzeniem tekstu i wyłączoną blokadą. Kolumna nie wstawia po cichu modyfikacji ani treści człowieka. Migracja tylko uzupełnia puste pola.
4. Plik jest, gdy ścieżka po obcięciu spacji jest niepusta. Sama spacja oznacza brak zdjęcia albo brak okładki. Migracja nie zagląda do Storage: plik bez wiersza nie dostaje etykiety.
5. Każdy istniejący wiersz przepisu i wariantu, także bez zdjęcia, prywatny i w koszu, dostaje pochodzenie tekstu „człowiek”, jeśli to pole jest puste. Pochodzenie zdjęcia „istotna modyfikacja” i wyłączoną blokadę dostaje tylko wiersz z plikiem. Starych zdjęć przepisów nie rozróżniamy po ścieżce.
6. Okładka z plikiem i ustawionym przepisem źródłowym dostaje własną modyfikację i wyłączoną blokadę. Wskazanie wystarcza: przepis może być w koszu, niepubliczny, zdjęty ze spisu książki albo bez własnego zdjęcia. Okładka z plikiem i pustym wskazaniem dostaje wizualizację i włączoną blokadę, bo tak generator okładki dziś zapisuje plik. Okładka bez pliku zostaje bez etykiety i z wyłączoną blokadą. Kolekcja nie dostaje własnych kolumn.
7. Klucz obcy okładki nie pozwala skasować przepisu, na który okładka wskazuje, więc urwany identyfikator w bieżących danych nie występuje. Reguła i tak patrzy na samo wskazanie.
8. Ponowne wykonanie uzupełnia wyłącznie puste pochodzenie. Już ustawiona wartość zostaje, także po późniejszej zmianie. Flaga blokady przy polu, które już ma pochodzenie, też zostaje. Świadome wyczyszczenie pola z powrotem do pustego znów podlega uzupełnieniu.
9. Uzupełnienie nie zmienia daty aktualizacji, nazwy, widoczności ani daty kosza. Zwykły zapis wiersza przepisu ustawia „właśnie edytowano”, a trigger rodziny nadpisuje datę kosza datą całej grupy i wyciągnąłby z kosza wariant skasowany osobno. Migracja ma zostawić te pola tak, jak były.
10. Ta historyjka nie zmienia odpowiedzi API, widoku szczegółów ani bieżącego kopiowania wariantu i okładki. Istniejące zapisy wymieniają kolumny z pominięciem nowych pól, więc kopia zostaje z pustym pochodzeniem do późniejszej historyjki kopiowania. Odczyt przepisów zostaje jak dziś: zalogowany widzi nieusunięty własny albo publiczny wiersz, zapisu z konta nie ma, książki zostają przy roli serwisu. Nowych reguł dostępu nie dodajemy.
11. Na świeżej bazie migracja widzi puste tabele, a dane demo dochodzą później. Te wiersze demo, które mają zdjęcie albo plik okładki, dostają te same jawne wartości co migracja, bez wartości domyślnej kolumny.

## Otwarte kwestie

Brak.

## Definition of Done

- Kryteria 1–10 spełnione na lokalnej bazie: przepis i wariant ze zdjęciem, prywatny, w koszu, bez pliku i ze samą spacją; okładka skopiowana, okładka generatora i okładka bez pliku; ponowienie po zmianie i po świadomym wyczyszczeniu; nowy wiersz bez po cichej etykiety; data aktualizacji, nazwa, widoczność i data kosza bez zmiany.
- Odpowiedzi API, widok szczegółów i bieżące kopiowanie zostają jak dziś. W przeglądarce: nie dotyczy (sama migracja i dane, bez zmiany ekranu).
- Testy jednostkowe: Vitest i `deno test` nie dotyczą, o ile nie zmieniono serwisów Angular ani funkcji Deno. Regeneracja typów bazy nie może zmienić kontraktów odpowiedzi.
- `npm run lint` i `npm run build` przechodzą. Gdy zmieniono funkcje Deno, ich lint, sprawdzenie typów i `deno test` też przechodzą. Bez testów Playwright.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
