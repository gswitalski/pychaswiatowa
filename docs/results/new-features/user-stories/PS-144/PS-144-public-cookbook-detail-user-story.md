# PS-144: Widok książki kucharskiej

## Opis

Jako **użytkownik portalu**
chcę **otworzyć książkę kucharską widoczną na stronie głównej**
aby **zobaczyć jej okładkę, tytuł, podtytuł i opis oraz karty przepisów z tej książki**.

## Kontekst

Strona domowa (`/`) jest ta sama dla gościa i zalogowanego. Sekcja „Książki kucharskie” stoi między „Moje ulubione kolekcje” a „Wypróbuj”. Pokazuje co najwyżej osiem okładek z puli: opublikowana, promowana i z niepustą ścieżką okładki. Przy więcej niż ośmiu każde wczytanie losuje ósemkę. Karta jest samą okładką (zdjęcie, tytuł wersalikami, podtytuł, kolor tytułu) i dziś niczego nie otwiera. Strzałki rzędu tylko przewijają.

Książkę zakłada administrator. Ma tytuł (1–100 znaków), podtytuł (do 150), opis (do 500), publikację, promocję i okładkę: ścieżkę zdjęcia, kolor tytułu oraz identyfikator przepisu źródłowego. Spis to konkretne wersje przepisów w kolejności ustawionej w panelu. Wersja dodana jako publiczna może później przestać być publiczna albo zostać usunięta; panel ją wtedy nadal widzi. Tabele książek i spisu czyta rola usługowa. Gość i konto nie mają do nich własnego odczytu.

Publiczny widok przepisu jest pod adresem z numerem i nazwą w ścieżce. Karta przepisu na listach publicznych pokazuje zdjęcie, nazwę, kategorię i ikony sprzętu. Serce, „Mój przepis” i „W moich kolekcjach” zależą od danych zalogowanego dla tego przepisu. Sekcja „Wypróbuj” te znaczki dziś obcina; ta historyjka ich nie zmienia, a na stronie książki znaczki są.

## Zakres

1. Odnośnik z okładki na stronie głównej do strony książki, dla gościa i każdej zalogowanej roli.
2. Strona książki pod adresem z numerem książki: nagłówek na szerokość kolumny treści oraz karty nadal publicznych wersji ze spisu.
3. Odczyt książki i spisu przez funkcję brzegową na roli usługowej, bez logowania. Znaczki zalogowanego tylko przy koncie.
4. Testy jednostkowe strony, odnośnika i reguł odczytu.

## Poza zakresem

- Katalog wszystkich książek, zmiana puli i losowania ósemki, dashboard.
- Panel administratora: edycja, flagi, okładka, spis, ostrzeżenie o promocji bez okładki.
- Sortowanie, filtrowanie, szukanie i „wczytaj więcej” na stronie książki.
- Hero, wyszukiwarka, „Wypróbuj”, „Najnowsze przepisy” i blok Premium.
- Polityki odczytu tabel książek dla gościa i konta.

## Zależności

Pula i karta okładki na stronie głównej. Spis wersji i kolejność w panelu. Okładka, podtytuł i kolor tytułu. Publiczny widok przepisu i karta przepisu. Funkcja brzegowa strony domowej oraz publiczny bucket zdjęć przepisów.

## Kryteria akceptacji

1. **Wejście ze strony głównej.** *Given* na stronie głównej widać okładkę książki, *When* gość, zwykły użytkownik, premium albo administrator ją uruchamia, *Then* otwiera się strona tej książki pod adresem z jej numerem. Zalogowany jest w ramce z menu bocznym, gość w ramce publicznej. Dashboard i panel administratora tej strony nie mają.
2. **Adres poza ósemką.** *Given* książka jest opublikowana, promowana i ma zapisaną okładkę, ale nie weszła do aktualnej ósemki, *When* ktoś otwiera jej adres, *Then* strona się wczytuje. Strona główna nadal pokazuje co najwyżej osiem okładek i nadal je losuje, gdy pula jest większa.
3. **Brak strony.** *Given* książka jest szkicem, jest opublikowana bez promocji, jest promowana bez zapisanej ścieżki okładki albo numer nie istnieje, *When* ktoś otwiera adres, *Then* widzi „Nie znaleziono książki” i nie widzi flag, opisu ani spisu. Ścieżka z samych spacji liczy się jak brak okładki.
4. **Nagłówek.** *Given* książka ma podtytuł, opis i kolor tytułu, a szerokość jest co najmniej 600 px, *When* strona jest widoczna, *Then* nagłówek wypełnia kolumnę treści (wyśrodkowaną, do około 1400 px, obok menu bocznego u zalogowanego). Po lewej jest okładka jak na stronie głównej: zdjęcie 3:4 o szerokości około 240 px, wyrównane do góry, tytuł wersalikami (do trzech linii) i podtytuł (do dwóch) w kolorze tytułu. Po prawej są pełne tytuł, podtytuł i opis w kolorach tekstu strony, bez koloru z okładki i bez wersalików. Opis na okładce się nie pojawia. Czytnik czyta tytuł po prawej; napis na zdjęciu pomija.
5. **Pusty podtytuł i opis.** *Given* podtytuł albo opis jest pusty, *When* nagłówek jest widoczny, *Then* pusta linia tego pola nie zostaje. Drugie pole, jeśli jest, zostaje.
6. **Zdjęcie okładki.** *Given* ścieżka jest zapisana, a plik albo adres się nie wczytuje, *When* strona jest widoczna, *Then* zostaje ikona sztućców, tytuł i podtytuł na okładce oraz tekst po prawej. Strona nie przechodzi w „nie znaleziono”.
7. **Wąski ekran.** *Given* szerokość jest mniejsza niż 600 px, *When* nagłówek jest widoczny, *Then* okładka stoi nad tekstem, nagłówek dalej wypełnia kolumnę, a szerokość okładki nie przekracza około 240 px.
8. **Karty wersji.** *Given* w spisie są publiczne, nieusunięte wersje oraz wersja prywatna i usunięta, *When* strona się wczytuje, *Then* widać tylko publiczne, nieusunięte, każdą osobno, w kolejności z panelu (przy remisie wyższy numer przepisu później). Karta ma zdjęcie, nazwę, kategorię i ikony sprzętu. Zalogowany widzi serce, gdy ta wersja jest jego ulubioną, „Mój przepis”, gdy jest jej autorem, i „W moich kolekcjach”, gdy jest w jego kolekcjach i nie jest autorem. Gość tych znaczków nie widzi. Nie ma menu usuwania ani ustawiania okładki.
9. **Wejście w przepis.** *Given* karta wersji jest widoczna, *When* ktoś ją uruchamia, *Then* otwiera się publiczny widok tej wersji. Własny publiczny przepis też otwiera ten widok.
10. **Dwie wersje jednej potrawy.** *Given* książka ma dwie wersje jednej potrawy, która ma więcej niż jedną wersję, *When* spis jest widoczny, *Then* są dwie karty, a nazwa wersji jest na karcie. Każda otwiera swoją wersję. *Given* potrawa ma jedną wersję, *When* karta jest widoczna, *Then* dopisku wersji nie ma.
11. **Pusty spis.** *Given* książka kwalifikuje się do strony, a po odrzuceniu prywatnych i usuniętych nie zostaje żaden przepis, *When* odczyt się kończy, *Then* nagłówek zostaje, pod nagłówkiem „Przepisy” jest komunikat, że książka nie ma przepisów, i nie ma kart.
12. **Ładowanie i błąd.** *Given* odczyt jeszcze trwa, *When* strona jest otwarta, *Then* widać stan ładowania, a pusta treść nie mruga. *Given* odczyt się nie udaje, *When* strona jest otwarta, *Then* jest komunikat i ponowienie. „Nie znaleziono książki” jest osobnym stanem.
13. **Rząd na stronie głównej.** *Given* sekcja książek jest widoczna, *When* ktoś używa strzałki przewijania, *Then* rząd tylko się przewija. *When* uruchamia okładkę, także tę z ikoną zastępczą, *Then* przechodzi na stronę książki. Nazwa odnośnika to tytuł książki.
14. **Kanał odczytu.** *Given* gość i zalogowany otwierają tę samą książkę, *When* odczyt wraca, *Then* oba wywołania idą przez funkcję brzegową na roli usługowej. Zestaw książki i przepisów jest ten sam. Znaczki są tylko u zalogowanego i dotyczą wersji na karcie. Przeglądarka nie czyta tabel książek. Zdjęcie okładki bierze się z adresu http(s) albo z publicznego bucketa zdjęć przepisów, bez sprawdzania, czy przepis źródłowy nadal jest publiczny.
15. **Seed.** *Given* lokalny seed ma trzy książki opublikowane, niepromowane i z okładkami, *When* ktoś otwiera ich adresy, *Then* widzi „Nie znaleziono książki”. *Given* administrator włącza promocję jednej z nich, *When* ktoś otwiera jej adres, *Then* strona się wczytuje, także gdy książka nie jest w aktualnej ósemce.

## Przypadki brzegowe

- Jedna publiczna wersja: jedna karta, bez dopisku wersji, gdy potrawa nie ma innych wersji.
- Opis ma 500 znaków i jest pokazany w całości po prawej; okładka go nie przycina, bo go nie zawiera.
- Długi tytuł na okładce urywa się po trzech liniach, podtytuł po dwóch; po prawej tytuł i podtytuł są w całości.
- Przepis źródłowy okładki prywatny, usunięty albo bez zdjęcia nie zabiera okładki, dopóki zapisana ścieżka zostaje.
- Wyłączenie promocji albo publikacji po wejściu na stronę: następne wczytanie pokazuje „Nie znaleziono książki”.
- Dwie karty tej samej potrawy nie zlewają się w jedną. Ten sam przepis nie występuje w jednej książce dwa razy.
- Serce jest oznaczeniem, tak jak na istniejącej karcie przepisu.
- Błąd zdjęcia jednej karty przepisu nie chowa nagłówka ani pozostałych kart.

## Decyzje i założenia

1. Otwiera się każda książka opublikowana, promowana i z zapisaną okładką, także gdy akurat nie weszła do losowej ósemki. Szkic, książka bez promocji i książka bez okładki pokazują „Nie znaleziono książki”, tym samym komunikatem co nieznany numer. Adres to `/cookbooks/{numer}`.
2. Po lewej zostaje ta sama okładka co na stronie głównej, z namalowanym tytułem i podtytułem. Po prawej tytuł, podtytuł i opis są zwykłym tekstem w kolorach strony. Kolor tytułu zostaje tylko na okładce.
3. Każda nadal publiczna wersja jest osobną kartą w kolejności z panelu, wygląda jak karta przepisu z list publicznych i dodatkowo pokazuje znaczki zalogowanego. Kliknięcie otwiera publiczny widok tej wersji.
4. Widownia jest ta sama co sekcji na stronie głównej: gość i każda rola. Logowanie nie jest bramką. Zalogowany widzi stronę w ramce aplikacji, gość w ramce publicznej.
5. Cała okładka na stronie głównej jest odnośnikiem. Strzałki nadal tylko przewijają. Pula, limit ośmiu i losowanie zostają.
6. Nagłówek wypełnia kolumnę treści strony. Od 600 px okładka jest po lewej, tekst po prawej. Poniżej 600 px okładka jest nad tekstem. Okładka ma proporcję 3:4 i szerokość około 240 px, bez rozciągania do wysokości opisu.
7. Pusty podtytuł i pusty opis nie zostawiają pustego miejsca. Nad kartami jest nagłówek „Przepisy”. Pusty spis zostawia nagłówek książki i komunikat, że przepisów nie ma.
8. Napis na zdjęciu pomija czytnik ekranu, bo tytuł po prawej jest nagłówkiem strony. Tytuł karty przeglądarki jest tytułem książki.
9. Spis pomija wersje niepubliczne i usunięte, bez pustego miejsca. Kolejność to kolejność z panelu, a przy remisie wyższy numer przepisu później. Brak wyszukiwania, filtra, sortowania i stronicowania.
10. Znaczki liczą się dla wersji na karcie: serce przy ulubionej, „Mój przepis” przy autorze, „W moich kolekcjach” przy cudzej wersji będącej w kolekcjach zalogowanego. Gość ma wszystkie trzy wyłączone. Sekcja „Wypróbuj” nadal swoje znaczki obcina.
11. Odczyt idzie przez funkcję brzegową na roli usługowej. Tabele książek zostają bez własnego odczytu dla gościa i konta. Okładka jest zapisaną kopią zdjęcia.
12. Poza tą historyjką: katalog książek, zmiany panelu, dashboardu i pozostałych sekcji strony głównej.

Runda 2 nie dodała pytań. Skutki odpowiedzi (stabilny adres poza ósemką, tytuł na okładce i obok niej, osobna karta każdej wersji ze znaczkami) są powyżej.

Dopowiedzenia z kodu, bez nowej decyzji: ikona zapasowa to ikona sztućców, jak na okładce strony głównej (6). Próg 600 px jest progiem rzędu książek na stronie głównej (7). Bucket zdjęć to `recipe-images` (14). Kolejność spisu w panelu jest po pozycji, a przy remisie po numerze przepisu (8). Sekcja „Wypróbuj” zeruje kolekcje i nie przekazuje ulubionych na kartę; listy publiczne niosą właściciela, kolekcje i ulubione, i z nich korzysta strona książki (8, 10).

## Otwarte kwestie

Brak.

## Definition of Done

- Scenariusze 1, 4–8 i 10–13 mają testy jednostkowe Vitest strony książki i odnośnika na stronie głównej: przejście z okładki, nagłówek, puste pola, ikona okładki, próg 600 px, kolejność kart i znaczki, dwie wersje, pusty spis, ładowanie, błąd i strzałki rzędu.
- Scenariusze 2, 3, 8, 14 i 15 oraz filtr wersji publicznych mają testy jednostkowe tam, gdzie wykonywany jest odczyt. Gdy reguły są w funkcji brzegowej, dochodzi `deno test`.
- `ng lint` i `ng build` przechodzą. Bez testów E2E.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
