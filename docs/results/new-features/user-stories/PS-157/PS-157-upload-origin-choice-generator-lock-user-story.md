# PS-157: Wybór pochodzenia przy wgraniu i blokada generatora

Źródło: [PS-157 — „Wybór pochodzenia przy wgraniu i blokada generatora”](https://gswitalski.atlassian.net/browse/PS-157).

Slug: `upload-origin-choice-generator-lock`.

## Cel

Jako autor chcę przy wgraniu wskazać pochodzenie zdjęcia, a wynik generatora portalu przyjąć z gotową, zablokowaną etykietą, aby obraz nie zapisywał się bez pochodzenia i abym sam nie zdejmował oznaczenia generatora.

## Zakres

W zakresie:

- Przy każdym nowym pliku zdjęcia przepisu lub wariantu, także przy podmianie, autor wybiera: moja fotografia, zdjęcie istotnie zmienione przez AI albo obraz wygenerowany przez AI. Bez wyboru nowy plik się nie zapisuje.
- Fotografia, istotna modyfikacja i wizualizacja zapisują odpowiadające pochodzenie. Wybór autora nie włącza blokady. Fotografia jest wartością bez etykiety zdjęcia.
- Oba tryby generatora zdjęcia przepisu, także wynik trzymany w formularzu przed pierwszym zapisem, pomijają pytanie, ustawiają wizualizację i blokadę.
- Autor nie zmienia pochodzenia bieżącego zablokowanego pliku. Przy edycji niezablokowanego zdjęcia może zmienić wybór bez wymiany pliku. Ta zmiana zapisuje się razem z przepisem.
- Wymiana pliku jest nowym źródłem i zapisuje się od razu, po wyborze pochodzenia.
- Administrator na ekranie edycji publicznego przepisu poprawia tylko klasyfikację, bez treści i bez pliku. Po jego zapisie zablokowany plik zostaje zablokowany na klasyfikacji, którą ustawił.
- Kopia pliku na nowy wariant kopiuje pochodzenie i blokadę z chwili udanej kopii.
- Usunięcie zdjęcia czyści pochodzenie i blokadę. Cofnięcie podmiany albo usunięcia przywraca poprzedni plik razem z pochodzeniem i blokadą. Etykieta nie zużywa kredytów.

Poza zakresem:

- Rysowanie etykiety na listach, w szczegółach i w kolekcji.
- Okładki książek, kopia etykiety okładki i generator okładki.
- Etykieta tekstu wariantu, dopisek diety, regulamin i osobne pochodzenie pomocy redakcyjnej.
- Wykrywanie ponownie wgranego pliku generatora jako fotografii.
- Nowe role, nowe pule kredytów oraz zmiana tego, kto może uruchomić generator.

## Zależności i stan obecny

Zależność wejściowa: PS-156. Zapis pochodzenia już jest i historyjka jest zakończona.

- Przepis ma jedno zdjęcie (`recipes.image_path`) oraz pochodzenie zdjęcia o trzech wartościach: fotografia, istotna modyfikacja, pełna wizualizacja. Brak zdjęcia zostaje brakiem pochodzenia. Osobna blokada jest domyślnie wyłączona. Pochodzenie tekstu jest osobnym polem.
- Migracja oznaczyła istniejące zdjęcia, także prywatne i w koszu, jako niezablokowaną istotną modyfikację. Nowe wiersze nie dostają pochodzenia po cichu.
- Wgranie i podmiana idą przez zapis zdjęcia przepisu i ustawiają tylko ścieżkę pliku. Nie pytają o pochodzenie i nie ustawiają blokady. W edycji plik zapisuje się od razu, zanim autor zapisze resztę przepisu. Przez kilka sekund widać cofnięcie, które dziś wgrywa poprzedni plik jak nowe zdjęcie.
- Nowy przepis trzyma plik w formularzu do pierwszego zapisu. Generator zdjęcia ma dwa tryby, z przepisu i z istniejącego zdjęcia. Wynik można przyjąć przed pierwszym zapisem. Po akceptacji plik idzie tą samą drogą co zwykłe wgranie. Uruchomienie generatora zużywa pulę zdjęć; nieudane generowanie ją oddaje. Administrator nie ma limitu puli.
- Zwykły użytkownik generatora nie uruchamia. Gość zdjęcia nie wgrywa. Zapis przepisu i zdjęcia przechodzi przez funkcję przepisów, nie przez bezpośredni zapis tabeli z konta.
- Administrator widzi listę publicznych przepisów, bez zdjęcia i bez zapisu cudzego przepisu. Formularz edycji przyjmuje zdjęcie i treść tylko od właściciela.
- Kopia pliku na nowy wariant, ręczna i z opisu przepisu przygotowanego przez AI, kopiuje plik, ale nie pochodzenie ani blokadę. Okładka książki ma własne pola i ta historyjka ich nie zapisuje.

## Kryteria akceptacji (Given–When–Then)

1. **Brak wyboru.** *Given* autor ma w formularzu nowy plik, przy nowym przepisie albo przy podmianie, *When* nie wskaże pochodzenia, *Then* zapis tego pliku zostaje odrzucony, a poprzednie zdjęcie, jego pochodzenie i blokada zostają. Zapis przepisu bez nowego pliku przechodzi.
2. **Wybór autora.** *Given* autor wgrywa albo podmienia plik i wybiera fotografię, istotną modyfikację albo wizualizację, *When* zapis pliku się udaje, *Then* pochodzenie jest równe temu wyborowi, a blokada jest wyłączona. Fotografia jest wartością, przy której etykiety zdjęcia nie ma. Ta historyjka etykiety nie rysuje.
3. **Generator.** *Given* konto Premium albo administrator akceptuje wynik generatora w trybie z przepisu albo z istniejącego zdjęcia, także gdy plik czeka w formularzu na pierwszy zapis, *When* plik zostaje zdjęciem przepisu, *Then* pytanie o pochodzenie się nie pojawia, pochodzenie to wizualizacja, a blokada jest włączona.
4. **Zablokowany plik autora.** *Given* bieżący plik ma włączoną blokadę, *When* autor zapisuje przepis bez wymiany pliku, *Then* pochodzenie i blokada zostają. Ekran nie daje mu nowego wyboru. Żądanie zmiany tego pochodzenia jest odrzucone i nie zapisuje też treści z tego samego żądania.
5. **Niezablokowana poprawka autora.** *Given* zdjęcie ma niezablokowaną modyfikację, fotografię albo wizualizację wskazaną ręcznie, *When* autor przy edycji wskaże inne pochodzenie i zapisze przepis, *Then* pochodzenie zmienia się zgodnie ze wskazaniem, blokada zostaje wyłączona, a plik się nie wymienia. Wyjście bez zapisu zostawia dotychczasowe pochodzenie. Wybór fotografii oznacza brak etykiety zdjęcia.
6. **Podmiana zablokowanego pliku.** *Given* bieżący plik jest zablokowaną wizualizacją, *When* autor podmieni go własnym plikiem i wybierze fotografię, *Then* nowy plik zapisuje się od razu jako fotografia, bez blokady. Poprzednia blokada na ten plik nie przechodzi.
7. **Poprawka administratora.** *Given* publiczny przepis ma zdjęcie, także zablokowane, *When* administrator na ekranie edycji ustawi fotografię, modyfikację albo wizualizację i zapisze, *Then* zapisuje się tylko ta klasyfikacja. Treść i plik zostają. Na pliku, który był zablokowany, blokada zostaje włączona przy nowej klasyfikacji, a autor nadal nie może jej zmienić. Na pliku bez blokady blokada zostaje wyłączona.
8. **Cudzy przepis niepubliczny.** *Given* przepis jest prywatny albo współdzielony i administrator nie jest jego autorem, *When* próbuje zapisać jego klasyfikację, *Then* zapis jest odrzucony, a pochodzenie i blokada zostają.
9. **Kopia wariantu.** *Given* nowy wariant dostaje kopię pliku zdjęcia, ręcznie albo przy zapisie z opisu przepisu przygotowanego przez AI, a źródłem jest zablokowana wizualizacja, *When* kopia pliku się udaje, *Then* nowy wariant ma wizualizację i blokadę z tej chwili. Późniejsza zmiana źródła tej kopii nie zmienia.
10. **Kredyty.** *Given* operacja tylko zapisuje albo odczytuje pochodzenie, cofa podmianę albo przyjmuje już wygenerowany plik, *When* się kończy, *Then* pula zdjęć i pula szkiców zostają bez zmian. Uruchomienie generatora zużywa pulę zdjęć tak jak dziś.
11. **Cofnięcie.** *Given* autor właśnie podmienił albo usunął zdjęcie i cofa tę czynność, *When* cofnięcie się udaje, *Then* wraca poprzedni plik razem z pochodzeniem i blokadą sprzed zmiany, bez ponownego pytania. Zablokowana wizualizacja wraca zablokowana. Gdy poprzednio nie było zdjęcia, plik, pochodzenie i blokada zostają wyczyszczone.

## Przypadki brzegowe

- Odrzucenie wyniku generatora i wgranie innego pliku wymaga nowego wyboru. Do zapisu pliku przepis nie dostaje cichego pochodzenia.
- Ponowne wgranie tego samego obrazu, także pliku generatora, i wybór fotografii przechodzi. System nie porównuje treści pliku.
- Porzucenie formularza nie cofa podmiany pliku zapisanej od razu. Cofa ją tylko akcja cofnięcia. Nieudane cofnięcie zostawia stan po podmianie albo usunięciu i mówi, że poprzedniego zdjęcia nie da się przywrócić.
- Niezapisany wybór pochodzenia poprzedniego pliku przepada, gdy autor wgra nowy plik. Cofnięcie przywraca pochodzenie sprzed podmiany, nie ten porzucony wybór.
- Kopia niezablokowanego zdjęcia zostaje niezablokowana i dostaje pochodzenie z chwili kopiowania. Nieudana kopia pliku zostawia nowy wariant bez zdjęcia, bez pochodzenia i bez blokady.
- Plik przyniesiony z wyszukiwania albo asysty, który ma zostać zdjęciem przepisu, wymaga tego samego wyboru. Osobnego pochodzenia pomocy redakcyjnej nie dostaje.
- Miękkie usunięcie przepisu i przywrócenie z kosza zostawiają pochodzenie zapisane przy zdjęciu. Czyści je tylko usunięcie samego zdjęcia.
- Wybór pochodzenia zdjęcia nie ustawia pochodzenia tekstu i nie przepisuje okładki książki.
- Gość zdjęcia nie wgrywa. Zwykłe konto nie uruchamia generatora. Administrator na własnym publicznym przepisie może poprawić zablokowaną klasyfikację. Na własnym prywatnym albo współdzielonym przepisie obowiązuje go reguła autora.
- Zapis odrzuconej zmiany pochodzenia nie zmniejsza pul kredytów.

## Decyzje i założenia

Runda pytań: jedna. Odpowiedzi „Inna” nie było. Użytkownik wybrał warianty zalecane.

Decyzje użytkownika:

- Administrator poprawia pochodzenie tylko publicznego przepisu i tylko klasyfikację, bez treści i bez pliku. Przepis prywatny i współdzielony zostaje przy autorze.
- Sama zmiana pochodzenia zapisuje się razem z przepisem. Wyjście bez zapisu zostawia dotychczasowe pochodzenie. Pula zdjęć i pula szkiców się nie zmniejszają.
- Cofnięcie podmiany albo usunięcia przywraca poprzedni plik razem z pochodzeniem i blokadą sprzed zmiany, bez ponownego pytania. Zablokowana wizualizacja wraca jako zablokowana.

Decyzje z opisu historyjki:

- Bez wyboru zdjęcie się nie zapisuje. Generator oznacza sam. Autor nie zdejmuje tej etykiety, dopóki ten plik jest bieżący.
- Startową modyfikację z migracji autor może później zmienić, bo migracja jej nie blokuje.
- Pomyłkę zdjęcia publicznego przepisu poprawia administrator na ekranie edycji. Po korekcie blokada zostaje przy pliku, który był zablokowany, i trzyma już jego klasyfikację.

Założenia:

1. „Moja fotografia” obejmuje też standardową obróbkę i zapisuje się jako fotografia. „Zdjęcie istotnie zmienione przez AI” zapisuje się jako istotna modyfikacja. „Obraz wygenerowany przez AI” oraz oba tryby generatora zapisują się jako pełna wizualizacja. Wizualizacja wskazana ręcznie zostaje do zmiany przez autora i nie włącza blokady.
2. Nowy plik w edycji zapisuje się od razu, jak dziś, ale dopiero po wyborze. Przepis bez nowego pliku nie pyta ponownie. Przed pierwszym zapisem plik czeka w formularzu: generator niesie wizualizację i blokadę, a własny plik bez wyboru nie dopisuje się do przepisu.
3. Na zablokowanym zdjęciu ekran autora nie pokazuje zmiany pochodzenia. Zapis treści bez nowego pochodzenia przechodzi. Żądanie, które niesie zmianę zablokowanego pochodzenia, jest odrzucone w całości i nie zapisuje treści z tego żądania.
4. Poprawka administratora na niezablokowanym publicznym zdjęciu zmienia pochodzenie i blokady nie włącza, więc autor może je później zmienić. Na zablokowanym pliku zostawia blokadę przy klasyfikacji administratora. Administrator nie wymienia pliku i nie zapisuje nazwy, składu ani kroków. Nie powstaje osobny ekran samej etykiety ani nowa rola. Miejsce wejścia na ten ekran ustala plan widoku.
5. Autor zablokowanego pliku może usunąć zdjęcie albo wymienić plik. Usunięcie czyści pochodzenie i blokadę. Wymiana wymaga nowego wyboru. Plik generatora wgrany ponownie jako fotografia zostaje fotografią bez blokady.
6. Kopia pliku na nowy wariant kopiuje pochodzenie i blokadę tylko wtedy, gdy kopia pliku się uda. Późniejsza zmiana źródła kopii nie przepisuje. Okładek ta historyjka nie zapisuje.
7. Miękkie usunięcie przepisu nie czyści pochodzenia. Przywrócenie z kosza zostawia pochodzenie zapisane przy zdjęciu.
8. Samo oznaczenie, przyjęcie już wygenerowanego pliku i cofnięcie podmiany nie zmniejszają puli zdjęć ani puli szkiców. Generowanie dalej zużywa pulę zdjęć w chwili uruchomienia, a administrator dalej nie ma limitu.
9. Odrzucenie zmiany pochodzenia dzieje się przy zapisie, nie tylko na ekranie. Układ pytania zostaje do planu ekranu, byle wybór następował przed zapisem nowego pliku. Ta historyjka nie rysuje etykiety. Fotografia bez etykiety oznacza wartość, z której skorzysta późniejsza historyjka etykiety.
10. Plik z wyszukiwania albo asysty, który staje się zdjęciem przepisu, wymaga wyboru autora. Ta historyjka nie zapisuje osobnego pochodzenia pomocy redakcyjnej i nie ustawia pochodzenia tekstu.

## Otwarte kwestie

Brak.

## Definition of Done

- Kryteria 1–11 spełnione: brak wyboru, trzy wybory autora, oba tryby generatora przed zapisem i po nim, odmowa autora na zablokowanym pliku, poprawka niezablokowanego zdjęcia razem z przepisem, podmiana zablokowanego pliku, poprawka administratora na publicznym przepisie, odmowa na prywatnym i współdzielonym, kopia zablokowanej wizualizacji, pule kredytów oraz cofnięcie podmiany i usunięcia.
- Testy jednostkowe: Vitest dla wyboru, zapisu razem z przepisem i cofnięcia na formularzu; `deno test` dla odrzucenia zapisu bez wyboru, blokady autora, zapisu samej klasyfikacji przez administratora i kopii pochodzenia na nowy wariant.
- `npm run lint` i `npm run build` przechodzą. Zmienione funkcje Deno przechodzą lint, sprawdzenie typów i `deno test`. Bez testów Playwright.
- Zmieniony ekran edycji przepisu sprawdzony w przeglądarce: autor na niezablokowanym i zablokowanym zdjęciu, konto Premium przy generatorze, administrator na publicznym przepisie oraz brak zapisu klasyfikacji cudzego przepisu prywatnego.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
