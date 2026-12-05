# PS-128: Moje ulubione kolekcje na stronie domowej

## Opis

Jako **zalogowany użytkownik, który oznaczył własne kolekcje jako ulubione**,
chcę **zobaczyć je na stronie domowej nad „Najnowszymi przepisami”**,
aby **wejść w wybraną kolekcję bez szukania jej na liście Kolekcje**.

## Kontekst

Strona domowa (`/`) jest ta sama dla gościa i zalogowanego: hero, wyszukiwarka i kontener z sekcją „Najnowsze przepisy”. Blok „Więcej z Premium” jest pod spodem i dziś widzi go gość oraz Free. Dashboard (`/dashboard`) to inny ekran i nie ma tej sekcji przepisów.

Lista „Moje kolekcje” (`/collections`) bierze istniejące `GET /collections`: własne kolekcje, sortowane po nazwie rosnąco, bez paginacji. Element ma nazwę, opcjonalny opis, `is_favorite` oraz okładkę `{ recipe_id, image_path }` albo `null`. Od PS-124 są to pionowe okładki: zdjęcie albo kolorowe płótno, nazwa i opis. Serce, edycja i usuwanie są na tej liście i w szczegółach (PS-121), nie na stronie domowej. Siatka listy ma 2 kolumny od 600 px, 3 od 900 px i 4 od 1200 px. Poniżej 600 px lista kolekcji ma jedną kolumnę; próg 600 px nie jest progiem siatki przepisów.

Wejście w Kolekcje i w `/collections/:id` wymaga uzupełnionej nazwy profilu. Bez niej aplikacja prowadzi do dokończenia profilu. Gość kolekcji nie ma. Serwer przy odczycie zwraca tylko kolekcje właściciela. Reguły dostępu na tabeli kolekcji pozostają wyłączone. Polubienia cudzej kolekcji nie ma. Czas ostatniej zmiany kolekcji nie oznacza „ostatnio polubione”.

## Zakres

1. Sekcja „Moje ulubione kolekcje” na stronie domowej zalogowanego, w kontenerze przepisów, bezpośrednio nad „Najnowsze przepisy”.
2. Widoczna tylko wtedy, gdy wśród własnych kolekcji jest co najmniej jedna ulubiona.
3. Szeroki układ od 600 px: jeden przewijany rząd tych samych okładek co na liście kolekcji. Poniżej 600 px: pionowa lista skrótów.
4. Wejście w szczegóły kolekcji z okładki albo wiersza. Testy jednostkowe sekcji.

## Poza zakresem

- Filtr „tylko ulubione” na liście Kolekcje, inna kolejność niż alfabetyczna oraz edycja, usuwanie i serce ze strony domowej.
- Sekcja dla gościa, zmiany hero, wyszukiwarki, „Najnowszych przepisów”, bloku Premium i dashboardu.
- Nowy endpoint, paginacja i włączanie reguł dostępu na tabeli kolekcji.
- Polubienie cudzej kolekcji. Ta zmiana go nie dodaje.
- Oznaczanie ulubionej zostaje na liście Kolekcje i w szczegółach.

## Zależności

Oznaczenie ulubionej (PS-121), okładka (PS-123) i karty okładek na liście (PS-124). Odczyt to istniejące pobranie listy własnych kolekcji. Strona Kolekcje i bramka uzupełnionego profilu zostają.

## Reguły

- **R1. Miejsce.** Sekcja stoi na stronie domowej zalogowanego, w tym samym kontenerze co przepisy, bezpośrednio nad „Najnowsze przepisy”. Hero, wyszukiwarka i blok Premium zostają. Dashboard sekcji nie dostaje.
- **R2. Kto.** Widzi ją każda zalogowana rola (Free, Premium, administrator), tylko gdy ma co najmniej jedną własną kolekcję oznaczoną jako ulubiona. Gość sekcji nie widzi i lista kolekcji nie jest dla niego pobierana. Zero ulubionych: sekcji nie ma, bez pustego stanu i bez zachęty.
- **R3. Dane.** Sekcja korzysta z istniejącego pobrania listy własnych kolekcji, sortowanej po nazwie rosnąco. Zostawia tylko ulubione i tę kolejność. Bez nowego endpointu i bez paginacji. Użytkownik widzi tylko swoje kolekcje. Czas ostatniej zmiany kolekcji nie jest „ostatnio polubione” i kolejności nie zmienia. Reguły dostępu na tabeli kolekcji pozostają wyłączone.
- **R4. Szeroki układ.** Od 600 px jest jeden rząd tych samych okładek co na liście kolekcji: zdjęcie albo kolorowe płótno, nazwa i opis, bez serca, edycji i usuwania. W rzędzie tyle pełnych okładek, ile kolumn ma lista kolekcji: 2 od 600 px, 3 od 900 px, 4 od 1200 px. Próg 600 px jest progiem listy kolekcji, nie progiem siatki przepisów. Gdy ulubionych jest więcej, reszta dojeżdża poziomym przewinięciem tego rzędu; następna okładka wystaje o około jedną czwartą, a pasek przewijania zostaje widoczny. Bez strzałek. Gdy wszystko się mieści, nie ma przewijania ani wystającej kartki.
- **R5. Układ poniżej 600 px.** Pionowa lista skrótów, nie rząd okładek. Wiersz ma około 72 px: miniatura 48×64 px (ta sama okładka albo to samo płótno), nazwa do dwóch linii i opis do jednej linii, jeśli jest. Wszystkie ulubione, kolejność alfabetyczna. Dalsze wiersze widać przy zwykłym przewijaniu strony. Telefon w poziomie o szerokości co najmniej 600 px dostaje układ szeroki.
- **R6. Klik.** Okładka i wiersz prowadzą do szczegółów tej kolekcji. Link ma tę samą etykietę co na liście: „Otwórz kolekcję {nazwa}”. Bez edycji, usuwania i przełącznika serca. Uszkodzone zdjęcie okładki zamienia się na płótno; sekcja zostaje. Użytkownik bez uzupełnionej nazwy profilu po kliknięciu trafia do dokończenia profilu, tak jak dziś przy wejściu w Kolekcje.
- **R7. Błąd.** Sekcja znika w całości. Brak komunikatu, brak „Spróbuj ponownie” i brak powiadomienia na stronie domowej. Wejście zostaje w menu Kolekcje. Błąd przepisów nie ukrywa ulubionych, a błąd ulubionych nie zmienia sekcji „Najnowsze przepisy”.
- **R8. Ładowanie.** Sekcja nie zajmuje miejsca, dopóki odpowiedź nie potwierdzi co najmniej jednej ulubionej. Bez szkieletu. U osób z ulubionymi sekcja wstawia się nad przepisami po załadowaniu.
- **R9. Świeżość.** Pobranie przy wejściu na stronę domową, niezależnie od menu bocznego. Zmiana serca na liście lub w szczegółach jest widoczna po ponownym wejściu na stronę domową.

## Kryteria akceptacji

1. **Miejsce i tytuł.** *Given* zalogowany użytkownik ma co najmniej jedną własną ulubioną kolekcję, *When* wchodzi na stronę domową, *Then* w kontenerze przepisów, bezpośrednio nad „Najnowsze przepisy”, widzi sekcję „Moje ulubione kolekcje”. Hero, wyszukiwarka i blok Premium zostają jak dziś. Dashboard tej sekcji nie ma.
2. **Gość i zero ulubionych.** *Given* użytkownik jest gościem, *When* otwiera stronę domową, *Then* sekcji nie ma i lista kolekcji nie jest pobierana. *Given* zalogowany nie ma żadnej ulubionej kolekcji, *When* lista własnych kolekcji wraca, *Then* sekcji nie ma: bez pustego stanu i bez zachęty. „Najnowsze przepisy” zostają.
3. **Role.** *Given* Free, Premium albo administrator ma co najmniej jedną własną ulubioną kolekcję, *When* otwiera stronę domową, *Then* widzi tę samą sekcję. Cudze kolekcje się nie pojawiają.
4. **Skład i kolejność.** *Given* własne kolekcje są ulubione i nieulubione, *When* sekcja się pokazuje, *Then* są na niej tylko ulubione, w kolejności nazwy rosnąco z istniejącego pobrania. Nie ma nowego endpointu ani paginacji. Kolejność nie bierze się z czasu ostatniej zmiany.
5. **Szeroki rząd.** *Given* szerokość jest co najmniej 600 px, *When* sekcja się pokazuje, *Then* jest jeden rząd okładek jak na liście kolekcji: zdjęcie albo płótno, nazwa i opis. Pełnych okładek w rzędzie jest 2 od 600 px, 3 od 900 px i 4 od 1200 px. To nie są progi siatki przepisów. Na okładce nie ma serca, edycji ani usuwania.
6. **Przewinięcie rzędu.** *Given* ulubionych jest więcej niż pełnych okładek w rzędzie, *When* użytkownik patrzy na rząd, *Then* reszta dojeżdża poziomym przewinięciem, następna okładka wystaje o około jedną czwartą, pasek przewijania jest widoczny i nie ma strzałek. *Given* wszystkie ulubione mieszczą się w rzędzie, *When* rząd jest widoczny, *Then* nie ma przewijania ani wystającej kartki.
7. **Poniżej 600 px.** *Given* szerokość jest mniejsza niż 600 px, *When* sekcja się pokazuje, *Then* jest pionowa lista skrótów, nie rząd okładek. Wiersz ma około 72 px, miniaturę 48×64 px z tej samej okładki albo tego samego płótna, nazwę do dwóch linii i opis do jednej linii, gdy opis jest. Są wszystkie ulubione, alfabetycznie. Dalsze wiersze widać przy przewijaniu strony. *Given* telefon w poziomie ma co najmniej 600 px, *When* sekcja się pokazuje, *Then* dostaje układ szeroki.
8. **Wejście w kolekcję.** *Given* okładka albo wiersz jest widoczny, *When* użytkownik go wybiera, *Then* otwierają się szczegóły tej kolekcji, a link nazywa się „Otwórz kolekcję {nazwa}”. Nie da się stąd edytować, usunąć ani przełączyć serca. *Given* zdjęcie okładki się nie wczyta, *When* sekcja jest widoczna, *Then* ta pozycja jest płótnem, a sekcja zostaje. *Given* nazwa profilu nie jest uzupełniona, *When* użytkownik klika okładkę albo wiersz, *Then* trafia do dokończenia profilu, tak jak dziś przy wejściu w Kolekcje.
9. **Błąd ładowania.** *Given* pobranie kolekcji się nie udaje, *When* strona domowa się ładuje, *Then* sekcja znika w całości: bez komunikatu, bez „Spróbuj ponownie” i bez powiadomienia. Menu Kolekcje zostaje. Błąd „Najnowszych przepisów” nie ukrywa ulubionych. Błąd ulubionych nie zmienia „Najnowszych przepisów”.
10. **Ładowanie.** *Given* zalogowany wchodzi na stronę domową, *When* lista kolekcji jeszcze nie wróciła, *Then* sekcja nie zajmuje miejsca i nie ma szkieletu. *Given* odpowiedź ma co najmniej jedną ulubioną, *When* ładowanie się kończy, *Then* sekcja wstawia się nad przepisami.
11. **Świeżość.** *Given* użytkownik wchodzi na stronę domową, *When* strona się otwiera, *Then* kolekcje są pobierane przy tym wejściu, także gdy menu boczne ma już swoją listę. *Given* użytkownik zmienia serce na liście Kolekcje albo w szczegółach, *When* ponownie wchodzi na stronę domową, *Then* sekcja pokazuje stan po tej zmianie.

## Przypadki brzegowe

- Jedna ulubiona na szerokim układzie jest pełną okładką, bez paska i bez wystającej kartki. Na wąskim układzie jest jednym wierszem.
- Dokładnie tyle ulubionych, ile kolumn w rzędzie: bez przewijania i bez wystającej kartki. O jedną więcej: pasek i około ćwiartka następnej okładki.
- Pusty opis nie rysuje pustej linii w wierszu poniżej 600 px. Na szerokim układzie opis zachowuje się jak na okładce listy kolekcji.
- Kolekcja nieulubiona, także stojąca alfabetycznie między ulubionymi, do sekcji nie wchodzi.
- Nowa kolekcja jest nieulubiona, więc sama z siebie sekcji nie dodaje. Usunięcie ostatniej ulubionej widać po ponownym wejściu na stronę domową: sekcji nie ma.
- Szerokość 600 px jest układem szerokim. Szerokość tuż poniżej 600 px jest listą skrótów, nawet gdy ulubionych jest wiele.
- Pozycja bez okładki jest płótnem. Błąd pliku zdjęcia też daje płótno i nie kasuje zapisu okładki.

## Decyzje i założenia

1. Miejsce. Strona domowa zalogowanego, ten sam kontener co przepisy, bezpośrednio nad „Najnowsze przepisy”. Hero, wyszukiwarka i blok Premium zostają. Dashboard (`/dashboard`) tej sekcji nie dostaje.
2. Kto widzi. Każda zalogowana rola (Free, Premium, admin), tylko gdy ma co najmniej jedną własną kolekcję oznaczoną jako ulubiona. Gość sekcji nie widzi i lista kolekcji nie jest dla niego pobierana. Zero ulubionych — sekcji nie ma: bez pustego stanu i bez zachęty.
3. Dane. Istniejące pobranie listy własnych kolekcji, sortowanej po nazwie rosnąco. Sekcja zostawia tylko ulubione i tę kolejność. Bez nowego endpointu i bez paginacji. Użytkownik widzi tylko swoje kolekcje. Zabezpieczenia wierszy tabeli kolekcji są w środowisku wyłączone od wcześniejszej migracji — ta historyjka ich nie włącza. Serwer i tak zwraca tylko kolekcje właściciela. Czas ostatniej zmiany kolekcji nie jest „ostatnio polubione”.
4. Szeroki układ, od 600 px. Jeden rząd tych samych okładek co na liście kolekcji (zdjęcie albo kolorowe płótno, nazwa, opis). W rzędzie tyle pełnych okładek, ile kolumn ma lista kolekcji: 2 od 600 px, 3 od 900 px, 4 od 1200 px. Gdy ulubionych jest więcej, reszta dojeżdża poziomym przewinięciem tego rzędu; następna okładka wystaje o około jedną czwartą, a pasek przewijania zostaje widoczny. Bez strzałek. Gdy wszystko się mieści, nie ma przewijania ani wystającej kartki. Próg 600 px jest progiem listy kolekcji, nie progiem siatki przepisów.
5. Układ poniżej 600 px. Pionowa lista skrótów, nie rząd okładek. Wiersz ma około 72 px: miniatura 48×64 px (ta sama okładka albo to samo płótno), nazwa do dwóch linii i opis do jednej linii, jeśli jest. Wszystkie ulubione, kolejność alfabetyczna. Dalsze wiersze widać przy zwykłym przewijaniu strony. Telefony w poziomie o szerokości co najmniej 600 px dostają układ szeroki.
6. Klik. Okładka i wiersz prowadzą do szczegółów tej kolekcji. Link ma tę samą etykietę co na liście: „Otwórz kolekcję {nazwa}”. Bez edycji, usuwania i przełącznika serca. Oznaczanie ulubionej zostaje na liście Kolekcje i w szczegółach. Uszkodzone zdjęcie okładki zamienia się na płótno; sekcja zostaje.
7. Błąd ładowania. Sekcja znika w całości. Brak komunikatu, brak „Spróbuj ponownie” i brak powiadomienia na stronie domowej. Błąd przepisów nie ukrywa ulubionych, a błąd ulubionych nie zmienia sekcji „Najnowsze przepisy”. Wejście zostaje w menu Kolekcje.
8. Ładowanie. Sekcja nie zajmuje miejsca, dopóki odpowiedź nie potwierdzi co najmniej jednej ulubionej. Bez szkieletu. U osób z ulubionymi sekcja wstawia się nad przepisami po załadowaniu.
9. Świeżość. Pobranie przy wejściu na stronę domową, niezależnie od menu bocznego. Zmiana serca na liście lub w szczegółach jest widoczna po ponownym wejściu na stronę domową.
10. Tytuł sekcji: „Moje ulubione kolekcje”.
11. Poza historyjką: filtr „tylko ulubione” na liście Kolekcje, inna kolejność, edycja ze strony domowej, sekcja dla gościa, zmiany hero, wyszukiwarki, „Najnowszych przepisów” i bloku Premium oraz nowy endpoint. Polubienia cudzej kolekcji nie ma i ta zmiana go nie dodaje. Użytkownik bez uzupełnionej nazwy profilu po kliknięciu trafia do dokończenia profilu, tak jak dziś przy wejściu w Kolekcje.

Układ telefonu (założenie 5) jest propozycją przyjętą po tym, jak opis zlecił sensowne rozwiązanie wąskiego ekranu. Etykieta linku w założeniu 6 powtarza etykietę z listy kolekcji. Dashboard w założeniu 1 jest doprecyzowaniem „strony domowej”: sekcja „Najnowsze przepisy” stoi na `/`, nie na `/dashboard`.

## Otwarte kwestie

Brak.

## Definition of Done

- Scenariusze 1–11 mają testy jednostkowe Vitest sekcji na stronie domowej: kto ją widzi, filtr i kolejność ulubionych, progi rzędu, brak sekcji przy błędzie i przed potwierdzeniem ulubionej, klik do szczegółów, brak akcji serca. Bez zmian funkcji kolekcji, więc bez nowego `deno test`.
- `ng lint` i `ng build` przechodzą. Bez testów E2E.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| 2026-12-05 | widoki | Szeroka karta na stronie domowej używa tej samej okładki co lista kolekcji, bez paska akcji. | Karty na stronie domowej wyglądały inaczej niż na `/collections`. |
