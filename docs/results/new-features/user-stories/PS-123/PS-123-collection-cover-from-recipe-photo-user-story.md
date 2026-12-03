# PS-123: Okładka kolekcji ze zdjęcia przepisu

## Opis

Jako **właściciel kolekcji przepisów**,
chcę **ustawić zdjęcie przepisu z tej kolekcji jako jej okładkę**,
aby **rozpoznać kolekcję po tym zdjęciu na szczegółach, na liście kolekcji i przy nazwie w menu bocznym**.

## Kontekst

Szczegóły (`/collections/:id`) mają w nagłówku ikonę `folder_special` w kwadracie 80×80 px, promień 16 px. Poniżej 600 px kwadrat ma 64×64 px i stoi nad tytułem. Obok nazwy jest serce ulubionej. Tytuł strony zostaje samą nazwą. Karty na tych szczegółach mają menu trzech kropek z jedną pozycją, „Usuń z kolekcji”, która pyta o potwierdzenie. Tego menu nie ma na „Moje przepisy” ani w katalogu. Karta bez ścieżki zdjęcia pokazuje ikonę sztućców. Zdjęcie jest z bucketa `recipe-images` i jest przycinane do środka.

Przepisy kolekcji ładują się jednorazowo, do 500 kart. Przy grupowaniu karta łączy warianty rodziny obecne w kolekcji. Zdjęcie należy do wariantu reprezentującego: domyślnego, jeśli jest w kolekcji, inaczej o najniższym porządku, a przy remisie o najniższym identyfikatorze. Bez grupowania każdy wariant jest osobną kartą.

Lista „Moje kolekcje” i nazwa kolekcji w drzewie paska nie mają miniatury. Miniatura 32×32 px jest przy przepisie po rozwinięciu. Pasek czyta listę kolekcji raz przy wejściu; poniżej 960 px to samo drzewo jest w szufladzie. Wyszukiwarka pokazuje ikonę i nazwę. Okno „Dodaj do kolekcji” pokazuje nazwę i opis.

Do kolekcji wchodzi własny przepis albo cudzy publiczny. Odczyt idzie sesją użytkownika: własny nieusunięty albo cudzy publiczny nieusunięty. Reguły dostępu tabel `collections` i `recipe_collections` są wyłączone. Właściciela sprawdza serwer. Cudza albo nieistniejąca kolekcja kończy się komunikatem „Nie znaleziono kolekcji. Być może została usunięta.” Kolekcja nie ma okładki.

## Zakres

1. Trwały wybór okładki własnej kolekcji ze zdjęcia przepisu widocznego na karcie w jej szczegółach.
2. To zdjęcie w kwadracie nagłówka, miniatura na liście kolekcji i mała miniatura przy nazwie w drzewie paska.
3. Pozycja „Ustaw jako okładkę kolekcji” w menu karty na tych szczegółach.
4. Ten sam wygląd po odświeżeniu, także gdy karta nie zmieściła się w limicie 500.
5. Testy jednostkowe zmienianego UI i zapisu.

## Poza zakresem

- Zdjęcie w wyszukiwarce i w oknie „Dodaj do kolekcji”.
- Pozycja okładki poza kartami szczegółów tej kolekcji oraz plakietka na karcie.
- Akcja „Usuń okładkę”, własny plik okładki i samoczynny wybór pierwszego zdjęcia.
- Szeroki baner, zmiana serca, edycji, usuwania i miniaturek przepisów w drzewie.
- Włączanie reguł dostępu na tabelach kolekcji.

## Zależności

Lista, szczegóły i drzewo własnych kolekcji, menu karty oraz zdjęcie przepisu w `recipe-images`. Ulubiona kolekcja (PS-121) zostaje osobną cechą. Grupowanie wariantów tylko wskazuje, który przepis jest na karcie.

## Reguły

- **R1. Wskazanie.** Okładka należy do jednej kolekcji. Zapisuje się przepis, którego zdjęcie widać na karcie. Przy grupowaniu jest to wariant reprezentujący, a późniejsza zmiana domyślnego nie przepina wskazania. Ten sam przepis może być okładką jednej kolekcji i nie być nią w innej. Plik zostaje przy przepisie: podmiana pliku zmienia pokazywane zdjęcie.
- **R2. Kiedy widać zdjęcie.** Zdjęcie jest pokazywane, gdy wskazany przepis jest w tej kolekcji, nie jest usunięty, właściciel może go odczytać i ma niepustą ścieżkę. Inaczej nagłówek ma ikonę folderu, a lista i pasek mają samą nazwę. Wskazanie zostaje do usunięcia kolekcji, więc powrót zdjęcia, widoczności albo członkostwa tego samego przepisu przywraca okładkę bez nowego wyboru.
- **R3. Miejsca.** Na szczegółach zdjęcie wypełnia dzisiejszy kwadrat i jest przycięte do środka. Na liście miniatura stoi przed nazwą, w drzewie w przycisku nazwy kolekcji. Miniatura jest tylko tam, gdzie okładkę da się pokazać. Wyszukiwarka oraz okno dodawania zostają bez zdjęcia. Dane okładki przychodzą z kolekcji, nie z widocznych kart, więc limit 500 kart ich nie ucina.
- **R4. Menu.** Pozycja stoi pod „Usuń z kolekcji” i tylko na kartach szczegółów tej kolekcji. Nowy wybór zastępuje poprzedni bez potwierdzenia. Po udanym zapisie ekran pokazuje zdjęcie i komunikat „Ustawiono okładkę kolekcji.” Przy błędzie zostaje poprzednia okładka i komunikat „Nie udało się zapisać. Spróbuj ponownie.” Drugie kliknięcie w trakcie zapisu jest pomijane.
- **R5. Stan pozycji.** Karta bez zdjęcia, także gdy inny wariant zdjęcie ma, pokazuje nieaktywną pozycję „Ustaw jako okładkę kolekcji” i pod nią „Przepis nie ma zdjęcia”. Pusta ścieżka liczy się jak brak zdjęcia. Karta przepisu, który jest wskazaniem i ma zdjęcie, ma nieaktywną pozycję „Okładka kolekcji”. Plakietki na karcie nie ma.
- **R6. Błąd pliku i sesja.** Gdy ścieżka jest, a plik chwilowo się nie wczyta, nagłówek ma ikonę folderu, lista i pasek mają samą nazwę, a wskazanie zostaje. Pozycja menu zostaje „Okładka kolekcji”. Wygasła sesja zostawia okładkę, pokazuje „Sesja wygasła. Zaloguj się ponownie.” i prowadzi do logowania z powrotem na bieżący adres. Dwa urządzenia zostawiają ostatni udany zapis, bez komunikatu o konflikcie.
- **R7. Kto i życie kolekcji.** Ustawia właściciel z uzupełnionym profilem: Free, Premium albo administrator. Gość kolekcji nie ma. Cudza kolekcja kończy się tym samym „nie znaleziono”. Własny przepis, także prywatny albo współdzielony, oraz cudzy publiczny mogą być okładką, gdy karta ma zdjęcie. Serwer odrzuca przepis spoza kolekcji, usunięty, bez zdjęcia albo nieodczytywalny dla właściciela i nie zmienia wskazania. Nowa i istniejąca kolekcja startują bez okładki. Nazwa, opis i serce wskazania nie ruszają. Usunięcie kolekcji usuwa wskazanie. Serce kolekcji i serduszko przepisu są niezależne. Reguły dostępu tabel kolekcji pozostają wyłączone.

## Kryteria akceptacji

1. **Ustawienie.** *Given* karta na szczegółach własnej kolekcji pokazuje zdjęcie, *When* właściciel wybiera „Ustaw jako okładkę kolekcji” pod „Usuń z kolekcji”, *Then* nie ma potwierdzenia, po zapisie kwadrat nagłówka pokazuje to zdjęcie, widać „Ustawiono okładkę kolekcji.”, a pozycja tej karty brzmi „Okładka kolekcji” i jest nieaktywna. „Usuń z kolekcji” dalej pyta o potwierdzenie.
2. **Nagłówek.** *Given* okładkę da się pokazać, *When* właściciel otwiera szczegóły, *Then* zdjęcie wypełnia ten sam kwadrat co ikona, przycięte do środka, obok tytułu; poniżej 600 px stoi nad tytułem. Serce i tytuł strony zostają. *Given* okładki nie da się pokazać, *Then* w kwadracie zostaje ikona folderu. Szeroki baner nie powstaje.
3. **Lista i pasek.** *Given* tylko jedna z dwóch kolekcji ma pokazywaną okładkę, *When* właściciel otwiera listę i drzewo, także w szufladzie poniżej 960 px, *Then* miniatura jest tylko przy tej jednej, przed nazwą. Druga zostaje samą nazwą. Miniatury przepisów w drzewie zostają. Po zapisie pasek pokazuje nową miniaturę w tej samej sesji. Wyszukiwarka i okno „Dodaj do kolekcji” zostają bez zdjęcia.
4. **Brak zdjęcia na karcie.** *Given* karta nie ma zdjęcia, także gdy inny wariant rodziny je ma, *When* właściciel otwiera menu, *Then* widać nieaktywną pozycję „Ustaw jako okładkę kolekcji” z tekstem „Przepis nie ma zdjęcia”. Zapis nie wychodzi.
5. **Wariant z karty.** *Given* karta łączy warianty obecne w kolekcji, *When* właściciel ustawia okładkę, *Then* zapisuje się wariant, którego zdjęcie widać na karcie. *When* później inny wariant staje się domyślny i oba zostają w kolekcji, *Then* nagłówek dalej pokazuje zdjęcie wcześniej wybranego, a menu karty dotyczy już nowego reprezentanta.
6. **Zamiana i dwie kolekcje.** *Given* okładką jest zdjęcie A, a karta B ma inne zdjęcie, *When* właściciel ustawia B, *Then* po zapisie widać B, karta B ma „Okładka kolekcji”, a karta A ma z powrotem aktywną pozycję ustawienia. Drugi zapis tego samego B nic nie zmienia. Ustawienie w jednej kolekcji zostawia wskazanie drugiej.
7. **Aktualny plik i brak możliwości pokazania.** *Given* przepis jest wskazaniem, *When* jego plik zostanie podmieniony, *Then* nagłówek, lista i pasek pokazują nowy plik bez ponownego wyboru. *When* przepis znika z kolekcji, zostaje usunięty, traci zdjęcie albo właściciel przestaje móc go odczytać, *Then* wygląd jest jak bez okładki. *When* ten sam przepis znowu spełnia warunki z R2, *Then* okładka wraca bez nowego wyboru. Karta bez zdjęcia ma wtedy wyjaśnienie braku zdjęcia, a nie tekst „Okładka kolekcji”.
8. **Chwilowy błąd pliku i limit kart.** *Given* ścieżka zostaje, a plik chwilowo się nie wczyta, *Then* nagłówek ma ikonę folderu, lista i pasek mają samą nazwę, wskazanie zostaje, a pozycja karty brzmi „Okładka kolekcji”. Po wczytaniu pliku zdjęcie wraca. *Given* karta przepisu okładki nie weszła w limit 500, *When* właściciel otwiera szczegóły, listę albo pasek, *Then* zdjęcie okładki jest widoczne. Ostrzeżenie o uciętej liście zostaje.
9. **Błąd, sesja, dwa urządzenia.** *Given* zapis się nie udaje, *Then* zostaje poprzednia okładka i „Nie udało się zapisać. Spróbuj ponownie.” Drugie kliknięcie w trakcie zapisu nic nie wysyła. *Given* sesja wygasła, *Then* okładka zostaje, widać „Sesja wygasła. Zaloguj się ponownie.” i następuje logowanie z powrotem na bieżący adres. Dwa udane zapisy z dwóch urządzeń zostawiają ostatni, bez komunikatu o konflikcie.
10. **Kto i jaki przepis.** Właściciel Free, Premium albo administrator z uzupełnionym profilem zapisuje okładkę na własnej kolekcji. Gość tej akcji nie ma. Własny przepis prywatny albo współdzielony oraz cudzy publiczny przechodzą, gdy karta ma zdjęcie. Przepis spoza kolekcji, usunięty, bez zdjęcia albo nieodczytywalny dla właściciela nie zmienia wskazania. Cudzy przepis tylko współdzielony nie da się dodać do kolekcji. Cudza albo nieistniejąca kolekcja kończy się „Nie znaleziono kolekcji. Być może została usunięta.”
11. **Życie kolekcji.** Nowa kolekcja i kolekcje istniejące startują bez okładki. Formularz nazwy i opisu nie przyjmuje pliku. Zmiana nazwy, opisu albo serca zostawia wskazanie. Usunięcie kolekcji usuwa wskazanie, a przepisy zostają. Nowa kolekcja o tej samej nazwie startuje bez okładki. Serduszko przepisu nie zmienia okładki. Menu okładki nie występuje na „Moje przepisy” ani w katalogu.

## Przypadki brzegowe

- Pusta kolekcja ma ikonę folderu i nie ma karty do ustawienia okładki.
- Pusta albo biała ścieżka jest brakiem zdjęcia. Wartość inna niż identyfikator przepisu z karty nie zmienia wskazania.
- Potwierdzenie usunięcia przepisu z kolekcji zostaje. Wygląd okładki gaśnie, wskazanie czeka na powrót tego samego przepisu.
- Dwie otwarte karty przeglądarki nie synchronizują się same. Po następnym odczycie widać ostatni udany zapis.
- Ładowanie, błąd wczytania kolekcji i pusta lista zostają jak dziś.

## Decyzje i założenia

1. Zdjęcie jest na szczegółach, na liście kolekcji i jako mała miniatura przy nazwie w menu bocznym. Wyszukiwanie i okno „Dodaj do kolekcji” zostają bez zdjęcia.
2. Okładka pokazuje aktualne zdjęcie wybranego przepisu, także po podmianie pliku. Gdy przepisu nie ma w kolekcji, został usunięty, stracił zdjęcie albo przestał być widoczny, kolekcja wygląda tak, jakby okładki nigdy nie ustawiono.
3. Okładka należy do jednej kolekcji i ustawia ją tylko właściciel. Ten sam przepis może być okładką jednej kolekcji i nie być nią w innej. Cudze kolekcje nie są widoczne.
4. Na szczegółach zdjęcie wchodzi w miejsce ikony: ten sam kwadrat obok tytułu, a na wąskim ekranie nad tytułem, przycięty do środka. Bez okładki zostaje ikona folderu.
5. Miniatura na liście i w pasku jest tylko przy kolekcji z okładką. Pozycja menu dochodzi pod „Usuń z kolekcji” i tylko na kartach szczegółów tej kolekcji.
6. Karta bez zdjęcia ma pozycję widoczną i nieaktywną, z wyjaśnieniem, że przepis nie ma zdjęcia. Dotyczy to także karty bez zdjęcia, gdy inny wariant zdjęcie ma.
7. Nowy wybór od razu zastępuje poprzedni, bez potwierdzenia. Po udanym zapisie jest krótki komunikat. Przy błędzie okładka się nie zmienia. Akcji „Usuń okładkę” nie ma.
8. Przepis, który już jest okładką, ma nieaktywną pozycję „Okładka kolekcji”. Plakietki na karcie nie ma.
9. Okładka nie ustawia się sama i nie przyjmuje pliku spoza zdjęcia przepisu. Może nią być własny przepis albo cudzy publiczny, o ile ma zdjęcie.
10. Chwilowy błąd pliku pokazuje na szczegółach ikonę folderu, a wybór zostaje. Okładka jest widoczna także poza porcją 500 kart. Dwa urządzenia zostawiają ostatni udany wybór. Serce, edycja i usuwanie działają jak dziś.

### Wariant rekomendowany

11. Zapis pamięta wariant reprezentujący kartę. Domyślny jest na karcie tylko wtedy, gdy sam jest w tej kolekcji. Zmiana domyślnego później nie przepina okładki.
12. „Jak bez okładki” dotyczy wyglądu. Wskazanie zostaje przy kolekcji, więc powrót warunków z R2 przywraca zdjęcie bez nowego kliknięcia. Osobne czyszczenie przy wyjęciu przepisu z kolekcji nie dochodzi.
13. Sukces: „Ustawiono okładkę kolekcji.” Błąd zapisu i sesji: teksty jak przy sercu kolekcji. Wyjaśnienie braku zdjęcia stoi pod etykietą i da się je odczytać bez najechania. Miniatura listy ma 40×40 px, paska 32×32 px. Zdjęcie przy nazwie jest dekoracyjne.
14. Pasek po zapisie odświeża miniaturę w tej samej sesji. Przy chwilowym błędzie pliku lista i pasek zostają przy samej nazwie. Bramka profilu i wyłączone reguły dostępu tabel kolekcji zostają. Istniejące kolekcje startują bez okładki.

## Otwarte kwestie

Brak. Zdjęcie w wyszukiwarce, zdjęcie w oknie dodawania, osobny plik okładki i akcja „Usuń okładkę” są poza tą historyjką.

## Definition of Done

- Scenariusze 1–11 mają testy Vitest tam, gdzie zmienia się UI: menu, pozycja bez zdjęcia, nagłówek, miniatury listy i paska, brak zdjęcia w wyszukiwarce i w oknie dodawania, komunikat sukcesu oraz zostawienie poprzedniej okładki przy błędzie. Zapis, odczyt i warunki pokazania zdjęcia mają `deno test` tam, gdzie zmienia się funkcja kolekcji. Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji bez nowych błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
