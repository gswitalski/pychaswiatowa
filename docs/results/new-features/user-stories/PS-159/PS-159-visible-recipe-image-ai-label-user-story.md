# PS-159: Widoczna etykieta zdjęcia przepisu i wariantu

Źródło: [PS-159 — „Widoczna etykieta zdjęcia przepisu i wariantu”](https://gswitalski.atlassian.net/browse/PS-159).

Slug: `visible-recipe-image-ai-label`.

## Cel

Jako czytelnik chcę przy pierwszym spojrzeniu na zdjęcie przepisu zobaczyć pełne zdanie i oficjalną ikonę UE, aby odróżnić fotografię od modyfikacji albo wizualizacji.

## Zakres

W zakresie:

- Jeden komponent pokazuje widoczne pełne zdanie i oficjalną ikonę UE. Modyfikacja: „Zdjęcie zmodyfikowane z wykorzystaniem AI”. Wizualizacja: „Wizualizacja potrawy wygenerowana przez AI”. Ta sama ikona przy obu tekstach. Ikona jest dekoracyjna, bo zdanie jest widoczne i jest nazwą dla czytnika ekranu. Napis nie wchodzi w plik zdjęcia.
- Etykieta tylko przy rzeczywiście pokazanym zdjęciu wariantu, którego pochodzenie to modyfikacja albo wizualizacja. Fotografia, brak pliku i puste pochodzenie są bez etykiety. Flaga blokady nie zmienia tekstu.
- Na karcie-łączu nazwa dostępna łącza zawiera to zdanie. Gdy etykiety nie ma, nazwa łącza zostaje przy nazwie przepisu.
- Etykieta należy do wariantu, którego zdjęcie jest na ekranie. Zmiana wariantu zmienia etykietę razem ze zdjęciem.
- Kolekcja nie ma własnego zapisu. Okładka kolekcji i miniatury w drzewie czytają aktualne pochodzenie wskazanego zdjęcia.
- Komponent na: kartach i listach, szczegółach, eksploracji, sekcjach przepisów na stronie głównej, pulpicie, ostatnio odwiedzanych, spisie książki publicznej, podglądzie i miniaturach w formularzu wariantów, drzewie kolekcji (miniatury przepisów i okładka kolekcji), szufladzie planu oraz miniaturach przepisów w spisie książki administratora, także gdy przepis jest niepubliczny albo usunięty.
- Gdy obraz się nie wczyta i widok pokazuje znak braku zdjęcia, etykieta znika razem z obrazem.
- Na wąskiej miniaturze drzewa i szuflady planu widać pełne zdanie, nie samą ikonę.
- Na formularzu zostają dotychczasowe przyciski wyboru z PS-157. Obok podglądu dochodzi oficjalna etykieta, gdy zapisane albo wybrane pochodzenie to modyfikacja albo wizualizacja.
- Gość dostaje pochodzenie zdjęcia publicznych przepisów przez istniejące funkcje publiczne. Odpowiedzi, które rysują zdjęcie przepisu, niosą pochodzenie tego zdjęcia.
- Etykieta nie zużywa kredytów. Osobnego przełącznika nie ma: PS-158 jest już opublikowany, więc etykieta wchodzi do interfejsu.

Poza zakresem:

- Pliki okładek książek i promocje okładek. Komponent nie rysuje okładki; PS-160 podepnie go osobno.
- Etykieta tekstu wariantu, dopisek o błędach i dopisek diety.
- Tabela przepisów administratora oraz okno klasyfikacji bez obrazu.
- Okno generatora przed przyjęciem pliku i miniatury importu na stronie asysty, zanim powstanie zdjęcie wariantu z pochodzeniem.
- Osobny ekran kosza, nowe role, zmiana pul kredytów oraz znakowanie pikseli pliku.

## Zależności i stan obecny

Zależności wejściowe: PS-156, PS-157 i PS-158 są gotowe. PS-158 jest opublikowany, więc ta historyjka rysuje etykietę od razu. PS-160 użyje tego samego komponentu przy okładce książki.

- Pochodzenie zdjęcia jest przy wariancie: fotografia, istotna modyfikacja, pełna wizualizacja albo brak. Osobna flaga blokady nie zmienia tekstu etykiety. Migracja oznaczyła istniejące zdjęcia, także prywatne i w koszu, jako niezablokowaną modyfikację.
- Formularz ma przyciski wyboru z PS-157 i blokadę wyniku generatora. Okno przed przyjęciem pliku ma tytuł „Generuj zdjęcie AI”. Oficjalnej etykiety przy podglądzie nie ma.
- Karta przepisu pokazuje obraz albo znak braku zdjęcia, gdy plik się nie wczyta. Nazwa dostępna łącza to nazwa przepisu, a przy wariantach także ich skrót. Samo wstawienie zdania do środka łącza nie wystarczy, dopóki ta nazwa go nie zawiera.
- Szczegóły przepisu w funkcji przepisów zwracają pochodzenie i blokadę. Eksploracja, publiczne szczegóły, przepisy w spisie książki publicznej, okładka i drzewo kolekcji, ostatnio odwiedzane, szuflada planu, miniatury wariantów oraz miniatury w spisie książki administratora rysują ścieżkę obrazu bez pochodzenia. Kontrakt listy ma pole pochodzenia, ale karty go nie czytają.
- Kolekcja nie ma własnego pliku ani własnego pochodzenia: okładka wskazuje przepis. Książka ma osobny plik okładki i ta historyjka go nie oznacza.
- Gość czyta treść publiczną przez funkcje publiczne. Bezpośredni odczyt tabeli zostaje przy zalogowanym: własny nieusunięty przepis albo przepis publiczny. Osobnego ekranu kosza nie ma. Tabela przepisów administratora zdjęcia nie rysuje. Spis książki administratora rysuje miniatury także przepisów niepublicznych i usuniętych.
- Adres pliku w storage zostaje samym obrazem. Generowanie zdjęcia dalej zużywa pulę zdjęć; odczyt i rysowanie etykiety kredytów nie ruszają.

## Kryteria akceptacji (Given–When–Then)

1. **Modyfikacja.** *Given* na ekranie widać zdjęcie wariantu o pochodzeniu modyfikacji, *When* czytelnik patrzy na kartę lub listę, szczegóły, eksplorację, sekcję przepisów na stronie głównej, pulpit, ostatnio odwiedzane, spis książki publicznej, podgląd lub miniaturę w formularzu, drzewo kolekcji, szufladę planu albo miniaturę w spisie książki administratora, *Then* przy obrazie widać „Zdjęcie zmodyfikowane z wykorzystaniem AI” i oficjalną ikonę UE. Ikona jest dekoracyjna. Zdanie jest nazwą dla czytnika ekranu. Na karcie-łączu nazwa dostępna łącza zawiera to zdanie.
2. **Wizualizacja.** *Given* to samo miejsce pokazuje zdjęcie o pochodzeniu wizualizacji, *When* czytelnik na nie patrzy, *Then* widać „Wizualizacja potrawy wygenerowana przez AI” i tę samą ikonę. Flaga blokady, włączona albo wyłączona, tekstu nie zmienia.
3. **Bez etykiety.** *Given* pochodzenie to fotografia, pliku nie ma albo pochodzenie jest puste, *When* widok rysuje kartę, szczegóły albo miniaturę, *Then* etykiety zdjęcia nie ma, a nazwa łącza karty zostaje przy nazwie przepisu. Puste pochodzenie nie jest fotografią ani modyfikacją.
4. **Obraz się nie wczytał.** *Given* pochodzenie wymaga etykiety, a plik się nie wczytuje i widok pokazuje znak braku zdjęcia, *When* znak jest na ekranie, *Then* etykieta znika razem z obrazem i nie zostaje przy znaku braku zdjęcia.
5. **Zmiana wariantu.** *Given* na ekranie jest zdjęcie jednego wariantu, *When* czytelnik przełącza wariant i pojawia się zdjęcie drugiego, *Then* etykieta należy do wariantu, którego zdjęcie właśnie widać. Wariant bez zdjęcia, z fotografią albo z pustym pochodzeniem nie pokazuje etykiety poprzedniego.
6. **Kolekcja.** *Given* okładka kolekcji albo miniatura w drzewie pokazuje zdjęcie wskazanego przepisu, *When* pochodzenie tego zdjęcia zmieni się z modyfikacji na fotografię, *Then* etykieta znika bez zapisu na kolekcji. Powrót wskazanego zdjęcia do modyfikacji albo wizualizacji przywraca właściwe zdanie przy następnym odczycie.
7. **Gość i właściciel.** *Given* publiczny przepis ma zdjęcie z etykietą, *When* gość otwiera treść publiczną, *Then* widzi etykietę, a pochodzenie pochodzi z istniejącej funkcji publicznej. Prywatnego przepisu innej osoby nie otwiera i jego pochodzenia nie dostaje. *Given* właściciel otwiera własny nieusunięty przepis prywatny ze zdjęciem objętym etykietą, *When* zdjęcie jest na ekranie, *Then* widzi tę etykietę. Bezpośredni odczyt tabeli zostaje jak dziś: zalogowany, własny nieusunięty przepis albo przepis publiczny.
8. **Wąska miniatura.** *Given* drzewo kolekcji albo szuflada planu pokazuje wąską miniaturę zdjęcia z etykietą, *When* czytelnik na nią patrzy, *Then* widać pełne zdanie, nie samą ikonę. Łamanie, rozmiar pisma i plik ikony ustala plan widoków.
9. **Formularz.** *Given* autor jest w formularzu wariantów, *When* zapisane albo wybrane pochodzenie podglądu to modyfikacja albo wizualizacja, *Then* obok podglądu widać oficjalną etykietę, a dotychczasowe przyciski wyboru zostają. Wybór fotografii, brak pliku albo puste pochodzenie etykiety przy podglądzie nie pokazują. Okno generatora przed przyjęciem pliku zostaje przy tytule „Generuj zdjęcie AI” i oficjalnej etykiety jeszcze nie ma.
10. **Asysta i spis administratora.** *Given* strona asysty pokazuje miniatury importu, zanim powstanie zdjęcie wariantu z pochodzeniem, *When* użytkownik na nie patrzy, *Then* etykiety nie ma. *Given* spis książki administratora rysuje miniaturę przepisu niepublicznego albo usuniętego i to zdjęcie ma pochodzenie modyfikacji albo wizualizacji, *When* administrator widzi miniaturę, *Then* widzi właściwe zdanie i ikonę.
11. **Poza tą etykietą.** *Given* na ekranie jest plik okładki książki, promocja okładki, tabela przepisów administratora albo okno klasyfikacji bez obrazu, *When* użytkownik na to patrzy, *Then* ta historyjka etykiety tam nie rysuje. Komponent nie rysuje okładki.
12. **Plik, kosz i kredyty.** *Given* czytelnik ogląda etykietę albo odpowiedź niesie pochodzenie zdjęcia, *When* operacja się kończy, *Then* pula zdjęć i pula szkiców zostają bez zmian, a adres pliku w storage zostaje samym obrazem, bez etykiety w pikselach. Przywrócony przepis pokazuje etykietę zachowaną przy zdjęciu. Osobnego ekranu kosza nie ma.

## Przypadki brzegowe

- Jedna odpowiedź, która rysuje zdjęcie przepisu albo wariantu i nie niesie pochodzenia tego zdjęcia, zostawia obraz bez oznaczenia i nie spełnia kryterium 1.
- Zdjęcie w spisie książki publicznej jest zdjęciem przepisu. Plik okładki tej książki i promocja okładki na stronie głównej zostają przy PS-160.
- Okładka kolekcji bez wskazanego zdjęcia oraz miniatura bez pliku są bez etykiety.
- Osoba, która przepisu nie widzi, nie dostaje jego pochodzenia. Tam, gdzie obraz wariantu jest rzeczywiście pokazany uprawnionemu czytelnikowi, etykieta idzie za tym obrazem.
- Nieudane wczytanie obrazu chowa etykietę także na karcie: nazwa łącza nie zawiera wtedy zdania o AI.
- Przyjęcie pliku z generatora ustawia wizualizację. Etykieta pojawia się przy podglądzie formularza po tym przyjęciu, nie w oknie z tytułem „Generuj zdjęcie AI”.
- Miniatura importu na stronie asysty zostaje bez etykiety, dopóki nie stanie się zdjęciem wariantu z pochodzeniem. Dalszy wybór pochodzenia przy zapisie tego pliku zostaje przy PS-157.
- Miękkie usunięcie nie czyści pochodzenia. Brak osobnego kosza nie zwalnia miniatury w spisie książki administratora z etykiety, gdy ta miniatura rysuje zdjęcie.
- Poprawka klasyfikacji przez administratora zmienia tekst etykiety dopiero wtedy, gdy zapisze się nowe pochodzenie i ekran pokaże to zdjęcie. Samo okno bez obrazu etykiety nie rysuje.
- Kompresja do WebP nie zdejmuje etykiety w interfejsie i nie dopisuje jej do pikseli.

## Decyzje i założenia

Runda pytań: `BRAK_PYTAŃ`. Pytań do użytkownika nie było. Poniższe punkty są założeniami przyjętymi w tej rundzie.

Decyzje z opisu historyjki:

- Oznaczenie przy pierwszym kontakcie to tekst i oficjalna ikona UE. Sama ikona, dymek, stopka, sam regulamin albo metadane pliku nie wystarczają.
- Fotografia i brak zdjęcia nie pokazują etykiety zdjęcia.
- Kolekcja pokazuje aktualną etykietę wskazanego zdjęcia. Okładka książki ma własną kopię i jest w PS-160.

Założenia:

1. Jeden komponent pokazuje widoczne pełne zdanie i oficjalną ikonę UE. Modyfikacja: „Zdjęcie zmodyfikowane z wykorzystaniem AI”. Wizualizacja: „Wizualizacja potrawy wygenerowana przez AI”. Ta sama ikona przy obu tekstach. Ikona jest dekoracyjna, bo zdanie jest widoczne i jest nazwą dla czytnika ekranu. Napis nie wchodzi w plik zdjęcia.
2. Etykieta jest tylko przy rzeczywiście pokazanym zdjęciu wariantu o pochodzeniu modyfikacji albo wizualizacji. Fotografia, brak pliku i puste pochodzenie są bez etykiety. Flaga blokady nie zmienia tekstu. Na karcie-łączu nazwa dostępna łącza zawiera to zdanie.
3. Etykieta należy do wariantu, którego zdjęcie jest na ekranie. Zmiana wariantu zmienia etykietę razem ze zdjęciem. Kolekcja nie ma własnego zapisu: okładka kolekcji i miniatury w drzewie czytają aktualne pochodzenie wskazanego zdjęcia.
4. Komponent wchodzi na karty i listy, szczegóły, eksplorację, sekcje przepisów na stronie głównej, pulpit, ostatnio odwiedzane, spis książki publicznej, podgląd i miniatury w formularzu wariantów, drzewo kolekcji (miniatury przepisów i okładka kolekcji), szufladę planu oraz miniatury przepisów w spisie książki administratora, także niepubliczne albo usunięte. Gdy obraz się nie wczyta i widok pokazuje znak braku zdjęcia, etykieta znika razem z obrazem.
5. Na wąskiej miniaturze drzewa i szuflady planu widać pełne zdanie, nie samą ikonę. Plan widoków dobiera łamanie, rozmiar pisma i plik ikony.
6. Na formularzu zostają dotychczasowe przyciski wyboru z PS-157. Obok podglądu dochodzi oficjalna etykieta, gdy zapisane albo wybrane pochodzenie to modyfikacja albo wizualizacja. Okno generatora przed przyjęciem pliku zostaje przy tytule „Generuj zdjęcie AI”. Miniatury importu na stronie asysty, zanim powstanie zdjęcie wariantu z pochodzeniem, są bez etykiety.
7. Poza historyjką zostają pliki okładek książek, promocje okładek, etykieta tekstu wariantu, dopisek o błędach, dopisek diety, tabela przepisów administratora i okno klasyfikacji bez obrazu. Komponent nie rysuje okładki; PS-160 podepnie go osobno.
8. Gość dostaje pochodzenie zdjęcia publicznych przepisów przez istniejące funkcje publiczne. Bezpośredni odczyt tabeli zostaje przy zalogowanym: własny nieusunięty przepis albo przepis publiczny. Odpowiedzi, które rysują zdjęcie przepisu, niosą pochodzenie tego zdjęcia. Osobnego ekranu kosza nie ma; przywrócony przepis pokazuje etykietę zachowaną przy zdjęciu.
9. PS-158 jest już opublikowany, więc ta historyjka rysuje etykietę w interfejsie. Osobnego przełącznika nie ma. Etykieta nie zużywa kredytów. Adres pliku w storage zostaje samym obrazem, bez etykiety w pikselach.

## Otwarte kwestie

Brak decyzji produktowych. Łamanie zdania na miniaturze i wybór pliku ikony zostają planowi widoków.

## Definition of Done

- Kryteria 1–12 spełnione: oba zdania i ta sama ikona, brak etykiety przy fotografii, pustym pochodzeniu i braku pliku, zniknięcie etykiety przy znaku braku zdjęcia, zmiana wraz z wariantem, wskazanie kolekcji bez własnego zapisu, gość na treści publicznej i właściciel na prywatnym przepisie, pełne zdanie na wąskiej miniaturze, podgląd formularza obok przycisków z PS-157, miniatury spisu książki administratora oraz brak etykiety na okładce książki, w tabeli przepisów i w oknie bez obrazu.
- Testy jednostkowe: Vitest dla zdań, dekoracyjnej ikony, nazwy łącza karty, ukrycia przy fotografii, pustym pochodzeniu i znaku braku zdjęcia oraz podglądu formularza; `deno test` dla pochodzenia w odpowiedziach, które rysują zdjęcie, w tym funkcji publicznej, oraz dla braku pochodzenia cudzego przepisu prywatnego u gościa.
- `npm run lint` i `npm run build` przechodzą. Zmienione funkcje Deno przechodzą lint, sprawdzenie typów i `deno test`. Bez testów Playwright.
- Zmienione ekrany sprawdzone w przeglądarce: karta i szczegóły publicznego przepisu jako gość, własny przepis prywatny, wąska miniatura drzewa albo szuflady planu, podgląd formularza oraz miniatura w spisie książki administratora. Szerokość 1280 i 375, bo zdanie na miniaturze jest częścią układu.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
