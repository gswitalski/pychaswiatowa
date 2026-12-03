# PS-124: Karty kolekcji jak okładki książek kucharskich

## Opis

Jako **właściciel kolekcji przepisów**,
chcę **widzieć swoje kolekcje jako pionowe karty przypominające okładki książek kucharskich**,
aby **rozpoznać je od razu i przeglądać półkę zamiast listy pełnej szerokości wierszy**.

## Kontekst

Lista „Moje kolekcje” (`/collections`) to jasnoszare wiersze na całą szerokość obszaru treści (do 1200 px). Przy kolekcji z okładką stoi miniatura 40×40 px, przy pozostałych miniatury nie ma. W wierszu są nazwa, czasem opis oraz serce, ołówek i kosz. Kolejność jest alfabetyczna po nazwie. Kliknięcie wiersza otwiera `/collections/:id`.

Element listy ma już nazwę, opis (do 500 znaków, bywa pusty), `is_favorite` oraz `cover`: `{ recipe_id, image_path }` albo `null`. Okładkę ustawia właściciel na szczegółach wybranego przepisu (PS-123). Lista nie zwraca liczby przepisów. Nagłówek to „Moje kolekcje”, obok jest „Utwórz kolekcję” (nieaktywny w trakcie ładowania). Stany zostają: „Ładowanie kolekcji...”, błąd „Nie udało się wczytać kolekcji. Spróbuj ponownie później.” z „Spróbuj ponownie” oraz pusty stan „Nie masz jeszcze żadnych kolekcji” z „Utwórz pierwszą kolekcję”.

Serce ma etykietę „Ulubiona”, `aria-pressed` i podpowiedź „Oznacz jako ulubioną” albo „Usuń z ulubionych”. W trakcie zapisu jest zablokowane, a zmiana ulubionej jest optymistyczna. Ołówek ma podpowiedź „Edytuj”, kosz „Usuń”. Usunięcie pyta: tytuł „Usuń kolekcję”, treść „Czy na pewno chcesz usunąć kolekcję „{nazwa}”? Ta operacja jest nieodwracalna.”, przyciski „Usuń” i „Anuluj”.

Strona jest za logowaniem i uzupełnioną nazwą. Free, Premium i administrator widzą ją tak samo. Karta przepisu ma proporcję 3:2, odznaki i inne dane. Nagłówek szczegółów zostaje małym kwadratem przy tytule. Drzewo w pasku, formularz oraz wybór okładki są osobnymi miejscami.

## Zakres

1. Zamiana wierszy „Moje kolekcje” na siatkę pionowych kart o proporcji okładki około 3:4.
2. Dwa wyglądy karty z danych, które lista już zwraca: zdjęcie okładki albo płótno bez zdjęcia.
3. Serce, edycja i usuwanie na karcie, z dotychczasowym zachowaniem.
4. Testy jednostkowe karty ze zdjęciem i karty płóciennej.

## Poza zakresem

- Drzewo kolekcji w pasku bocznym i w szufladzie.
- Nagłówek szczegółów (mały kwadrat obok tytułu).
- Formularz tworzenia i edycji oraz wybór okładki na szczegółach.
- Wyszukiwarka i okno „Dodaj do kolekcji”.
- Ponowne użycie karty przepisu.
- Liczba przepisów, nowe pola, kontrakty, migracje i reguły dostępu.

## Zależności

Lista własnych kolekcji, okładka z PS-123 i ulubiona z PS-121. Ta historyjka zastępuje tylko miniaturę 40×40 px na liście. API listy się nie zmienia.

## Reguły

- **R1. Półka.** Wiersze stają się siatką kart w obecnym obszarze treści. Jedna kolumna na wąskim ekranie, dwie na tablecie, trzy albo cztery na desktopie, gdy szerokość na to pozwala. Proporcja karty to około 3:4. Kolejność alfabetyczna po nazwie, nagłówek „Moje kolekcje” i „Utwórz kolekcję” zostają.
- **R2. Dane.** Karta używa wyłącznie nazwy, opcjonalnego opisu, oznaczenia ulubionej i okładki `{ recipe_id, image_path }` albo `null`. Liczba przepisów nie dochodzi. Kontrakt, migracje i reguły dostępu bez zmian.
- **R3. Ze zdjęciem.** Gdy ścieżka okładki się wczytuje, zdjęcie wypełnia górę karty i jest przycięte do środka (`object-fit: cover`). Na dole jest pełnej szerokości pas z tłem powierzchni Material, tytułem i opisem. Tekst nie leży bezpośrednio na zdjęciu.
- **R4. Płótno.** Gdy okładka jest pusta albo zdjęcie się nie wczyta, cała karta jest płótnem. Kolor bierze się z krótkiej palety kontenerów Material z parą tekstu `on-*`, bez tokenu błędu, i jest stabilny dla tej samej nazwy. Tytuł jest duży i wyśrodkowany, opis stoi pod nim. Nieudane wczytanie nie czyści zapisu okładki.
- **R5. Tekst.** Na obu rodzajach karty tytuł mieści się w najwyżej trzech liniach, opis w dwóch. Pusty opis nie rysuje pustej linii. Etykieta dostępności linku zawiera pełną nazwę. Tekst zawsze leży na stałym tle. Wyśrodkowanie dotyczy płótna; pas przy zdjęciu ma tytuł i opis na tle powierzchni, bez osobnego wymogu środkowania.
- **R6. Akcje.** Serce, ołówek i kosz stoją w górnym prawym rogu, na półprzezroczystym tle, poza linkiem karty. Zostają dotychczasowe etykiety, podpowiedzi, blokada serca w trakcie zapisu, optymistyczna zmiana ulubionej i dialog potwierdzenia usunięcia. Kliknięcie tych przycisków nie otwiera kolekcji.
- **R7. Wejście, stany, kto.** Kliknięcie karty otwiera szczegóły. Ładowanie, błąd i pusta lista zostają. Stronę widzi zalogowany użytkownik z uzupełnioną nazwą; Free, Premium i administrator tak samo.
- **R8. Inne miejsca.** Drzewo paska, nagłówek szczegółów, formularz, wybór okładki, wyszukiwarka i okno „Dodaj do kolekcji” zostają. Karta przepisu nie jest używana ponownie.

## Kryteria akceptacji

1. **Półka.** *Given* właściciel ma kilka kolekcji, *When* otwiera „Moje kolekcje”, *Then* widzi pionowe karty około 3:4: jedna kolumna na wąskim ekranie, dwie na tablecie, trzy albo cztery na desktopie w obecnym obszarze treści. Kolejność jest alfabetyczna po nazwie. Nagłówek i „Utwórz kolekcję” zostają. To nie są wiersze na całą szerokość.
2. **Karta ze zdjęciem.** *Given* okładka ma ścieżkę, która się wczytuje, *When* karta jest na liście, *Then* zdjęcie wypełnia górę i jest przycięte do środka, a na dole jest pełnej szerokości pas powierzchni z tytułem i opisem. Tekst nie leży na zdjęciu dania.
3. **Karta płócienna.** *Given* okładka jest pusta albo zdjęcie się nie wczyta, *When* karta jest na liście, *Then* cała karta jest płótnem w kolorze z palety, stabilnym dla tej nazwy. Tytuł jest duży i wyśrodkowany, opis stoi pod nim. Dwie kolekcje o różnych nazwach mogą dostać różne kolory. Zapis okładki przy błędzie pliku zostaje.
4. **Długi tekst.** *Given* nazwa albo opis nie mieści się na karcie, *When* karta jest widoczna, *Then* tytuł urywa się po najwyżej trzech liniach, opis po dwóch, a etykieta dostępności linku zawiera pełną nazwę. Pusty opis nie zostawia pustego wiersza.
5. **Akcje.** *Given* karta jest na liście, *When* właściciel używa serca, ołówka albo kosza, *Then* przyciski są w górnym prawym rogu na półprzezroczystym tle, zachowują dotychczasowe etykiety i podpowiedzi, a kolekcja się nie otwiera. Serce w trakcie zapisu jest zablokowane, ulubiona zmienia się optymistycznie, a usunięcie pyta o potwierdzenie jak dziś.
6. **Szczegóły.** *Given* karta jest na liście, *When* właściciel klika kartę poza tymi przyciskami, *Then* otwierają się szczegóły tej kolekcji.
7. **Stany listy.** Ładowanie, błąd ze „Spróbuj ponownie” i pusta lista z „Utwórz pierwszą kolekcję” zostają. „Utwórz kolekcję” w nagłówku dalej jest nieaktywne w trakcie ładowania.
8. **Te same dane i role.** Lista nie pokazuje liczby przepisów i nie dostaje nowego pola. Free, Premium i administrator z uzupełnioną nazwą widzą tę samą półkę. Gość tej strony nie dostaje.
9. **Reszta aplikacji.** Drzewo kolekcji, nagłówek szczegółów, formularz tworzenia i edycji oraz wybór okładki zostają jak przed tą historyjką. Karta przepisu nie składa karty kolekcji. Wyszukiwarka i okno „Dodaj do kolekcji” nie dostają tych kart.

## Przypadki brzegowe

- Jedna kolekcja też jest kartą, nie wierszem na całą szerokość.
- Nazwa do 100 znaków i opis do 500 znaków mieszczą się w limicie linii. Pełna nazwa zostaje w etykiecie linku.
- Ta sama nazwa dostaje ten sam kolor płótna także po ponownym wejściu na listę. Zmiana nazwy może zmienić kolor, bo kolor zależy od nazwy, nie od identyfikatora ani od kolejności.
- Okładka pusta, bo przepis nie ma zdjęcia albo wypadł z kolekcji, daje płótno. Błąd wczytania pliku też daje płótno i nie kasuje ścieżki.
- Kliknięcie serca, ołówka i kosza nie przechodzi do szczegółów, także gdy przycisk leży nad zdjęciem.
- Po utworzeniu, zmianie nazwy albo usunięciu lista dalej jest alfabetyczna. Komunikaty tych akcji zostają jak dziś.

## Decyzje i założenia

1. Lista „Moje kolekcje” (`/collections`) zmienia się z pełnej szerokości wierszy w siatkę pionowych kart o proporcji okładki około 3:4. Nagłówek strony i przycisk „Utwórz kolekcję” zostają. Kolejność zostaje alfabetyczna po nazwie. Kliknięcie karty otwiera szczegóły kolekcji.
2. Karta korzysta wyłącznie z danych, które lista już zwraca: nazwa, opcjonalny opis (do 500 znaków), oznaczenie ulubionej oraz okładka `{ recipe_id, image_path }` albo `null`. Okładka jest ustawiana świadomie na wybranym przepisie (PS-123) i bywa pusta, gdy przepis nie ma zdjęcia albo wypadł z kolekcji. Gdy obraz się nie wczyta, karta też jest płótnem, a zapis okładki zostaje. API, kontrakty, migracje i reguły dostępu pozostają bez zmian. Liczba przepisów na liście nie występuje i nie jest dodawana.
3. Gdy okładka się wczytuje: zdjęcie wypełnia górę karty (`object-fit: cover`), a na dole jest pełnej szerokości pas z tłem powierzchni Material, tytułem i opisem. Gdy okładki nie ma albo zdjęcie się nie wczyta: cała karta jest płótnem. Kolor pochodzi z krótkiej palety tokenów kontenerów Material z parą tekstu `on-*`, bez tokenu błędu, i jest stabilny dla tej samej nazwy, więc kolekcje na półce mogą się różnić. Tytuł płótna jest duży i wyśrodkowany, opis stoi pod nim. Pas przy zdjęciu nie musi być wyśrodkowany. Tytuł mieści się w najwyżej trzech liniach, opis w dwóch. Pusty opis nie rysuje pustej linii. Pełna nazwa jest w etykiecie dostępności linku. Tekst leży na stałym tle, także przy zdjęciu dania.
4. Serce, ołówek i kosz zostają na karcie, w górnym prawym rogu, na półprzezroczystym tle i poza linkiem karty. Zostają dotychczasowe etykiety, podpowiedzi, blokada serca w trakcie zapisu, optymistyczna zmiana ulubionej i dialog potwierdzenia usunięcia. Kliknięcie tych przycisków nie otwiera kolekcji.
5. Siatka: jedna kolumna na wąskim ekranie, dwie na tablecie, trzy lub cztery na desktopie w obecnym obszarze treści. Stany ładowania, błędu i pustej listy zostają. Strona jest dostępna dla zalogowanego użytkownika z uzupełnioną nazwą; Free, Premium i administrator widzą ją tak samo.
6. Poza tą historyjką zostają: drzewo kolekcji w pasku bocznym, nagłówek szczegółów kolekcji (mała miniatura obok tytułu), formularz tworzenia i edycji, wybór okładki na stronie szczegółów, wyszukiwarka oraz okno „Dodaj do kolekcji”. Karty przepisów nie są używane ponownie: mają inne dane, odznaki i proporcję 3:2.
7. Miernik: lista wygląda jak półka okładek, kolekcja bez zdjęcia pozostaje czytelna, a ulubione, edycja, usuwanie i przejście do szczegółów działają jak dziś. Testy jednostkowe obejmują kartę ze zdjęciem i kartę płócienną.

## Otwarte kwestie

Brak.

## Definition of Done

- Scenariusze 2 i 3 mają testy Vitest: zdjęcie u góry i pas na dole, płótno przy braku okładki i przy błędzie obrazu, ten sam kolor dla tej samej nazwy, skrót tytułu do trzech linii i opisu do dwóch oraz pełna nazwa w etykiecie linku. Scenariusz 5 ma test, że serce, ołówek i kosz nie otwierają kolekcji. Bez testów E2E i bez `deno test`, bo API się nie zmienia.
- `ng lint` i `ng build` przechodzą.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
