# Historyjki epiku: Oznaczanie treści AI

- Epik: [PS-155](https://gswitalski.atlassian.net/browse/PS-155) — Oznaczanie treści AI
- Obszar: `ai-content-labeling`
- Analiza: `docs/results/new-features/epics/ai-content-labeling/ai-content-labeling-analysis.md`
- Data listy: 16 grudnia 2026

Kolejność implementacji jest kolejnością kluczy. PS-158 nie blokuje kodu pozostałych historyjek. Publikacja widocznych etykiet PS-159, PS-160 i PS-161 wymaga już opublikowanego PS-158. PS-162 jest rekomendowany i można go odłożyć.

| Klucz | Slug | Zależności |
|---|---|---|
| PS-156 | `image-origin-storage-and-migration` | brak |
| PS-157 | `upload-origin-choice-generator-lock` | PS-156 |
| PS-158 | `service-terms-ai-content-notice` | kodowe: brak; publikacja PS-159, PS-160 i PS-161 wymaga opublikowanego PS-158 |
| PS-159 | `visible-recipe-image-ai-label` | PS-156, PS-157; publikacja wymaga PS-158 |
| PS-160 | `cookbook-cover-label-snapshot` | PS-156, PS-157, PS-159; publikacja wymaga PS-158 |
| PS-161 | `ai-variant-label-diet-note` | PS-156, PS-157; publikacja wymaga PS-158 |
| PS-162 | `editorial-assistance-audit-record` | brak; rekomendowana, można odłożyć |

---

### PS-156: Zapis pochodzenia zdjęcia i migracja istniejących obrazów

**Slug:** `image-origin-storage-and-migration`

**Zależności:** brak

**Opis:**

Jako system, chcę przechowywać pochodzenie zdjęcia, flagę blokady i osobne pochodzenie tekstu oraz jednorazowo uzupełnić istniejące obrazy, aby późniejsze etykiety miały źródło w danych serwisu.

**Zakres:**

- Pochodzenie zdjęcia przy przepisie i wariancie: fotografia, istotna modyfikacja, wizualizacja albo brak uzupełnionego pochodzenia. Jedno zdjęcie na wariant (`image_path`) ma jedną klasyfikację.
- Osobna flaga blokady tej klasyfikacji.
- Osobne pochodzenie tekstu. Poziomu weryfikacji nie ma w danych ani w interfejsie.
- Własne pola pochodzenia i blokady okładki książki, niezależne od pól przepisu.
- Jednorazowa migracja pustego pochodzenia:
  - zdjęcie przepisu i wariantu, publiczne, prywatne i w koszu (`deleted_at`), dostaje modyfikację bez blokady;
  - tekst istniejącego przepisu i wariantu dostaje pochodzenie „człowiek”;
  - okładka z plikiem i ustawionym `cover_recipe_id` dostaje własną kopię modyfikacji, bez blokady;
  - okładka z plikiem i pustym `cover_recipe_id` dostaje wizualizację z blokadą;
  - okładka bez pliku zostaje bez etykiety.
- Ponowne uruchomienie migracji nie nadpisuje uzupełnionego pochodzenia ani korekty.
- Nowy zapis zdjęcia nie dostaje cichej wartości domyślnej w kolumnie.
- Historyjka kończy się na danych. Ekranów nie dodaje.

**Zakres wyłączony:**

- Wybór przy wgraniu, blokada nowego wyniku generatora i poprawka administratora na ekranie edycji.
- Rysowanie etykiet, ikona UE, regulamin, dopisek diety i zapis pomocy redakcyjnej.
- Etykieta kolekcji. Kolekcja nie ma własnego pliku.
- Poziom weryfikacji, odznaki „sprawdzone przez człowieka” i „ugotowane w kuchni”, znaki wodne, C2PA oraz wykrywanie treści pliku.
- Przeliczenie pul kredytów i nowe role.

**Kryteria akceptacji:**

1. Given przepis albo wariant ma plik zdjęcia i puste pochodzenie, a rekord jest publiczny, prywatny albo w koszu, When migracja uzupełnia istniejące obrazy, Then pochodzenie zdjęcia to modyfikacja, blokada jest wyłączona, a pochodzenie tekstu to „człowiek”.
2. Given okładka ma plik, ustawione `cover_recipe_id` i puste własne pola etykiety, When migracja uzupełnia istniejące obrazy, Then okładka dostaje własną kopię modyfikacji, bez blokady.
3. Given okładka ma plik, puste `cover_recipe_id` i puste własne pola etykiety, When migracja uzupełnia istniejące obrazy, Then okładka dostaje wizualizację z włączoną blokadą.
4. Given okładka nie ma pliku, When migracja uzupełnia istniejące obrazy, Then pola etykiety okładki pozostają puste.
5. Given pochodzenie zdjęcia, tekstu albo okładki jest już uzupełnione, także po ręcznej korekcie, When migracja uruchamia się ponownie, Then zapisane wartości i blokada pozostają bez zmian.
6. Given powstaje nowy przepis, wariant albo okładka, When zapis nie podał pochodzenia zdjęcia, Then kolumna nie wpisuje fotografii, modyfikacji ani wizualizacji jako wartości domyślnej.
7. Given model danych pochodzenia, When system zapisuje klasyfikację, Then pochodzenie zdjęcia, flaga blokady i pochodzenie tekstu są osobnymi informacjami, a poziomu weryfikacji nie da się zapisać.

**Przypadki brzegowe:**

- Przepis w koszu z `image_path` wchodzi do migracji na tych samych zasadach co przepis widoczny.
- Przepis bez pliku zdjęcia nie dostaje pochodzenia obrazu. Istniejący tekst i tak dostaje pochodzenie „człowiek”.
- Okładka bez pliku zostaje bez etykiety także wtedy, gdy `cover_recipe_id` jest ustawione.
- Kolekcja wskazuje przepis i nie dostaje własnych pól etykiety.
- Wiersz już oznaczony przez pierwsze uruchomienie jest przy ponowieniu traktowany jak korekta: migracja go nie przestawia.
- Nowy rekord z celowo pustym pochodzeniem zdjęcia nie jest przy ponowieniu migracji zamieniany na modyfikację.

**Decyzje i założenia:**

- Decyzja: dotychczasowe zdjęcia przepisów i wariantów startują od modyfikacji, nie od pełnej wizualizacji, i ta klasyfikacja nie jest zablokowana.
- Decyzja: istniejący tekst, także gdy część powstała wcześniej przez „Opis AI”, jest treścią człowieka.
- Decyzja: stara okładka skopiowana ze zdjęcia dziedziczy modyfikację. Okładka z plikiem i pustym `cover_recipe_id` jest rozpoznana jako wynik generatora i dostaje wizualizację z blokadą.
- Założenie: migracja uzupełnia wyłącznie rekordy istniejące w chwili pierwszego uruchomienia i wyłącznie puste pola pochodzenia. Znacznik wykonania albo równoważny ślad sprawia, że nowe puste pochodzenie zdjęcia i późniejsza korekta zostają nietknięte. Technika znacznika należy do planu implementacji.
- Założenie: zwykły zapis przepisu i wariantu ustawia pochodzenie tekstu na „człowiek”. Puste pochodzenie tekstu nie jest stanem nowego zwykłego zapisu. PS-161 w tej samej operacji tworzenia wariantu z „Opisu AI” zapisuje pochodzenie wariantu AI i nie poprawia wariantów utworzonych wcześniej.
- Założenie: napisy etykiet i ikona nie są częścią tej historyjki. Tu powstaje klasyfikacja, z której korzystają PS-159, PS-160 i PS-161.
- Założenie: kompresja do WebP może usunąć dane zaszyte w pliku. Pochodzenie żyje w danych serwisu.

---

### PS-157: Wybór pochodzenia przy wgraniu i blokada generatora

**Slug:** `upload-origin-choice-generator-lock`

**Zależności:** PS-156

**Opis:**

Jako autor przepisu, chcę przy wgraniu i podmianie wskazać pochodzenie zdjęcia, aby obraz z generatora przepisu został zapisany jako wizualizacja, której sam nie zdejmę.

**Zakres:**

- Przy każdym wgraniu i każdej podmianie zdjęcia przepisu lub wariantu autor wybiera: moja fotografia, zdjęcie istotnie zmienione przez AI albo obraz wygenerowany przez AI.
- Bez wyboru zdjęcie się nie zapisuje.
- Oba tryby generatora zdjęcia przepisu, z przepisu i z referencji istniejącego zdjęcia, pomijają pytanie. Wynik dostaje wizualizację i blokadę.
- Autor nie zmienia pochodzenia bieżącego pliku z generatora.
- Niezablokowaną modyfikację z migracji autor może przy edycji zmienić na fotografię, modyfikację albo wizualizację.
- Administrator poprawia klasyfikację zdjęcia przepisu na ekranie edycji, bez wymiany pliku i bez nowej roli.
- Kopia zdjęcia na nowy wariant kopiuje pochodzenie i blokadę z chwili kopiowania.
- Zapis i odczyt pochodzenia nie zużywają kredytów.
- System nie rozpoznaje pliku po jego treści.

**Zakres wyłączony:**

- Rysowanie etykiety przy zdjęciu na listach, w szczegółach i w kolekcji.
- Generator okładki, kopia etykiety okładki i osobny ekran etykiety okładki.
- Etykieta tekstu „Opisu AI”, dopisek diety i regulamin.
- Wykrywanie ponownego wgrania pliku wygenerowanego wcześniej.
- Nowe role, nowe pule kredytów oraz zmiana tego, kto może uruchomić generator.

**Kryteria akceptacji:**

1. Given autor wgrywa albo podmienia zdjęcie przepisu lub wariantu, When nie wskaże pochodzenia, Then zdjęcie się nie zapisuje i pochodzenie pozostaje puste.
2. Given autor wgrywa albo podmienia zdjęcie i wybiera fotografię, istotną modyfikację albo obraz wygenerowany, When zapis się udaje, Then pochodzenie jest równe temu wyborowi, a blokada generatora jest wyłączona.
3. Given autor korzysta z generatora zdjęcia przepisu w trybie z przepisu albo z referencji, When akceptuje wynik i plik zostaje zdjęciem przepisu, Then pochodzenie to wizualizacja, blokada jest włączona, a pytanie o wybór się nie pojawia.
4. Given bieżącym plikiem jest wynik generatora z włączoną blokadą, When autor próbuje zmienić pochodzenie bez wymiany pliku, Then zmiana jest odrzucona.
5. Given zdjęcie ma niezablokowaną modyfikację zapisaną przez migrację, When autor przy edycji wskaże fotografię, modyfikację albo wizualizację, Then pochodzenie zmienia się zgodnie ze wskazaniem, a blokada pozostaje wyłączona.
6. Given administrator otwiera edycję zdjęcia przepisu, When poprawi klasyfikację bez wymiany pliku, Then zapisane zostaje wskazane przez niego pochodzenie.
7. Given nowy wariant dostaje kopię pliku zdjęcia, ręcznie albo przy zapisie z „Opisu AI”, When kopia powstaje, Then nowy wariant dostaje pochodzenie i blokadę z tej chwili. Późniejsza zmiana źródła tej kopii nie zmienia.
8. Given operacja tylko zapisuje albo odczytuje pochodzenie, When się kończy, Then stan puli kredytów pozostaje bez zmian.
9. Given autor wgrywa nowy plik, także taki, który wcześniej wyszedł z generatora, i wybiera fotografię, When zapisze wybór, Then system przyjmuje ten wybór i nie porównuje treści pliku.

**Przypadki brzegowe:**

- Wynik generatora może powstać przed pierwszym zapisem przepisu. Wizualizacja i blokada wchodzą razem z akceptacją pliku. Do tego momentu rekord nie dostaje cichego pochodzenia.
- Podmiana zablokowanego pliku na inne wgrane zdjęcie jest nowym źródłem: wymaga nowego wyboru, a blokada poprzedniego pliku na ten plik nie przechodzi.
- „Moja fotografia” obejmuje standardową obróbkę fotografii.
- Portal nie ma osobnej funkcji drobnej ani istotnej poprawki zdjęcia w generatorze, więc oba tryby generatora są wizualizacją.
- Kopia niezablokowanej modyfikacji zostaje niezablokowana. Kopia pliku generatora zachowuje blokadę.
- Gość zdjęcia nie wgrywa. Generator zdjęcia zostaje przy Premium i administratorze oraz przy dotychczasowej puli `image`.
- Poprawka administratora dotyczy zdjęcia przepisu. Nie przepisuje okładki książki.

**Decyzje i założenia:**

- Decyzja: bez wyboru zdjęcie się nie zapisuje. Obraz z generatora portalu pomija pytanie i dostaje etykietę, której autor sam nie zdejmuje, dopóki ten plik jest bieżący.
- Decyzja: pomyłkę klasyfikacji zdjęcia przepisu poprawia administrator na ekranie edycji.
- Założenie: wybór autora (fotografia, modyfikacja, obraz wygenerowany) zapisuje się bez blokady. Blokadę włącza wynik generatora portalu oraz kopia takiego pliku.
- Założenie: gdy administrator ustawi fotografię albo modyfikację, blokada tego pliku przestaje obowiązywać i autor może później zmienić niezablokowane pochodzenie według reguł edycji. Gdy administrator zostawia wizualizację pliku z generatora, autor nadal sam jej nie zdejmuje.
- Założenie: etykieta jako napis i ikona powstaje w PS-159. Ta historyjka zapisuje klasyfikację i blokadę oraz pokazuje wybór przy wgraniu i edycji.
- Założenie: ponowne wgranie wygenerowanego obrazu jako „moja fotografia” jest znaną luką. Epik jej automatycznie nie zamyka.

---

### PS-158: Uzupełnienie regulaminu serwisu

**Slug:** `service-terms-ai-content-notice`

**Zależności:** kodowe brak. Publikacja PS-159, PS-160 i PS-161 wymaga opublikowanego PS-158.

**Opis:**

Jako użytkownik serwisu, chcę w regulaminie przeczytać ustalenia o wizualizacjach, błędach wariantów AI, sprawdzaniu składu, urządzeniach i poradzie specjalisty, aby poznać te zasady w dokumencie, który już obowiązuje.

**Zakres:**

- Uzupełnienie istniejącego regulaminu serwisu `public/assets/legal/terms.md`, pokazywanego na `/legal/terms`, o pięć tematów:
  1. wizualizacja nie jest zdjęciem ugotowanej potrawy;
  2. wariant przygotowany przez AI może zawierać błędy;
  3. przy alergii i diecie użytkownik sprawdza skład;
  4. urządzenia wymagają instrukcji producenta;
  5. treści serwisu nie zastępują porady lekarza ani dietetyka.
- Publikacja widocznych etykiet z PS-159, PS-160 i PS-161 idzie razem z tym uzupełnieniem: etykiety wchodzą do użytku, gdy ten tekst regulaminu jest już opublikowany.

**Zakres wyłączony:**

- Regulamin subskrypcji i strona `/legal/subscription`.
- Nowa strona „Jak tworzymy treści” i nowa trasa prawna.
- Zmiana funkcji etykiet, limitów AI, cen i pul kredytów.
- Przegląd prawnika. Może później zmienić zdania, bez zmiany funkcji epiku.
- Rozstrzygnięcie, czy portal jest dostawcą systemu AI w rozumieniu art. 50 ust. 2.

**Kryteria akceptacji:**

1. Given gość albo zalogowany użytkownik otwiera `/legal/terms`, When czyta regulamin serwisu, Then znajduje wszystkie pięć tematów w tym dokumencie.
2. Given uzupełnienie jest opublikowane, When użytkownik otwiera regulamin subskrypcji, Then ten dokument pozostaje bez zmian z tej historyjki.
3. Given użytkownik szuka informacji o wizualizacjach i wariantach AI, When porusza się po stronach prawnych serwisu, Then trafia do `/legal/terms`, a osobna strona o tworzeniu treści nie powstaje.
4. Given PS-159, PS-160 albo PS-161 są gotowe w kodzie, When uzupełnienie regulaminu nie jest jeszcze opublikowane, Then widoczne etykiety tych historyjek nie są oddawane użytkownikom.
5. Given regulamin już mówi o błędach i limitach funkcji AI, When dochodzi uzupełnienie, Then pięć tematów jest w tym samym regulaminie serwisu, a dotychczasowe zasady limitów pozostają.

**Przypadki brzegowe:**

- Sam opublikowany regulamin nie rysuje etykiety przy zdjęciu ani przy wariancie.
- Zmiana brzmienia zdań po późniejszym przeglądzie prawnika nie dodaje odznak, strony ani znakowania plików.
- Data aktualizacji regulaminu zmienia się wraz z publikacją uzupełnienia.
- Historyjkę można pisać równolegle z PS-156 i PS-157.

**Decyzje i założenia:**

- Decyzja: w epiku jest uzupełnienie regulaminu serwisu, bez regulaminu subskrypcji i bez osobnej strony.
- Decyzja: publikacja etykiet i uzupełnionego regulaminu idzie razem.
- Założenie: pięć tematów wchodzi do istniejącej części o funkcjach AI albo bezpośrednio przy niej. Numer punktu ustala plan, byle tekst był na `/legal/terms`.
- Założenie: tekst w tej historyjce jest projektem funkcji. Przegląd prawnika zostaje poza epikiem i może zmienić sformułowania.
- Założenie: art. 50 ust. 2 i techniczne znakowanie plików zostają decyzją przed komercyjnym startem, poza epikiem.

---

### PS-159: Widoczna etykieta zdjęcia przepisu i wariantu

**Slug:** `visible-recipe-image-ai-label`

**Zależności:** PS-156, PS-157. Publikacja wymaga opublikowanego PS-158.

**Opis:**

Jako osoba oglądająca przepis, chcę przy zdjęciu modyfikacji albo wizualizacji zobaczyć tekst i oficjalną ikonę UE, aby przy pierwszym kontakcie odróżnić je od fotografii.

**Zakres:**

- Jeden komponent etykiety zdjęcia: tekst i oficjalna ikona UE, z nazwą dostępną dla czytników ekranu. Napis nie jest wpalany w plik graficzny.
- Teksty: „Zdjęcie zmodyfikowane z wykorzystaniem AI” oraz „Wizualizacja potrawy wygenerowana przez AI”.
- Etykieta przy każdym widocznym zdjęciu przepisu lub wariantu: karty i listy, eksploracja, strona główna, ostatnio odwiedzane, pulpit, spis książki publicznej, szczegóły, formularz wariantów, drzewo kolekcji i szuflada planu.
- Gość widzi etykietę publicznej treści. Właściciel widzi etykietę swojego prywatnego przepisu.
- Fotografia i brak zdjęcia są bez etykiety zdjęcia.
- Kolekcja nie ma własnego pliku. Pokazuje aktualną etykietę zdjęcia wskazanego przepisu.
- Kontrakty odpowiedzi, które oddają zdjęcie przepisu lub wariantu, niosą pochodzenie potrzebne do narysowania etykiety. Gość dostaje je przez istniejące funkcje publiczne.

**Zakres wyłączony:**

- Okładki książek: lista książek, szczegóły książki, promocja okładki na stronie głównej i panel książek. To PS-160.
- Etykieta tekstu wariantu z „Opisu AI” i dopisek diety.
- Osobna etykieta w tabeli przepisów administratora, która zdjęcia nie rysuje.
- Nowy ekran kosza. Sam regulamin, sama ikona, dymek, stopka i metadane pliku jako zastępstwo etykiety.
- Znaki wodne, C2PA i wykrywanie pliku po treści.

**Kryteria akceptacji:**

1. Given zdjęcie ma pochodzenie modyfikacji albo wizualizacji, When jest widoczne na liście, w eksploracji, na stronie głównej, w ostatnio odwiedzanych, na pulpicie, w spisie książki publicznej, w szczegółach, w formularzu wariantów, w drzewie kolekcji albo w szufladzie planu, Then przy obrazie widać właściwy tekst etykiety i oficjalną ikonę UE.
2. Given zdjęcie ma pochodzenie fotografii albo przepis nie ma zdjęcia, When użytkownik otwiera ten sam rodzaj widoku, Then etykieta zdjęcia się nie pojawia.
3. Given publiczny przepis ma etykietę zdjęcia, When gość otwiera treść publiczną, Then widzi tę etykietę, a dane pochodzą z funkcji publicznej, nie z bezpośredniego odczytu tabeli.
4. Given prywatny przepis ma etykietę zdjęcia, When właściciel go otwiera, Then widzi etykietę. Inna osoba nie dostaje tego przepisu i jego etykiety.
5. Given kolekcja wskazuje przepis ze zdjęciem, When pochodzenie tego zdjęcia się zmieni, Then kolekcja pokazuje etykietę z aktualnego pochodzenia.
6. Given widok pokazuje okładkę książki, When użytkownik na nią patrzy, Then ta historyjka nie rysuje etykiety okładki.
7. Given tabela przepisów w panelu administratora nie rysuje zdjęcia, When administrator ją otwiera, Then nie dostaje osobnej etykiety obrazu.
8. Given miniatura w drzewie kolekcji albo w szufladzie planu ma etykietę, When użytkownik korzysta z widoku, Then tekst etykiety jest dostępny przy obrazie razem z ikoną.
9. Given kod etykiet jest gotowy, When PS-158 nie jest opublikowany, Then etykiety tej historyjki nie są oddawane użytkownikom.

**Przypadki brzegowe:**

- Puste pochodzenie nowego zdjęcia, zanim wybór z PS-157 zostanie zapisany, nie pokazuje etykiety i nie jest traktowane jak fotografia ani jak modyfikacja.
- Po przywróceniu przepisu z kosza zostaje etykieta zapisana przy tym zdjęciu.
- Osobnego ekranu kosza nie ma. Jeśli widok kosza pokaże zdjęcie, pokazuje też jego etykietę. Ta historyjka takiego ekranu nie tworzy.
- Zdjęcie w spisie książki publicznej jest zdjęciem przepisu i dostaje etykietę tej historyjki. Plik okładki książki jest poza nią.
- Jedna odpowiedź API, która oddaje `image_path` przepisu lub wariantu bez pochodzenia, zostawia obraz bez oznaczenia i nie spełnia kryterium 1.
- Kompresja WebP nie zdejmuje etykiety w interfejsie.
- Etykieta nie zużywa kredytów.

**Decyzje i założenia:**

- Decyzja: oznaczenie przy pierwszym kontakcie to tekst i oficjalna ikona UE. Sama ikona, dymek, stopka, sam regulamin albo metadane pliku nie wystarczają.
- Decyzja: „moja fotografia” i standardowa obróbka nie pokazują etykiety. Brak zdjęcia oznacza brak etykiety zdjęcia.
- Decyzja: kolekcja pokazuje aktualną etykietę wskazanego zdjęcia. Okładka książki ma własną kopię i jest w PS-160.
- Założenie: ciasny układ miniatur rozstrzyga plan widoków. Tekst etykiety i tak pozostaje dostępny przy obrazie.
- Założenie: komponent z tej historyjki jest tym samym komponentem, którego użyje PS-160.
- Założenie: publikacja czeka na opublikowany regulamin z PS-158, także gdy dane i widoki są już gotowe.

---

### PS-160: Etykieta okładki książki

**Slug:** `cookbook-cover-label-snapshot`

**Zależności:** PS-156, PS-157, PS-159. Publikacja wymaga opublikowanego PS-158.

**Opis:**

Jako osoba oglądająca książkę, chcę zobaczyć na okładce etykietę skopiowaną w chwili jej ustawienia, aby późniejsza zmiana zdjęcia przepisu zostawiła oznaczenie okładki w spokoju.

**Zakres:**

- Nowe ustawienie okładki ze zdjęcia kopiuje pochodzenie i blokadę z tej chwili do własnych pól okładki.
- Generator okładki zapisuje wizualizację z blokadą, bez pytania o wybór i bez osobnego przełącznika.
- Zamiana okładki na inne źródło nadaje etykietę nowego źródła.
- Późniejsza zmiana pliku albo pochodzenia zdjęcia przepisu nie przepisuje już ustawionej okładki.
- Administrator poprawia okładkę, ustawiając ją ponownie ze zdjęcia albo generując nową.
- Ta sama etykieta co w PS-159 jest na liście książek, w szczegółach książki, w promocji okładki na stronie głównej i w panelu książek.
- Osobnego ekranu samej etykiety okładki nie ma.

**Zakres wyłączony:**

- Etykiety zdjęć przepisów w spisie książki. To PS-159.
- Etykieta kolekcji i jej wskazanie na aktualne zdjęcie.
- Poprawka klasyfikacji zdjęcia przepisu na ekranie edycji. To PS-157. Taka poprawka nie przepisuje okładki.
- Nowe role, nowa pula kredytów i wykrywanie treści pliku.
- Regulamin. Publikacja tej historyjki i tak wymaga opublikowanego PS-158.

**Kryteria akceptacji:**

1. Given użytkownik uprawniony ustawia okładkę ze zdjęcia przepisu, When zapis się udaje, Then okładka dostaje własną kopię pochodzenia z tej chwili, a wraz z nią blokadę, jeśli źródło jest zablokowane.
2. Given okładka jest już ustawiona, When później zmienia się plik albo pochodzenie zdjęcia przepisu, także po poprawce administratora na edycji przepisu, Then etykieta okładki pozostaje kopią z chwili ustawienia.
3. Given administrator generuje okładkę, When zapisuje wynik, Then pochodzenie okładki to wizualizacja z włączoną blokadą, a pytanie o wybór się nie pojawia.
4. Given okładka ma wizualizację z generatora, When autor szuka osobnego przełącznika albo ekranu zdjęcia etykiety, Then takiej czynności nie ma.
5. Given okładka jest zastępowana innym zdjęciem przepisu albo nowym wynikiem generatora, When zapis się udaje, Then własne pola okładki dostają etykietę nowego źródła.
6. Given okładka ma modyfikację albo wizualizację, When jest widoczna na liście książek, w szczegółach, w promocji na stronie głównej albo w panelu książek, Then komponent etykiety z PS-159 pokazuje właściwy tekst i oficjalną ikonę UE.
7. Given okładka nie ma pliku albo ma pochodzenie fotografii, When widać ją w tych samych miejscach, Then etykieta okładki się nie pojawia.
8. Given kod etykiet okładek jest gotowy, When PS-158 nie jest opublikowany, Then etykiety okładek nie są oddawane użytkownikom.

**Przypadki brzegowe:**

- Okładki istniejące przed tą historyjką są już sklasyfikowane przez migrację PS-156. Ta historyjka nie uruchamia migracji ponownie.
- Ustawienie okładki ze zdjęcia o pochodzeniu fotografii kopiuje fotografię, więc etykiety nie widać.
- Ustawienie okładki z niezablokowanej modyfikacji kopiuje modyfikację bez blokady.
- Ustawienie okładki z zablokowanej wizualizacji kopiuje wizualizację i blokadę. Zdjęcie tej blokady odbywa się przez nowe ustawienie źródła, nie przez osobny ekran.
- Administrator poprawia taką okładkę, wybierając inne zdjęcie albo generując okładkę od nowa.
- Brak pliku okładki zostaje bez etykiety, także gdy `cover_recipe_id` jest ustawione.
- Kontrakt książki niesie własne pochodzenie okładki tam, gdzie widok rysuje plik okładki.

**Decyzje i założenia:**

- Decyzja: okładka trzyma kopię etykiety z chwili ustawienia. Kolekcja, poza tą historyjką, pokazuje etykietę aktualnego zdjęcia.
- Decyzja: generator okładki jest pełną wizualizacją. Autor nie zdejmuje jej osobnym przełącznikiem.
- Decyzja: osobnego ekranu etykiety okładki nie ma.
- Założenie: „ten sam komponent” oznacza komponent wprowadzony w PS-159, z tymi samymi tekstami i oficjalną ikoną UE.
- Założenie: generowanie okładki zostaje przy dotychczasowych uprawnieniach administratora i nie dostaje nowej puli. Sam zapis etykiety kredytów nie zużywa.
- Założenie: publikacja czeka na opublikowany regulamin z PS-158.

---

### PS-161: Etykieta wariantu z Opisu AI i dopisek diety

**Slug:** `ai-variant-label-diet-note`

**Zależności:** PS-156, PS-157. Publikacja wymaga opublikowanego PS-158.

**Opis:**

Jako osoba czytająca wariant, chcę widzieć, że wariant z „Opisu AI” powstał automatycznie, a przy rozpoznanej diecie wysokiego ryzyka dostać mocniejszy dopisek, aby nie przyjąć składu i parametrów za pewne.

**Zakres:**

- Pierwszy zapis wariantu ścieżką „Opisu AI”, także po poprawkach autora w formularzu, dostaje trwałą etykietę „Wariant przygotowany przez AI”.
- Przy treści tego wariantu jest krótka informacja, że skład, proporcje i parametry mogą być nietrafione.
- Mocniejszy dopisek, że trzeba sprawdzić skład produktu i że nie jest to gwarancja przy celiakii, alergii, laktozie ani diecie cukrzycowej, powstaje, gdy nazwa wariantu albo polecenie zawiera słowo z listy: celiakia, alergia, laktoza, cukrzyca, bezglutenowy, bez glutenu, alergik, bez laktozy, cukrzycowy, diabetyk.
- Wegetariański, wegański, termorobot, air fryer, grill, cukier i mąka dopisku nie włączają.
- Dopisek jest liczony raz, przy pierwszym zapisie, z nazwy i z polecenia przekazanego w tym zapisie. Potem zostaje.
- Ręczna edycja tekstu nie kasuje etykiety ani już zapisanego dopisku.
- Etykieta wariantu jest przy pierwszym kontakcie z wariantem. Informacja o błędach i dopisek są przy treści wariantu.
- Widoczność wariantu zostaje taka, jaką ustawił autor: prywatna albo publiczna.
- Skopiowane przy tym zapisie zdjęcie stosuje regułę kopii z PS-157.

**Zakres wyłączony:**

- Oznaczanie wstecz wariantów już zapisanych, także tych, których część powstała wcześniej przez „Opis AI”.
- Etykieta tekstu dla wariantu ręcznego i dla zwykłej asysty: import tekstu, zdjęć, linku, wyszukiwania i normalizacja składników. Słowo diety w ich nazwie etykiety tekstu nie dodaje.
- Włączanie dopisku ze składników, kroków albo samego wyglądu przepisu.
- Etykieta zdjęcia. Zostaje przy pochodzeniu obrazu z PS-156, PS-157 i PS-159.
- Funkcja „napisz przepis od zera” i etykieta przepisu utworzonego od podstaw przez AI.
- Nowe słowa listy diety. Ich dopisanie później nie jest zmianą zakresu tego epiku.
- Nowa pula kredytów. Wywołanie „Opisu AI” zostaje przy puli szkicu.

**Kryteria akceptacji:**

1. Given autor zapisuje nowy wariant ścieżką „Opisu AI”, także po własnych poprawkach w formularzu, When zapis się udaje, Then wariant ma trwałe pochodzenie tekstu AI i etykietę „Wariant przygotowany przez AI”, przy widoczności wybranej przez autora.
2. Given taki wariant jest czytany po raz pierwszy, When widać jego nazwę na karcie albo w innym miejscu pierwszego kontaktu, Then widać „Wariant przygotowany przez AI”. Przy treści wariantu widać krótką informację, że skład, proporcje i parametry mogą być nietrafione.
3. Given nazwa albo polecenie zawiera słowo z listy diety wysokiego ryzyka albo podaną odmianę, When następuje pierwszy zapis, Then przy treści wariantu zostaje także mocniejszy dopisek o sprawdzeniu składu i braku gwarancji.
4. Given nazwa albo polecenie zawiera wegetariański, wegański, termorobot, air fryer, grill, cukier albo mąka i nie zawiera słowa z listy wysokiego ryzyka, When następuje pierwszy zapis z „Opisu AI”, Then wariant ma etykietę AI i krótką informację o błędach, bez mocniejszego dopisku.
5. Given polecenie nie zawiera słowa z listy, na przykład prośba o lżejszą wersję, When zapis się udaje, Then mocniejszy dopisek nie powstaje, także gdy składniki wyglądają na dietę.
6. Given polecenie zawiera słowo z listy, na przykład „alergia”, When zapis się udaje, Then mocniejszy dopisek powstaje, także gdy składniki tego nie potwierdzają.
7. Given wariant ma już etykietę AI i ewentualny dopisek, When autor ręcznie zmieni nazwę, treść albo składniki, Then etykieta i dopisek pozostają.
8. Given wariant powstaje ręcznie albo zwykłą asystą, When w nazwie jest słowo diety, Then nie dostaje etykiety „Wariant przygotowany przez AI” ani dopisku.
9. Given wariant został zapisany, zanim ta ścieżka zaczęła oznaczać „Opis AI”, When jest później odczytywany, Then zostaje treścią człowieka, bez etykiety wariantu AI i bez dopisku.
10. Given pierwszy zapis z „Opisu AI”, When system liczy dopisek, Then dostaje nazwę wariantu i treść polecenia w tej operacji. Składniki i kroki same dopisku nie włączają.
11. Given kod etykiety wariantu jest gotowy, When PS-158 nie jest opublikowany, Then etykieta wariantu i dopisek nie są oddawane użytkownikom.

**Przypadki brzegowe:**

- Jedno słowo z listy wysokiego ryzyka wystarcza, nawet gdy obok jest słowo bez dopisku, na przykład „wegański” i „celiakia”.
- „Cukier” i „mąka” dopisku nie włączają. „Cukrzyca” i „cukrzycowy” włączają. Wykrycie „cukrzyca” nie może polegać na szukaniu samego „cukier”.
- „Bez glutenu” jest frazą z listy. Samo słowo „gluten”, jeśli nie wchodzi w tę frazę ani w „bezglutenowy”, dopisku nie włącza.
- Dopisek liczy się raz. Późniejsze dopisanie słowa diety do nazwy nie dodaje dopisku. Późniejsze usunięcie tego słowa dopisku nie kasuje.
- Polecenie, które dziś ginie po szkicu, musi dojść do zapisu. Bez niego dopisek opiera się tylko na nazwie, więc kryterium 10 wymaga przekazania polecenia.
- Enum diety `MEAT`, `VEGETARIAN`, `VEGAN` sam dopisku nie włącza.
- Gość widzi etykietę i dopisek publicznego wariantu. Właściciel widzi je na wariancie prywatnym.
- Kopia zdjęcia przy tym zapisie nie ustala etykiety tekstu. Etykieta tekstu wynika wyłącznie ze ścieżki „Opisu AI”.
- Sam zapis etykiety i dopisku nie zużywa kredytów.

**Decyzje i założenia:**

- Decyzja: nowy wariant z „Opisu AI” od pierwszego zapisu ma etykietę „Wariant przygotowany przez AI” i krótką informację o możliwych błędach składu, proporcji i parametrów.
- Decyzja: mocniejszy dopisek mówi, żeby sprawdzić skład produktu, i że nie jest to gwarancja przy celiakii, alergii, laktozie ani diecie cukrzycowej.
- Decyzja: startowa lista to celiakia, alergia, laktoza, cukrzyca oraz odmiany bezglutenowy, bez glutenu, alergik, bez laktozy, cukrzycowy, diabetyk.
- Decyzja: wariant wegetariański, wegański, na termorobot, air fryer i grill ma etykietę AI bez dopisku zdrowotnego. Cukier i mąka dopisku nie włączają.
- Założenie: dopasowanie ignoruje wielkość liter i uwzględnia podane formy z polskimi znakami. Innych odmian ta historyjka nie dopisuje.
- Założenie: miejsca pierwszego kontaktu to karta i pozostałe widoki, w których widać nazwę wariantu. Plan widoków wskaże komponenty. Informacja o błędach i dopisek zostają przy treści wariantu, nie zastępują etykiety na karcie.
- Założenie: warianty utworzone przed działaniem tej ścieżki, w tym historyczne wyniki „Opisu AI”, pozostają treścią człowieka. Historyjka ich nie poprawia wstecz.
- Założenie: publikacja czeka na opublikowany regulamin z PS-158.

---

### PS-162: Zapis pomocy redakcyjnej bez etykiety

**Slug:** `editorial-assistance-audit-record`

**Zależności:** brak. Historyjka jest rekomendowana i można ją odłożyć. Brak tego zapisu nie zostawia treści bez etykiety wymaganej przez PS-156–PS-161.

**Opis:**

Jako zespół serwisu, chcę niewidocznie zapisać fakt pomocy redakcyjnej, aby później sprawdzić, że przepis korzystał z importu albo normalizacji, bez pokazywania tego czytelnikowi.

**Zakres:**

- Niewidoczny zapis faktu udanej pomocy: import tekstu, import zdjęć, import linku, wyszukiwanie w internecie i normalizacja składników.
- Zapis zostaje w danych serwisu. Przepis, wariant i zdjęcie nie dostają z tego powodu etykiety dla czytelnika.

**Zakres wyłączony:**

- Etykieta zdjęcia, etykieta wariantu z „Opisu AI”, dopisek diety i regulamin.
- Oznaczanie korekty językowej i przeredagowania bez zmiany merytorycznej.
- Ekran audytu dla czytelnika, gościa i właściciela przepisu.
- Wykrywanie pliku po treści, znaki wodne i C2PA.
- Zastępowanie którejkolwiek wymaganej etykiety. Tej historyjki nie trzeba opublikować razem z PS-158.

**Kryteria akceptacji:**

1. Given kończy się udany import tekstu, zdjęć, linku albo wyszukiwania, When operacja zapisuje wynik, Then w danych zostaje fakt tej pomocy, a przepis nie dostaje etykiety dla czytelnika.
2. Given kończy się udana normalizacja składników, When operacja zapisuje wynik, Then w danych zostaje fakt tej pomocy, bez etykiety przy przepisie.
3. Given przepis powstał ręcznie, bez tych operacji, When zapis się udaje, Then fakt pomocy redakcyjnej nie powstaje.
4. Given gość, właściciel albo inny użytkownik czyta przepis, When pomoc redakcyjna została wcześniej zapisana, Then nie widzi oznaczenia tej pomocy.
5. Given PS-162 nie jest zrobione, When działają etykiety zdjęcia, okładki i wariantu z „Opisu AI”, Then wymagane etykiety są kompletne bez tego zapisu.

**Przypadki brzegowe:**

- Kilka rodzajów pomocy przy jednym przepisie zostawia osobny ślad każdego udanego rodzaju. Czytelnik i tak nie widzi żadnego z nich.
- Nieudana operacja pomocy nie tworzy faktu ukończonej pomocy.
- Zapis faktu nie zmienia pochodzenia zdjęcia ani pochodzenia tekstu i nie włącza dopisku diety.
- Zapis faktu nie zużywa kredytów. Sama pomoc dalej korzysta z dotychczasowych pul, jeśli już z nich korzysta.
- Historyjkę można zrealizować po etykietach albo odłożyć bez luki w oznaczaniu wymaganym przez epik.

**Decyzje i założenia:**

- Decyzja: import tekstu, zdjęć, linku, wyszukiwania i normalizacja składników są pomocą redakcyjną. Faktu nie pokazujemy jako etykiety przepisu.
- Decyzja: brak tego zapisu nie zostawia treści bez wymaganej etykiety, dlatego historyjkę można odłożyć.
- Założenie: „niewidoczny” oznacza brak etykiety i brak nowego widoku dla czytelnika. Forma zapisu w danych należy do planu implementacji.
- Założenie: ręczny przepis bez asystenta pozostaje przepisem człowieka i śladu pomocy nie dostaje.
- Założenie: korekta językowa i przeredagowanie bez zmiany merytorycznej nadal są poza etykietą. Ta historyjka nie zaczyna ich osobno rejestrować.
