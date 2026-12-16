# Analiza epiku: oznaczanie treści AI

Obszar: `ai-content-labeling`. Data: 16 grudnia 2026.

Źródła: brief, punktowo PRD i referencja, kod, migracje i RLS oraz dwa opracowania prawne z 16 grudnia 2026 (AI Act, art. 50, wytyczne Komisji, warianty przepisów). Analiza opisuje funkcje. Nie tworzy historyjek, nie zapisuje ich w Jirze i nie zmienia regulaminu.

## Cel i wartość

Użytkownik ma przy pierwszym kontakcie z obrazem odróżnić fotografię potrawy od wizualizacji albo istotnej przeróbki AI oraz przy wariancie z „Opisu AI” wiedzieć, że skład i parametry mogły powstać automatycznie. Przy diecie wysokiego ryzyka dostaje mocniejszy dopisek.

Wartość: polityka przejrzystości ostrożniejsza niż bezsporne minimum z opracowań prawnych, mniejsza szansa pomylenia wizualizacji z ugotowaną potrawą i jasna granica między przepisem człowieka a wariantem AI. Etykiety nie są nową ofertą Premium i nie zużywają kredytów.

Miernik: każde objęte polityką zdjęcie ma czytelną etykietę tam, gdzie jest widać; nowy wariant z „Opisu AI” ma etykietę od pierwszego zapisu, a przy rozpoznanych słowach diety także mocniejszy dopisek; dotychczasowe przepisy nie dostają etykiety tekstu AI; regulamin serwisu zawiera uzgodnione uzupełnienie.

## Stan obecny

- Wariant ma jedno zdjęcie (`recipes.image_path`). Miękkie usunięcie: `deleted_at`. Brak pól pochodzenia obrazu i tekstu.
- Generator zdjęcia przepisu (Gemini, Premium albo administrator, pula `image`) ma dwa tryby: z przepisu i z referencją istniejącego zdjęcia. Wynik można uzyskać przed pierwszym zapisem przepisu. Po akceptacji plik trafia do formularza. Kompresja do WebP (`ImageCompressionService`) usuwa dane zaszyte w obrazie.
- „Opis AI” (`variant_instruction`) zużywa pulę szkicu. Autor dostaje formularz i zapisuje wariant przez `POST /recipes/{id}/variants/ai`. Zapis kopiuje plik zdjęcia źródłowego na nowy wariant. Tryby tekst, obraz, link i wyszukiwanie w internecie oraz normalizacja składników nie oznaczają dziś pochodzenia.
- Okładka książki to własny plik (`cover_image_path`). Okładka ze zdjęcia wariantu zapisuje `cover_recipe_id`. Okładka z generatora administratora zostawia puste `cover_recipe_id` (`admin_set_cookbook_ai_cover`). Kolekcja nie ma własnego pliku: `collections.cover_recipe_id` wskazuje przepis.
- Role: gość, `user`, `premium`, `admin`. Zapis przepisów idzie przez Edge Functions (`service_role`). RLS `recipes`: zalogowany czyta swój nieusunięty przepis albo publiczny; gość tabeli nie czyta. Katalog publiczny idzie przez funkcje `explore` i `public`.
- Regulamin serwisu: `public/assets/legal/terms.md`, trasa `/legal/terms`. Sekcja o funkcjach AI mówi o błędach i limitach. Nie ma jeszcze zdań o wizualizacji, wariantach AI, diecie, urządzeniach i poradzie lekarza w uzgodnionym brzmieniu. Regulamin subskrypcji jest osobnym plikiem.
- Enum diety to `MEAT`, `VEGETARIAN`, `VEGAN`. Celiakia, alergia, laktoza i cukrzyca nie są polami przepisu.
- Zdjęcie widać na karcie przepisu (listy, eksploracja, strona główna, ostatnio odwiedzane, pulpit, spis książki publicznej), w szczegółach, w formularzu wariantów, w drzewie kolekcji, w szufladzie planu oraz na okładkach książek (lista publiczna, szczegóły, promocja na stronie głównej, panel książek). Tabela przepisów w panelu administratora nie renderuje zdjęcia. Osobnego ekranu kosza ze zdjęciami w kodzie nie ma; rekordy w koszu mają `deleted_at` i mogą mieć `image_path`.

## Zakres

W epiku są trzy rzeczy: widoczne etykiety, zapis pochodzenia w danych serwisu oraz uzupełnienie regulaminu serwisu.

Oznaczenie jest czytelne przy pierwszym kontakcie z daną treścią: tekst i oficjalna ikona UE. Sama ikona, dymek, stopka, sam regulamin albo metadane pliku nie wystarczają. Napis nie jest wpalany w plik graficzny.

## Zakres wyłączony

- Odznaki „sprawdzone przez człowieka” i „ugotowane w kuchni” oraz jakikolwiek poziom weryfikacji.
- Osobna strona „Jak tworzymy treści” i zmiany regulaminu subskrypcji.
- Techniczne znaki wodne i metadane C2PA. Pochodzenie żyje w danych serwisu.
- Funkcja „napisz przepis od zera”. Zasada na przyszłość: taki przepis dostałby etykietę przepisu utworzonego przez AI.
- Artykuły o zdrowiu i ich kontrola redakcyjna.
- Weryfikacja treści etykiet, dopisku i regulaminu przez prawnika. Może zmienić sformułowania, nie funkcje.
- Decyzja, czy portal jest dostawcą systemu AI w rozumieniu art. 50 ust. 2 (techniczne znakowanie plików). Zostaje przed komercyjnym startem, poza epikiem.
- Nowe role, nowe pule kredytów i osobny ekran samej etykiety okładki.

## Polityka oznaczania

Decyzja produktowa oparta na analizie prawnej, ostrożniejsza niż minimum opisane w źródłach.

Bez etykiety: korekta językowa, przeredagowanie bez zmiany merytorycznej, standardowa obróbka fotografii, import tekstu, zdjęć, linku i wyszukiwania w internecie, normalizacja składników, ręczny przepis bez asystenta, dotychczasowe przepisy i warianty (także te, których część powstała wcześniej przez „Opis AI”).

Z etykietą:

| Treść | Etykieta |
|---|---|
| Istotna generatywna modyfikacja fotografii | „Zdjęcie zmodyfikowane z wykorzystaniem AI” |
| Obraz wygenerowany w całości, oba tryby generatora przepisu i generator okładki | „Wizualizacja potrawy wygenerowana przez AI” |
| Nowy wariant z „Opisu AI” | „Wariant przygotowany przez AI” oraz krótka informacja, że skład, proporcje i parametry mogą być nietrafione |
| Ten sam wariant, gdy nazwa albo polecenie zawiera słowo diety wysokiego ryzyka | etykieta plus mocniejszy dopisek |
| Przepis utworzony od podstaw przez AI | etykieta przepisu utworzonego przez AI; funkcji w portalu nie ma |

Wariant wegetariański, wegański, na termorobot, air fryer i grill: etykieta AI bez dopisku zdrowotnego. Dieta wysokiego ryzyka: celiakia, alergia, laktoza, cukrzyca i oczywiste odmiany tych słów.

Opcja „moja fotografia” przy wgraniu obejmuje też standardową obróbkę i nie pokazuje etykiety.

## Klasyfikacja funkcji

### Niezbędne

1. **Zapis pochodzenia zdjęcia przy wariancie.** Jedno zdjęcie, rozróżnienie fotografii, istotnej modyfikacji i pełnej wizualizacji oraz brak zdjęcia. Boolean by tego nie uniósł. Pochodzenie tekstu jest osobnym polem. Poziomu weryfikacji nie zapisujemy.
2. **Migracja dotychczasowych zdjęć.** Każde istniejące zdjęcie przepisu i wariantu (publiczne, prywatne, także w koszu) dostaje na start „Zdjęcie zmodyfikowane z wykorzystaniem AI”. Etykieta nie jest zablokowana. Istniejący tekst zostaje treścią człowieka.
3. **Wybór przy każdym wgraniu.** Autor wskazuje: moja fotografia, zdjęcie istotnie zmienione przez AI albo obraz wygenerowany przez AI. Bez wyboru zdjęcie się nie zapisuje.
4. **Etykieta generatora, której autor sam nie zdejmuje.** Oba tryby zdjęcia przepisu i okładka z generatora. Pomyłkę zdjęcia przepisu poprawia administrator. Okładkę administrator poprawia, ustawiając ją ponownie albo generując nową.
5. **Widoczna etykieta zdjęcia wszędzie, gdzie to zdjęcie widać**, z tekstem i ikoną UE. Gość widzi etykiety treści publicznych. Właściciel widzi etykietę przepisu prywatnego.
6. **Okładka książki.** Kopia etykiety w chwili kopiowania ze zdjęcia. Rozpoznana istniejąca okładka generatora (plik jest, puste `cover_recipe_id`) od razu dostaje wizualizację. Późniejsza zmiana zdjęcia przepisu nie przepisuje okładki. Zamiana okładki na inne źródło nadaje etykietę nowego źródła. Kolekcja bez własnego pliku pokazuje aktualną etykietę wskazanego zdjęcia.
7. **Trwała etykieta nowego wariantu z „Opisu AI”** i krótka informacja o możliwych błędach. Mocniejszy dopisek przy rozpoznanych słowach diety. Ręczna edycja tekstu nie kasuje pochodzenia. Dopisanie słowa do listy nie zmienia zakresu epiku.
8. **Uzupełnienie regulaminu serwisu:** wizualizacje nie są zdjęciem ugotowanej potrawy; warianty AI mogą mieć błędy; przy alergii i diecie użytkownik sprawdza skład; urządzenia wymagają instrukcji producenta; treści nie zastępują porady lekarza ani dietetyka.
9. **Uprawnienia bez nowych ról.** Autor ustawia pochodzenie własnego zdjęcia. Administrator może poprawić klasyfikację. Etykiety nie zużywają kredytów. Generowanie zdjęcia zostaje przy Premium i puli zdjęć, szkic i wariant przy puli szkiców.

### Rekomendowane

10. **Niewidoczny zapis pomocy redakcyjnej** (import tekstu, zdjęć, linku, wyszukiwania w internecie, normalizacja składników). Fakt zostaje w danych, etykiety przepisu nie pokazujemy. Ułatwia późniejszy audyt. Brak tego zapisu nie zostawia treści bez wymaganej etykiety.

## Zależności

- Zapis i migracja blokują wybór przy wgraniu, etykiety na ekranach, okładki i wariant AI.
- Widoczna etykieta zdjęcia korzysta z jednego komponentu (tekst, ikona, dostępność). Okładki, karty, szczegóły i kolekcje używają tego samego komponentu.
- Etykieta wariantu AI zależy od zapisu pochodzenia tekstu. Skopiowane przy tym zdjęcie stosuje regułę kopii pochodzenia zdjęcia.
- Regulamin można pisać równolegle. Publikacja etykiet i uzupełnionego regulaminu idzie razem: sam regulamin etykiety nie zastępuje.
- Kontrakty DTO list, szczegółów, książek publicznych i panelu muszą nieść pochodzenie tam, gdzie ekran rysuje obraz albo nazwę wariantu AI. Gość dostaje je przez istniejące funkcje publiczne, nie przez bezpośredni odczyt tabeli.
- Płatności, pule kredytów, role JWT i regulamin subskrypcji zostają bez zmian.

Kolejność: najpierw dane i migracja, potem widoczne etykiety (od razu widać etykietę startową), równolegle wybór przy wgraniu i blokada generatora, następnie okładki w bieżącym użyciu i wariant „Opis AI”. Regulamin przed wypuszczeniem etykiet. Zapis pomocy redakcyjnej na końcu, można go odłożyć.

## Ryzyka

- **Nadmiarowa etykieta startowa.** Prawdziwe stare fotografie będą przez czas oznaczone jako zmodyfikowane przez AI, aż autor poprawi je przy edycji. To świadomy koszt decyzji migracyjnej.
- **Luka diety.** Mocniejszy dopisek zależy od nazwy wariantu albo polecenia „Opisu AI”, nie od składników. Polecenie „zrób lżejszą” bez słowa z listy nie włączy dopisku, nawet gdy wynik wygląda na dietę. Odwrotnie, słowo „alergia” w poleceniu włączy dopisek.
- **Ponowne wgranie pliku generatora jako „moja fotografia”.** Blokada dotyczy bieżącego pliku z generatora. Nowy plik wymaga nowego wyboru. Autor może wgrać ten sam obraz i wybrać fotografię. Administrator poprawia klasyfikację; epik nie wykrywa takiego pliku automatycznie.
- **Pominięta powierzchnia.** Etykieta musi wejść w każdy DTO, który dziś oddaje `image_path` albo okładkę. Jedna lista bez pola zostawia obraz bez oznaczenia.
- **Ciasny układ.** Drzewo kolekcji i szuflada planu mają małe miniatury. Tekst etykiety i tak ma być dostępny przy obrazie; sama ikona nie wystarcza. Szczegóły układu rozstrzyga plan widoków.
- **Kopia kontra wskazanie.** Okładka trzyma własną etykietę z chwili kopiowania. Kolekcja pokazuje etykietę aktualnego zdjęcia. Pomylenie tych reguł albo ukryje zmianę, albo nadpisze okładkę wbrew decyzji.
- **Polecenie „Opisu AI” ginie po szkicu.** Dziś zapis wariantu nie dostaje treści polecenia. Bez przekazania go przy zapisie dopisek diety oprze się tylko na nazwie.
- **Kompresja WebP.** Utrata metadanych pliku jest przyjęta. Odbiorca polega na etykiecie w interfejsie.
- **Art. 50 ust. 2 i przegląd prawnika** są poza epikiem, a przed komercyjnym startem nadal wiszą nad regulaminem i sposobem znakowania plików.

## Wstępny podział na historyjki

Tytuły robocze, bez numerów PS. Podział jest propozycją do bramki epiku.

1. **Zapis pochodzenia zdjęcia i migracja istniejących obrazów.** Pola pochodzenia zdjęcia przy wariancie i etykiety okładki. Migracja: zdjęcia przepisów i wariantów, także w koszu, dostają niezablokowaną modyfikację AI; okładka z `cover_recipe_id` dziedziczy modyfikację; okładka z plikiem i pustym `cover_recipe_id` dostaje wizualizację. Dotychczasowy tekst bez etykiety wariantu AI. Bez ekranów.
2. **Wybór pochodzenia przy wgraniu i blokada generatora przepisu.** Wgranie bez wyboru nie zapisuje zdjęcia. Oba tryby generatora pomijają pytanie, ustawiają wizualizację i blokadę. Autor nie przeklasyfikuje tego pliku. Przy edycji niezablokowanej etykiety startowej może wskazać fotografię, zmianę przez AI albo obraz wygenerowany. Administrator poprawia klasyfikację zdjęcia przepisu. Kopia zdjęcia na nowy wariant kopiuje etykietę z tej chwili, a z pliku generatora także blokadę.
3. **Widoczna etykieta zdjęcia.** Tekst i oficjalna ikona UE przy każdym pokazanym zdjęciu: karty i listy, szczegóły, eksploracja, strona główna, pulpit, książki publiczne, kolekcje (wskazanie aktualnej etykiety), drzewo kolekcji, plan, formularz, panel tam, gdzie obraz jest rysowany, przepis prywatny u właściciela, gość na treści publicznej. Brak zdjęcia i „moja fotografia” bez etykiety. Gdy widok kosza pokaże zdjęcie, pokazuje też etykietę.
4. **Etykieta okładki książki.** Nowe ustawienie ze zdjęcia kopiuje etykietę z tej chwili. Generator okładki ustawia wizualizację, której nie zdejmuje się osobnym przełącznikiem. Zamiana źródła nadaje etykietę nowego źródła. Późniejsza zmiana zdjęcia przepisu nie przepisuje okładki. Administrator poprawia okładkę, ustawiając ją ponownie albo generując nową. Etykieta na liście książek, szczegółach, stronie głównej i w panelu książek.
5. **Etykieta wariantu z Opisu AI i dopisek diety.** Pierwszy zapis wariantu z tej ścieżki, także po poprawkach w formularzu, dostaje trwałą etykietę i krótką informację. Nazwa wariantu i polecenie są sprawdzane względem listy: celiakia, alergia, laktoza, cukrzyca i oczywiste odmiany. Trafienie zostawia mocniejszy dopisek. Wegetariański, wegański, termorobot, air fryer i grill nie włączają dopisku. Inne tryby asysty i ręczny wariant nie dostają etykiety tekstu. Etykieta jest przy pierwszym kontakcie z wariantem; informacja o błędach i dopisek diety są przy treści wariantu.
6. **Uzupełnienie regulaminu serwisu.** Dopisek w istniejącym regulaminie o wizualizacjach, błędach wariantów AI, sprawdzaniu składu przy alergii i diecie, instrukcji producenta urządzeń oraz o tym, że treści nie zastępują porady lekarza ani dietetyka. Bez nowej strony i bez regulaminu subskrypcji.
7. **Zapis pomocy redakcyjnej bez etykiety** (rekomendowana, można odłożyć). Import tekstu, zdjęć, linku, wyszukiwania w internecie i normalizacja składników zapisują fakt pomocy. Etykiety przepisu nie pokazują.

## Decyzje i założenia

### Decyzje użytkownika

1. W tym epiku są widoczne etykiety, zapis pochodzenia i uzupełnienie regulaminu. Odznaki wiarygodności zostają na później. Poziomu weryfikacji nie ustawiamy i nie pokazujemy.
2. Przy każdym wgraniu zdjęcia autor wybiera: moja fotografia, zdjęcie istotnie zmienione przez AI albo obraz wygenerowany przez AI. Bez wyboru zdjęcie się nie zapisuje. Obraz z generatora portalu pomija to pytanie i dostaje etykietę, której autor nie może sam zdjąć. Pomyłkę poprawia administrator.
3. Każdy nowy wariant z „Opisu AI” publikuje się od razu z etykietą „Wariant przygotowany przez AI” i krótką informacją, że skład, proporcje i parametry mogą być nietrafione. Mocniejszy dopisek (sprawdź skład produktu; to nie jest gwarancja przy celiakii, alergii, laktozie ani diecie cukrzycowej) pojawia się, gdy nazwa lub polecenie zawiera rozpoznane słowa takiej diety. Startowa lista: celiakia, alergia, laktoza, cukrzyca i oczywiste odmiany. Dopisanie słowa nie zmienia zakresu epiku.
4. Wszystkie dotychczasowe zdjęcia przepisów i wariantów (publiczne, prywatne, także w koszu) dostają na start etykietę „Zdjęcie zmodyfikowane z wykorzystaniem AI”, nie etykietę pełnej wizualizacji. Ta etykieta nie jest zablokowana: przy edycji autor może wskazać fotografię, zmianę przez AI albo obraz wygenerowany.
5. Istniejące przepisy i warianty są treścią człowieka: bez etykiety „Wariant przygotowany przez AI” i bez etykiety przepisu utworzonego przez AI, także gdy część powstała wcześniej przez „Opis AI”.
6. Stare okładki: okładka skopiowana ze zdjęcia dziedziczy etykietę modyfikacji. Rozpoznana okładka z generatora (plik jest, puste `cover_recipe_id`) dostaje od razu „Wizualizacja potrawy wygenerowana przez AI”.

### Decyzja produktowa oparta na analizie prawnej

Polityka z sekcji „Polityka oznaczania”: nie oznaczać korekty językowej, przeredagowania bez zmiany merytorycznej ani standardowej obróbki fotografii. Oznaczać istotną generatywną modyfikację fotografii, obraz wygenerowany w całości, wariant utworzony przez AI i — gdy taka funkcja kiedyś powstanie — przepis utworzony od podstaw przez AI. Warianty urządzenia i diety roślinnej: etykieta AI bez dopisku zdrowotnego. Dieta wysokiego ryzyka: etykieta plus mocniejszy dopisek.

### Założenia

- Etykieta zdjęcia jest wszędzie, gdzie widać to zdjęcie: listy, szczegóły, eksploracja, strona główna, książki publiczne, panel administratora, przepis prywatny u właściciela, a także pulpit, ostatnio odwiedzane, drzewo kolekcji, szuflada planu i formularz wariantów, bo tam kod dziś rysuje zdjęcie. Tabela przepisów administratora zdjęcia nie rysuje, więc nie dostaje osobnej etykiety „dla panelu”. Sam regulamin nie zastępuje etykiety. Tekst z czytelną ikoną oficjalną UE. Sama ikona, dymek, stopka albo metadane pliku nie wystarczają.
- Teksty etykiet zdjęć: „Wizualizacja potrawy wygenerowana przez AI” oraz „Zdjęcie zmodyfikowane z wykorzystaniem AI”.
- Oba tryby generatora zdjęcia przepisu są pełną wizualizacją. Portal nie ma osobnej funkcji drobnej obróbki ani istotnej poprawki istniejącej fotografii w generatorze. „Moja fotografia” obejmuje standardową obróbkę i nie pokazuje etykiety.
- Etykietę generatora (zdjęcie przepisu albo okładka) autor sam nie zdejmuje, dopóki bieżącym plikiem jest wynik generatora. Zamiana tego pliku na inne wgrane zdjęcie jest nowym źródłem i wymaga nowego wyboru. Administrator może poprawić klasyfikację zdjęcia przepisu bez wymiany pliku, na ekranie edycji, bez nowej roli.
- Okładka skopiowana ze zdjęcia dostaje własną kopię etykiety w chwili kopiowania, razem z blokadą, jeśli źródłem jest plik generatora. Późniejsza zmiana etykiety albo pliku zdjęcia przepisu nie przepisuje już ustawionej okładki. Nowe ustawienie okładki ze zdjęcia kopiuje etykietę, którą zdjęcie ma w tym momencie. Nie ma osobnego ekranu poprawy samej etykiety okładki.
- Kopia zdjęcia na nowy wariant (ręczny albo z „Opisu AI”) kopiuje etykietę z chwili kopiowania. Kopia pliku generatora zachowuje też blokadę. Kolekcja bez własnego pliku pokazuje aktualną etykietę zdjęcia przepisu (wskazanie, nie kopia).
- Nowy wariant z „Opisu AI”: etykieta powstaje przy pierwszym zapisie, także gdy autor poprawił tekst w formularzu. Widoczność zostaje taka, jaką ustawił (prywatna albo publiczna). Późniejsza ręczna edycja nie kasuje pochodzenia. Mocniejszy dopisek liczy się raz, z nazwy wariantu i polecenia, i też zostaje. Polecenie trzeba przekazać przy zapisie. Składniki i treść kroków same dopisku nie włączają. Ręczny przepis i pozostałe tryby asysty nie dostają etykiety tekstu ani dopisku, nawet gdy w nazwie jest słowo diety.
- Na karcie i w innych miejscach pierwszego kontaktu widać „Wariant przygotowany przez AI”. Krótka informacja o błędach i mocniejszy dopisek są przy treści wariantu.
- Import tekstu, zdjęć, linku, wyszukiwania w internecie oraz normalizacja składników to pomoc redakcyjna: fakt można zapisać, etykiety przepisu nie pokazujemy. Ręczny przepis bez asystenta jest przepisem człowieka.
- W portalu nie ma funkcji „napisz przepis od zera”. Gdyby powstała, taki przepis dostaje etykietę przepisu utworzonego przez AI. Ta funkcja jest poza epikiem.
- Klasyfikacja zdjęcia jest przy wariancie. Pochodzenie tekstu i poziom weryfikacji to osobne informacje. Poziomu weryfikacji w tym epiku nie ustawiamy. Przepis człowieka może mieć etykietę zdjęcia i nie mieć etykiety tekstu.
- Etykiety nie zużywają kredytów. Generowanie zdjęcia zostaje przy Premium i puli zdjęć, szkic i wariant przy puli szkiców. Administrator dalej nie ma limitu puli.
- Uzupełniamy istniejący regulamin serwisu o uzgodnione tematy. Bez osobnej strony „Jak tworzymy treści” i bez zmian regulaminu subskrypcji. Tekst regulaminu w epiku jest projektem funkcji; przegląd prawnika może zmienić zdania i zostaje poza epikiem.
- Gość widzi etykiety treści publicznych. Autor ustawia pochodzenie własnego zdjęcia. Administrator może poprawić klasyfikację. Nowych ról nie ma.
- Artykułów o zdrowiu nie ma. Kontrola redakcyjna takich tekstów jest poza epikiem.
- Technicznych znaków wodnych i metadanych C2PA nie wdrażamy. Kompresja do WebP usuwa dane zaszyte w obrazie. Pochodzenie zapisujemy w danych serwisu.
- Obowiązek technicznego znakowania plików jako dostawcy systemu AI (art. 50 ust. 2) jest decyzją prawną przed komercyjnym startem, poza epikiem.
- Oczywiste odmiany słów diety to formy w rodzaju „bezglutenowy”, „bez glutenu”, „alergik”, „bez laktozy”, „cukrzycowy”, „diabetyk”. Słowo „cukier” albo sama „mąka” dopisku nie włącza. Rozszerzenie listy nie zmienia zakresu epiku.
- Brak zdjęcia oznacza brak etykiety zdjęcia. Po przywróceniu przepisu z kosza zostaje etykieta zapisana przy tym zdjęciu.
