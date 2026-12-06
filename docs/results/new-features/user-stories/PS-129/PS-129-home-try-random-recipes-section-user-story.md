# PS-129: Sekcja „Wypróbuj” na stronie głównej

## Opis

Jako **osoba otwierająca stronę główną**
chcę **zobaczyć krótką, losową listę przepisów „Wypróbuj”**
aby **trafić na danie spoza „Najnowszych przepisów”, a po zalogowaniu — spoza ulubionych i kolekcji**.

## Kontekst

Strona główna (`/`) jest ta sama dla gościa i zalogowanego: hero, wyszukiwarka i kontener z przepisami. Zalogowany z własną ulubioną kolekcją widzi nad przepisami „Moje ulubione kolekcje” (PS-128). Gość tej sekcji nie ma; gdy ulubionych nie ma albo pobranie się nie uda, sekcja kolekcji znika. Dashboard (`/dashboard`) tych sekcji nie ma.

„Najnowsze przepisy” to pierwsza strona tego samego odczytu, do 16 kart, od najnowszych. Gość widzi nieusunięte publiczne. Zalogowany widzi nieusunięte publiczne oraz własne. Siatka ma cztery kolumny na szerokim ekranie, trzy do 1024 px, dwie do 768 px i jedną do 480 px. Ładowanie to szkielety, błąd to komunikat i „Spróbuj ponownie”. Karty prowadzą do `/explore/recipes/…`; własny niepubliczny przepis otwiera się tam autorowi.

Serduszko „Ulubiony przepis” i „Chcę wypróbować” są osobne (PS-95). Przepis może leżeć w nieulubionej kolekcji i w planie posiłków. Danie z kilkoma wersjami to jedna grupa wariantów; zgrupowane listy pokazują jedną kartę, najpierw wersję domyślną. Ten sam tytuł u dwóch autorów to dwa dania. Cudzy przepis oznaczony jako udostępniony nie wchodzi do odczytu strony głównej.

## Zakres

1. Sekcja „Wypróbuj” na stronie głównej, między ulubionymi kolekcjami a „Najnowszymi przepisami”, dla gościa i każdej zalogowanej roli.
2. Do ośmiu losowych kart z puli w regułach. Mniej niż osiem: tyle, ile zostało. Zero: sekcji nie ma.
3. Pominięcie dań z kart „Najnowszych” oraz, u zalogowanego, serduszka i przepisów z kolekcji. Jeden zestaw na otwarcie strony.
4. Ładowanie, błąd i wejście w przepis jak przy kartach strony głównej. Testy jednostkowe sekcji i reguł losowania.

## Poza zakresem

- Filtr diety, „zobacz więcej” oraz zmiana treści albo wyglądu „Najnowszych przepisów”.
- Osobne akcje na karcie poza wejściem w przepis, przycisk „losuj ponownie” i zapamiętywanie zestawu.
- Udostępnianie przepisu innym osobom po linku. Hero, wyszukiwarka, blok Premium i dashboard.

## Zależności

Miejsce względem ulubionych kolekcji (PS-128): ich brak albo błąd nie warunkuje „Wypróbuj”. Flagi (PS-95), członkostwo w kolekcjach, grupy wariantów (PS-108, PS-111) i istniejące „Najnowsze przepisy”.

## Reguły

- **R1. Miejsce.** Strona główna, między „Moje ulubione kolekcje” a „Najnowsze przepisy”. Bez ulubionych kolekcji albo po błędzie ich pobrania „Wypróbuj” zostaje nad „Najnowszymi”. Gość nie ma sekcji kolekcji. Hero, wyszukiwarka i blok Premium zostają. Dashboard sekcji nie dostaje. „Najnowsze” nie zmieniają treści ani siatki; „Wypróbuj” czyta tylko, które karty one pokazały.
- **R2. Kto.** Gość, Free, Premium i administrator. Tytuł: „Wypróbuj”.
- **R3. Liczba i siatka.** Do 8 kart. Cztery kolumny jak „Najnowsze”: dwa rzędy po cztery. Węższy ekran: ta sama siatka co „Najnowsze”, nadal do 8 kart. Mniej kart: bez pustych miejsc.
- **R4. Pula gościa.** Nieusunięte publiczne, bez wykluczeń osobistych, minus dania z kart „Najnowszych” (do 16 najnowszych publicznych).
- **R5. Pula zalogowanego.** Nieusunięte publiczne, także cudze, oraz nieusunięte własne: prywatne, publiczne i udostępnione. Administrator nie dostaje cudzych prywatnych. Cudze udostępnione nie wchodzą. Dodatkowo wypadają dania z kart „Najnowszych” (do 16 kart: publiczne i własne, od najnowszych). Własny przepis spoza tej szesnastki zostaje, o ile nie ma serduszka i nie leży w kolekcji.
- **R6. Wykluczenia.** Serduszko „Ulubiony przepis” oraz przepis w którejkolwiek kolekcji, także nieulubionej. Samo „Chcę wypróbować” nie usuwa przepisu i nie chroni go, gdy danie jest w „Najnowszych” albo w kolekcji. Sam plan posiłków przepisu nie usuwa.
- **R7. Danie.** Jedna grupa wariantów to jedno danie. Ten sam tytuł u dwóch autorów to dwa dania. Wersja ulubiona, w kolekcji albo na karcie w „Najnowszych” usuwa całą grupę. W ósemce co najwyżej jedna karta grupy: jak na zgrupowanych listach, najpierw wersja domyślna.
- **R8. Losowanie.** Po udanym pobraniu „Najnowszych”, z pominięciem dań z pokazanych kart. W ósemce dania się nie powtarzają. Nowy zestaw przy każdym otwarciu strony. Bez zapamiętywania i bez „losuj ponownie”. Błąd „Najnowszych” bez kart: losowanie bez tego pominięcia. Ponowienie „Najnowszych”, które zwróci karty, losuje „Wypróbuj” od nowa.
- **R9. Pusto.** Zero dań: sekcji nie ma, bez pustego komunikatu. Przy co najwyżej 16 daniach publicznych gość dostaje pusty wynik i sekcja się nie pokazuje. To oczekiwany skutek.
- **R10. Ładowanie i błąd.** Szkielety, przy błędzie komunikat i „Spróbuj ponownie”, jak w „Najnowszych”. Ponowienie „Wypróbuj” losuje od nowa i pomija karty „Najnowszych”, jeśli są pokazane. Błąd „Wypróbuj” nie zmienia „Najnowszych”. Błąd kolekcji nie chowa „Wypróbuj”.
- **R11. Wejście.** Ten sam adres szczegółów co karty strony głównej. Własny niepubliczny przepis otwiera się u autora. Bez nowych akcji na karcie.

## Kryteria akceptacji

1. **Miejsce i tytuł.** *Given* w puli jest co najmniej jedno danie, *When* gość albo zalogowany otwiera stronę główną, *Then* widzi „Wypróbuj” między ulubionymi kolekcjami a „Najnowszymi”. *Given* kolekcji ulubionych nie ma albo ich pobranie się nie udało, *When* „Wypróbuj” ma co pokazać, *Then* sekcja stoi nad „Najnowszymi”. Gość nie ma sekcji kolekcji. Hero, wyszukiwarka i blok Premium zostają. Dashboard tej sekcji nie ma.
2. **Osiem kart i siatka.** *Given* w puli jest co najmniej osiem dań, *When* ekran ma cztery kolumny jak „Najnowsze”, *Then* widać osiem kart w dwóch rzędach po cztery. *Given* ekran jest węższy, *When* sekcja się pokazuje, *Then* siatka jest taka jak „Najnowsze”, nadal do ośmiu kart.
3. **Pula gościa.** *Given* gość i „Najnowsze” pokazują karty, *When* losowanie się udaje, *Then* karty to nieusunięte publiczne, bez pomijania ulubionych i kolekcji, i nie pokrywają się z kartami „Najnowszych”. W ósemce dania się nie powtarzają.
4. **Pula zalogowanego.** *Given* Free, Premium albo administrator, *When* losowanie się udaje, *Then* pula to nieusunięte publiczne, także cudze, oraz nieusunięte własne (prywatne, publiczne, udostępnione). Cudze prywatne i cudze udostępnione nie wchodzą. Dania z kart „Najnowszych” wypadły. Własny przepis spoza tej szesnastki zostaje, gdy nie ma serduszka i nie leży w kolekcji.
5. **Serduszko, kolekcja i „Chcę wypróbować”.** *Given* zalogowany ma serduszko, inne danie w kolekcji (także nieulubionej) i trzecie tylko z „Chcę wypróbować”, *When* losuje, *Then* serduszko i danie z kolekcji wypadają, a samo „Chcę wypróbować” zostaje. *Given* to trzecie danie jest w „Najnowszych” albo w kolekcji, *When* losuje, *Then* wypada.
6. **Grupa wariantów.** *Given* jedna wersja dania jest ulubiona, w kolekcji albo na karcie w „Najnowszych”, *When* losuje, *Then* całe danie wypada. *Given* żadna wersja nie wypada i danie trafia do ósemki, *When* sekcja się pokazuje, *Then* jest jedna karta grupy, najpierw wersja domyślna. *Given* dwóch autorów ma przepis o tej samej nazwie i oba spełniają pulę, *When* losowanie dobiera oba, *Then* są to dwa dania.
7. **Mało dań i zero.** *Given* zostaje od 1 do 7 dań, *When* sekcja się pokazuje, *Then* widać tyle kart, ile zostało, bez pustych miejsc. *Given* zostaje zero, *When* losowanie się kończy, *Then* sekcji nie ma. *Given* gość ma co najwyżej 16 dań publicznych i „Najnowsze” je pokazują, *When* „Wypróbuj” odejmuje te karty, *Then* sekcja się nie pokazuje. To oczekiwany skutek.
8. **Kolejność wobec „Najnowszych”.** *Given* „Najnowsze” jeszcze się ładują, *When* strona się otwiera, *Then* „Wypróbuj” czeka i pokazuje szkielety. *Given* „Najnowsze” pokazują karty, *When* „Wypróbuj” losuje, *Then* pomija dania z tych kart. *Given* „Najnowsze” kończą się błędem i nie pokazują kart, *When* „Wypróbuj” losuje, *Then* nie stosuje tego pominięcia. *Given* ponowienie „Najnowszych” zwraca karty, *When* odpowiedź wraca, *Then* „Wypróbuj” losuje od nowa i listy się nie dublują.
9. **Świeżość i plan posiłków.** *Given* użytkownik ponownie otwiera stronę główną, *When* sekcja się ładuje, *Then* dostaje nowy zestaw, bez zapamiętanego poprzedniego i bez „losuj ponownie”. *Given* przepis jest tylko w planie posiłków, *When* nie wypadł z powodu serduszka, kolekcji albo „Najnowszych”, *Then* zostaje w puli.
10. **Ładowanie i błąd.** *Given* losowanie trwa, *When* sekcja czeka, *Then* widać szkielety jak w „Najnowszych”. *Given* losowanie się nie udaje, *When* błąd wraca, *Then* widać komunikat i „Spróbuj ponownie”. *Given* użytkownik klika ponowienie, a „Najnowsze” pokazują karty, *When* nowe losowanie się udaje, *Then* znowu je pomija. Błąd „Wypróbuj” nie zmienia „Najnowszych”. Błąd kolekcji nie chowa „Wypróbuj”.
11. **Wejście w przepis.** *Given* karta jest widoczna, *When* użytkownik ją wybiera, *Then* otwiera się ten sam adres szczegółów co z kart strony głównej. *Given* karta jest własnym niepublicznym przepisem, *When* autor ją wybiera, *Then* przepis się otwiera. Na karcie nie ma nowych akcji poza wejściem w przepis.

## Przypadki brzegowe

- Osiem dań wypełnia dwa rzędy po cztery na szerokim ekranie. Dziewiąte i kolejne zostają poza sekcją, bez „zobacz więcej”. Jedna karta: sekcja jest, bez pustych miejsc.
- Usunięty przepis nie wchodzi. Kolekcja nieulubiona wyklucza tak samo jak ulubiona. Własny przepis w szesnastce „Najnowszych” wypada; spoza niej zostaje, gdy nie ma serduszka i nie leży w kolekcji.
- Dwie wersje jednego dania nie mogą obie trafić do ósemki. Przepis bez innych wersji jest jednym daniem. „Chcę wypróbować” na jednej wersji nie wyklucza grupy, dopóki ta wersja nie jest ulubiona, w kolekcji albo na karcie w „Najnowszych”.
- Błąd „Najnowszych” bez kart nie blokuje „Wypróbuj”. Udane ponowienie „Najnowszych” losuje „Wypróbuj” jeszcze raz.

## Decyzje i założenia

1. Tytuł sekcji: „Wypróbuj”.
2. Sekcja na stronie głównej między ulubionymi kolekcjami a „Najnowszymi przepisami”. Gdy ulubionych kolekcji nie ma albo nie udało się ich pobrać, „Wypróbuj” i tak zostaje nad „Najnowszymi”. Gość nie ma sekcji ulubionych kolekcji. Dashboard (`/dashboard`) sekcji nie dostaje: „Najnowsze przepisy” stoją na `/`.
3. 8 kart. Szeroki ekran: dwa rzędy po cztery, jak siatka „Najnowszych”. Węższy ekran: ta sama siatka co „Najnowsze”, nadal do 8 kart.
4. Pula zalogowanego: wszystkie nieusunięte przepisy publiczne (także cudze) oraz wszystkie nieusunięte przepisy tego użytkownika (prywatne, publiczne, udostępnione). Administrator nie dostaje cudzych prywatnych. Z tej puli wypadają dodatkowo dania, których karta jest teraz w „Najnowszych” (do 16 kart: publiczne i własne, od najnowszych). Własny przepis, który nie wpadł do tej szesnastki, zostaje w puli, o ile nie ma serduszka i nie leży w kolekcji.
5. Pula gościa: nieusunięte przepisy publiczne, bez wykluczeń osobistych, minus dania aktualnie pokazane w „Najnowszych” (do 16 najnowszych publicznych).
6. Z losowania wypadają serduszko „Ulubiony przepis” oraz przepisy w którejkolwiek kolekcji użytkownika, także nieulubionej. Oznaczenie „Chcę wypróbować” samo nie usuwa przepisu z puli. Nie chroni go też przed pominięciem, gdy danie jest właśnie w „Najnowszych” albo w kolekcji.
7. Jedno danie to jedna grupa wariantów, nie każdy przepis o tym samym tytule. Dwa przepisy różnych autorów o tej samej nazwie to dwa dania. Gdy danie ma kilka wersji, wypada w całości, jeśli którakolwiek wersja jest ulubiona, leży w kolekcji albo jest teraz na karcie w „Najnowszych”. W ósemce jest co najwyżej jedna karta tego dania. Ta karta jest tą samą reprezentacją co na zgrupowanych listach: najpierw wersja domyślna.
8. Przepisy w planie posiłków zostają w puli, o ile nie wypadły z powodu serduszka, kolekcji albo „Najnowszych”.
9. Gdy zostaje mniej niż 8, pokaż tyle, ile zostało. Gdy zero, sekcji nie ma. Przy co najwyżej 16 daniach publicznych gość zobaczy pusty wynik i sekcja się nie pokaże. To oczekiwany skutek, nie błąd.
10. „Wypróbuj” losuje po udanym pobraniu „Najnowszych” i pomija dania z kart, które ta sekcja pokazała. Gdy „Najnowsze” kończą się błędem i nie pokazują kart, „Wypróbuj” losuje bez tego pominięcia. Ponowienie „Najnowszych”, które zwróci karty, losuje „Wypróbuj” od nowa, żeby obie listy się nie dublowały.
11. Nowy zestaw przy każdym otwarciu strony głównej. Bez zapamiętywania i bez przycisku „losuj ponownie”. „Spróbuj ponownie” przy błędzie samej sekcji „Wypróbuj” losuje nowy zestaw.
12. Ładowanie i błąd jak w „Najnowszych”: szkielety, przy błędzie komunikat i ponowienie. Własny niepubliczny przepis otwiera się u autora tak jak inne karty ze strony głównej, przez ten sam adres szczegółów.
13. Poza historyjką: filtr diety, „zobacz więcej”, zmiana sekcji „Najnowsze”, osobne akcje na karcie poza wejściem w przepis. Hero, wyszukiwarka, blok Premium i dashboard zostają.
14. Cudze przepisy oznaczone jako udostępnione nie wchodzą do puli. Udostępnianie innym osobom po linku jest poza tą historyjką.

Dopowiedzenia z kodu, bez zmiany sensu powyższych punktów: strona główna to `/`, nie dashboard (2); karta grupy jest tą, którą zgrupowane listy już wybierają, najpierw wersja domyślna (7); ponowienie błędu „Wypróbuj” jest nowym losowaniem (11).

## Otwarte kwestie

Brak.

## Definition of Done

- Scenariusze 1–11 mają testy jednostkowe Vitest sekcji na stronie głównej: miejsce, siatka do ośmiu kart, brak sekcji przy zerze, szkielety, błąd z ponowieniem, wejście w przepis tym samym adresem co karty strony głównej.
- Reguły puli, wykluczeń, grupy wariantów i pominięcia kart „Najnowszych” mają testy jednostkowe tam, gdzie wykonywane jest losowanie. Gdy reguły są w Edge Function, dochodzi `deno test`.
- `ng lint` i `ng build` przechodzą. Bez testów E2E.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| 2026-12-06 | analiza | Utworzenie historyjki | Zapis po dwóch rundach pytań |
