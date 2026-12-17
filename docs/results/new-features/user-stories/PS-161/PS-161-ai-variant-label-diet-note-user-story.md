# PS-161: Etykieta wariantu z Opisu AI i dopisek diety

Źródło: [PS-161 — „Etykieta wariantu z Opisu AI i dopisek diety”](https://gswitalski.atlassian.net/browse/PS-161).

Slug: `ai-variant-label-diet-note`.

## Cel

Jako czytelnik chcę przy wariancie z „Opisu AI” od razu widzieć, że powstał automatycznie, a przy rozpoznanej diecie wysokiego ryzyka dostać mocniejszy dopisek, aby nie przyjąć składu i parametrów za pewne.

## Zakres

W zakresie:

- Pierwszy udany zapis wariantu ze źródłem „Opis AI” (`variant_instruction`), także po poprawkach autora w formularzu przeglądu, ustawia pochodzenie tekstu wariantu na AI oraz osobną, trwałą flagę dopisku, gdy serwer rozpozna słowo z listy.
- Przy każdej widocznej nazwie tego wariantu widać „Wariant przygotowany przez AI”. Przy treści wariantu widać „Skład, proporcje i parametry mogą być nietrafione.” Gdy flaga dopisku jest włączona, obok jest też „Sprawdź skład produktu. To nie jest gwarancja przy celiakii, alergii, laktozie ani diecie cukrzycowej.”
- W formularzu przeglądu, zanim autor zapisze, widać zapowiedź tych samych zdań. Zapowiedź przelicza się przy zmianie nazwy. Wiążące wyliczenie robi serwer w chwili zapisu.
- Odpowiedzi, które pokazują nazwę tego wariantu albo jego treść, niosą pochodzenie tekstu i flagę dopisku. Gość dostaje je przez istniejące funkcje publiczne.

Poza zakresem:

- Oznaczanie wstecz wariantów zapisanych przed tą ścieżką oraz uzupełnianie pustego pochodzenia tekstu przy zapisach ręcznych i ręcznej kopii.
- Etykieta tekstu i dopisek dla wariantu ręcznego, dla zapisu tą samą operacją po asyście tekstem, obrazem albo linkiem oraz dla nowego przepisu z wyszukiwania w internecie.
- Włączanie dopisku z tytułu dania, opisu, tagów, wskazówek, składników, kroków, enum diety oraz flag termorobota, grilla i air fryera.
- Zdejmowanie etykiety tekstu albo dopisku przez autora lub administratora. Osobna blokada wydania. Nowa pula kredytów.
- Etykieta zdjęcia, ikona UE przy etykiecie tekstu, funkcja „napisz przepis od zera” oraz dopisywanie nowych słów do listy diety.
- Zapis pomocy redakcyjnej (PS-162).

## Zależności i stan obecny

Zależności wejściowe: PS-156, PS-157 i PS-158 są gotowe. Regulamin z PS-158 jest już w tekście serwisu (`/legal/terms`). Ta historyjka nie dodaje osobnej blokady wydania.

- Pochodzenie tekstu jest kolumną `recipes.text_origin`, osobną od `image_origin`. Migracja PS-156 wpisała istniejącym przepisom i wariantom „człowiek”. Komentarz kolumny przewiduje wartość AI; nowych zapisów ręcznych i ręcznej kopii wariantu ta kolumna nie ustawia, więc zostaje pusta. Puste pochodzenie i „człowiek” wyglądają tak samo: bez etykiety tekstu i bez dopisku.
- „Opis AI” jest na `/recipes/:id/edit/assist`. Szkic woła `POST /ai/recipes/draft` ze źródłem `variant_instruction` i zużywa pulę szkicu. Zapis wariantu to `POST /recipes/{id}/variants/ai`. Ta sama operacja zapisuje też wariant po asyście tekstem, obrazem i linkiem. Dziś zapis nie dostaje treści polecenia. Wyszukiwanie w internecie na stronie asysty (poza trybem wariantu, dla administratora) tworzy nowy przepis, nie wariant.
- Grupa ma do dziesięciu wariantów. Nazwa wariantu ma 1–150 znaków. Tytuł dania i widoczność (`PRIVATE`, `SHARED`, `PUBLIC`) należą do rodziny i są kopiowane na warianty. `SHARED` widzi dziś właściciel; inna osoba nie dostaje dostępu po linku. Kopia zdjęcia przy zapisie wariantu kopiuje pochodzenie obrazu z tej chwili (PS-157).
- Nazwę wariantu widać na przełączniku szczegółów, na liście wariantów w formularzu, na karcie, gdy pokazuje nazwy wariantów, w podpowiedzi wyszukiwania (`GET /search/global`), w spisie książki publicznej (`GET /public/cookbooks/{id}`) i na liście w panelu książek, gdy widać nazwę wariantu. Karta potrafi pokazać sam tytuł dania. Składniki są na szczegółach i w formularzu edycji.
- Etykieta zdjęcia z PS-159 (tekst i ikona UE) jest przy obrazie i zostaje niezależna od etykiety tekstu.

## Kryteria akceptacji (Given–When–Then)

1. **Zapis z Opisu AI.** *Given* autor ma w przeglądzie szkic ze źródła „Opis AI” i może poprawić pola, *When* zapis `POST /recipes/{id}/variants/ai` się udaje, *Then* wariant dostaje trwałe pochodzenie tekstu AI, widoczność zostaje taka, jaką ustawił autor, a skopiowane zdjęcie stosuje regułę kopii obrazu z PS-157. Pochodzenie obrazu nie ustala etykiety tekstu.
2. **Zapowiedź.** *Given* autor jest w formularzu przeglądu przed zapisem, *When* zmienia nazwę wariantu, *Then* zapowiedź pokazuje „Wariant przygotowany przez AI” i krótką informację o możliwych błędach, a mocniejszy dopisek tylko wtedy, gdy bieżąca nazwa albo zapamiętane polecenie trafia w listę. Wyjście bez zapisu nic nie tworzy. Flaga przysłana tylko z przeglądarki nie wystarcza: wiążący wynik jest wynikiem serwera w chwili zapisu.
3. **Dopisek.** *Given* nazwa wariantu przekazana w operacji albo treść polecenia zawiera choć jedną formę z listy, *When* ten zapis się udaje, *Then* powstaje jedna flaga i jeden stały tekst „Sprawdź skład produktu. To nie jest gwarancja przy celiakii, alergii, laktozie ani diecie cukrzycowej.” Krótka informacja zostaje. Lista: celiakia, alergia, laktoza, cukrzyca, bezglutenowy, alergik, cukrzycowy, diabetyk oraz frazy „bez glutenu” i „bez laktozy”. Porównanie ignoruje wielkość liter. Formy jednowyrazowe są całymi słowami; obie frazy dopuszczają inną liczbę spacji i stoją obok przecinka. Granicą słowa są też kropka, średnik, dwukropek, myślnik i nawias. „Cukier” nie włącza „cukrzycy”.
4. **Bez dopisku.** *Given* zapis jest z „Opisu AI”, a ani nazwa wariantu, ani polecenie nie zawierają formy z listy, *When* w tekście są słowa wegetariański, wegański, termorobot, air fryer, grill, cukier albo mąka, enum `MEAT` / `VEGETARIAN` / `VEGAN`, flaga `is_termorobot`, `is_grill` albo `is_air_fryer`, tytuł dania, opis, tagi, wskazówki, składniki, kroki albo forma spoza listy (w tym „celiakii”, „bezglutenowa”, „alergiczny”, „laktozie”), *Then* wariant ma etykietę tekstu i krótką informację, bez dopisku. Samo „gluten”, poza frazą „bez glutenu” i poza słowem „bezglutenowy”, dopisku nie włącza. *Given* polecenie mimo to nie dotrze do zapisu, *When* zapis się udaje, *Then* etykieta AI powstaje, dopisek liczy się z samej nazwy, a zapis nie jest blokowany.
5. **Gdzie widać napisy.** *Given* wariant ma pochodzenie tekstu AI, *When* jego nazwa jest widoczna na przełączniku strony przepisu, na liście wariantów w formularzu, na karcie, w podpowiedzi wyszukiwania, w spisie książki publicznej albo na liście w panelu książek, *Then* przy tej nazwie widać „Wariant przygotowany przez AI”, bez ikony UE. Krótka informacja i — przy włączonej fladze — dopisek są przy treści tego wariantu na stronie szczegółów oraz w formularzu edycji, przy składnikach. Karta, która pokazuje sam tytuł dania, etykiety tekstu nie dostaje. Etykieta zdjęcia zostaje obok, ze swoją ikoną.
6. **Kto widzi.** *Given* autor ustawił widoczność wariantu, *When* gość albo inna zalogowana osoba otwiera miejsce, w którym ten wariant już widzi, *Then* widzi tam etykietę i dopisek. Właściciel widzi je na wariancie prywatnym i współdzielonym. Osoba, która wariantu nie widzi, nie dostaje pochodzenia tekstu ani flagi dopisku.
7. **Trwałość.** *Given* wariant ma etykietę tekstu i ewentualny dopisek, *When* autor zmieni nazwę, treść albo składniki, przeniesie wariant do kosza albo go przywróci, *Then* etykieta i dopisek zostają. Późniejsze dopisanie słowa diety nie dodaje dopisku, a usunięcie słowa go nie kasuje. Nikt, także administrator, nie zdejmuje etykiety tekstu ani dopisku. Fałszywy alarm znika razem z usunięciem wariantu.
8. **Inne ścieżki.** *Given* wariant powstaje ręcznie, tą samą operacją zapisu po asyście tekstem, obrazem albo linkiem, albo wyszukiwanie w internecie tworzy nowy przepis, *When* w nazwie jest słowo diety, *Then* nie ma etykiety „Wariant przygotowany przez AI” ani dopisku. Ręczna kopia wariantu kopiuje skład i pochodzenie zdjęcia, a etykiety tekstu i dopisku nie przejmuje. Ręczna kopia składu z wariantu AI też ich nie niesie. Synchronizacja rodziny kopiuje tytuł i widoczność, nie pochodzenie tekstu ani dopisek. Wariant zapisany przed tą ścieżką zostaje treścią człowieka. Ta historyjka pustych pól pochodzenia nie poprawia.
9. **Nieudany zapis i kredyty.** *Given* zapis wariantu się nie udaje, w tym przy limicie dziesięciu wariantów, *When* operacja się kończy, *Then* etykieta i dopisek nie powstają. Każdy nowy udany zapis z „Opisu AI” jest liczony osobno. Sam zapis etykiety i dopisku nie zużywa puli szkicu ani puli zdjęć. Wywołanie szkicu „Opisu AI” zostaje przy dotychczasowej puli szkicu.

## Przypadki brzegowe

- Jedno trafienie z listy wystarcza, także gdy obok jest słowo bez dopisku, na przykład „wegański” i „celiakia”.
- Prośba o lżejszą wersję bez słowa z listy nie włącza dopisku, także gdy składniki wyglądają na dietę. Słowo „alergia” w poleceniu włącza dopisek, także gdy składniki tego nie potwierdzają.
- Tytuł dania ze słowem z listy nie włącza dopisku, dopóki tego słowa nie ma w nazwie wariantu ani w poleceniu.
- Zapowiedź i wynik serwera mogą się rozjechać, gdy polecenie nie dojdzie. Zapisany wariant pokazuje wynik serwera.
- Kosz ukrywa wariant razem z etykietą. Przywrócenie pokazuje ją z powrotem. Osobnej operacji wyczyszczenia flagi nie ma.
- Etykieta tekstu i etykieta zdjęcia mogą wystąpić razem na jednym wariancie. Brak zdjęcia albo fotografia zostawiają samą etykietę tekstu, gdy pochodzenie tekstu to AI.

## Decyzje i założenia

Runda pytań: jedna, zakończona. Odpowiedzi: zapowiedź w przeglądzie przed zapisem, przeliczana przy zmianie nazwy, z wiążącym wyliczeniem serwera; nikt, także administrator, nie zdejmuje etykiety tekstu ani dopisku, a fałszywy alarm znika razem z usunięciem wariantu.

Decyzje z epiku: etykieta i krótka informacja od pierwszego zapisu „Opisu AI”; jeden stały dopisek przy liście celiakia, alergia, laktoza, cukrzyca, bezglutenowy, bez glutenu, alergik, bez laktozy, cukrzycowy, diabetyk; wegetariański, wegański, termorobot, air fryer, grill, cukier i mąka bez dopisku; starsze warianty zostają treścią człowieka.

Założenia z rundy pytań, rozwinięte w kryteriach 1–9:

1. Etykietę i dopisek dostaje tylko zapis ze źródłem „Opis AI”. Asysta tekstem, obrazem i linkiem korzysta z tej samej operacji zapisu i ich nie dostaje. Wyszukiwanie w internecie tworzy nowy przepis i też ich nie dostaje. Wariant ręczny zostaje bez nich.
2. Pochodzenie tekstu jest osobne od pochodzenia zdjęcia. Puste pole i „człowiek” wyglądają tak samo. Ta historyjka pustych pól nie poprawia. Zapis z „Opisu AI” ustawia pochodzenie AI i osobną flagę dopisku.
3. Serwer liczy dopisek raz, z nazwy w operacji i z polecenia. Flaga z przeglądarki nie wystarcza. Brak polecenia nie blokuje zapisu: etykieta AI powstaje, dopisek liczy się z nazwy. Tytuł dania, opis, tagi, wskazówki, składniki, kroki, enum diety i flagi urządzeń dopisku nie włączają.
4. Porównanie ignoruje wielkość liter. Formy z listy są całymi słowami; „bez glutenu” i „bez laktozy” są frazami z inną liczbą spacji i obok przecinka. „Cukier” nie włącza „cukrzycy”. Jedno trafienie wystarcza. Krótka informacja jest zawsze przy etykiecie AI.
5. Trzy zdania z zakresu. Etykieta tekstu bez ikony UE; ikona zostaje przy etykiecie zdjęcia.
6. Napis przy nazwie wariantu jest na przełączniku, liście w formularzu, karcie z nazwą wariantu, podpowiedzi wyszukiwania, spisie książki publicznej i liście w panelu książek. Krótka informacja i dopisek są przy składnikach na szczegółach i w edycji. Sam tytuł dania na karcie etykiety tekstu nie dostaje.
7. Gość i inna osoba widzą etykietę tylko tam, gdzie już widzą wariant. Właściciel widzi ją na wariancie prywatnym i współdzielonym.
8. Ręczna kopia wariantu i ręczna kopia składu nie przenoszą etykiety tekstu ani dopisku. Kopia zdjęcia stosuje regułę obrazu. Synchronizacja rodziny kopiuje tytuł i widoczność.
9. Edycja, zmiana nazwy, kosz i przywrócenie zostawiają etykietę i dopisek. Każdy nowy zapis z „Opisu AI” jest osobny. Nieudany zapis, w tym limit dziesięciu wariantów, śladu nie zostawia. Sam zapis etykiety kredytów nie zużywa.
10. Regulamin PS-158 jest już opublikowany. Osobnej blokady wydania nie ma. Formy spoza listy, w tym „celiakii”, „bezglutenowa”, „alergiczny” i „laktozie”, dopisku nie włączają.

## Otwarte kwestie

Brak decyzji produktowych. Łamanie napisu przy nazwie wariantu na karcie i w przełączniku zostaje planowi widoków. Sposób zapisania flagi i granicy słowa zostaje planowi API, przy regułach z kryterium 3.

## Definition of Done

- Kryteria 1–9 spełnione: zapis tylko ze źródła „Opis AI”, zapowiedź przeliczana przy nazwie i wiążący wynik serwera, jedna flaga dopisku według listy, brak dopisku przy słowach i polach spoza listy, napisy przy nazwanych miejscach, widoczność zgodna z dostępem do wariantu, trwałość bez operacji zdjęcia, brak etykiety na innych ścieżkach i kopiach oraz brak śladu po nieudanym zapisie.
- Testy jednostkowe: Vitest dla zapowiedzi przy zmianie nazwy, trzech zdań, braku ikony UE przy etykiecie tekstu oraz miejsc nazwy i treści; `deno test` dla wyliczenia serwera, odrzucenia flagi z przeglądarki, braku polecenia, innych źródeł zapisu, kopii, limitu dziesięciu wariantów i braku zużycia kredytów przy samym zapisie etykiety.
- `npm run lint` i `npm run build` przechodzą. Zmienione funkcje Deno przechodzą lint, sprawdzenie typów i `deno test`. Bez testów Playwright.
- Zmienione ekrany sprawdzone w przeglądarce: zapowiedź w przeglądzie z nazwą z listy i bez niej, szczegóły z przełącznikiem oraz dopiskiem przy składnikach, karta z nazwą wariantu i karta z samym tytułem dania, własny wariant prywatny oraz publiczny wariant jako gość. Szerokość 1280 i 375, bo napis przy nazwie wariantu jest częścią układu.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
