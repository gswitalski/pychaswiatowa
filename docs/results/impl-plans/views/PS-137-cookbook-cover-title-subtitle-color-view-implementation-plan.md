# PS-137 — plan implementacji widoków

## Zakres zmian

Rozszerzyć istniejący ekran `/admin/cookbooks/:id`, dialog nowej/edycji
książki oraz `AdminApiService`. Nie zmieniać tabeli `/admin/cookbooks`,
publicznej strony, akcji okładki ani miniaturek. Zachować guard
`adminRoleMatchGuard`, stany ładowania/błędu i tytuł karty „PychaŚwiatowa”.

## Kontrakt klienta

Po rozszerzeniu DTO użyć `subtitle` i `title_color` w modelu listy i szczegółu.
Dodać do serwisu metodę `updateCookbookTitleColor(id, { title_color })`
wywołującą `PATCH admin/cookbooks/{id}/title-color`. Istniejące metody create
i update wysyłają podtytuł; create korzysta z domyślnego koloru, a update nie
wysyła koloru, więc edycja formularza nie może go zmienić. Dialog pobiera
zapisany podtytuł, a kolor pozostaje poza dialogiem.

## Dialog książki

W `AdminCookbookDialogComponent`:

- dodać jednoliniowy `FormControl<string> subtitle` między tytułem a opisem;
- użyć `maxlength="150"` i walidatora długości;
- przy inicjalizacji edycji wczytać podtytuł, a brak wartości traktować jako
  pusty tekst;
- w `save()` obciąć brzegi podtytułu, biały znak zamienić na `''`, wysłać
  go razem z dotychczasowymi polami i nie dodawać próbnika koloru;
- pokazać label „Podtytuł (opcjonalny)”, podpowiedź „Tekst pojawia się na
  okładce pod tytułem.” oraz błąd „Podtytuł może mieć najwyżej 150 znaków.”;
- po zapisie nadal blokować drugie wysłanie i zachować dotychczasowe
  komunikaty konfliktu tytułu oraz ogólnego błędu.

Lista książek nadal nie renderuje kolumny podtytułu ani koloru. Po edycji
otrzymuje jednak pełny DTO, żeby kolejne otwarcie dialogu nie zgubiło danych.

## Strona szczegółu i karta

W `AdminCookbookDetailPageComponent` dodać sygnał stanu zapisu koloru,
wartość poprzedniego koloru i metodę obsługującą zatwierdzenie próbnika:

- próbnik „Kolor tytułu i podtytułu” renderować dopiero dla `pageState() ===
  'ready'`, bez względu na liczbę przepisów, nad listą;
- użyć kontrolki Angular Material/HTML color input ograniczonej do
  `#RRGGBB`; zatwierdzenie wykonuje zapis bez osobnego przycisku;
- podczas zapisu wyłączyć próbnik i ignorować kolejne zatwierdzenia;
- sukces ustawia kolor z odpowiedzi, odświeża dane karty i pokazuje nowy kolor;
- błąd przywraca poprzedni kolor i pokazuje „Nie udało się zapisać koloru.”;
  401 kieruje do logowania z return URL, 403 do `/forbidden`;
- nie renderować próbnika w stanie loading, not-found ani error.

Przebudować nagłówek:

- jeśli obraz okładki ładuje się poprawnie albo wystąpi jego błąd, pokazać
  kartę proporcji 3:4, szerokości 240–280 px, z tytułem na dole oraz
  podtytułem tylko gdy niepusty;
- tytuł wizualnie transformować do wielkich liter, ograniczyć do trzech
  linii; podtytuł zachować w pisowni formularza, ograniczyć do dwóch linii;
  długie ciągi bez spacji również muszą się łamać/ucinać w limicie;
- oba napisy wyśrodkować, nadać kolor przez bezpieczny styl CSS z
  `title_color`, bez przyciemnienia i cienia; tytuł pogrubić, podtytuł
  pozostawić zwykły;
- dla błędu pliku użyć dekoracyjnej ikony `restaurant_menu`; karta nadal ma
  nagłówek tekstowy dla czytnika;
- przy braku okładki nie tworzyć pustej ramki ani karty, zachować dotychczasowy
  nagłówek w pisowni formularza; zapisany podtytuł nie pojawia się w nagłówku,
  ale pozostaje w danych;
- obok karty zachować flagi, opis i „Dodaj przepisy do książki”. Poniżej
  960 px karta ma być nad resztą nagłówka; lista, akcje i miniatury zostają
  bez zmian.

## Scenariusze GWT i testy

Testy komponentów Vitest uzupełnić o:

1. **Karta (GWT 1):** Given okładka, tytuł, podtytuł i kolor, When ekran jest
   gotowy, Then karta ma właściwy układ, wielkie litery tytułu, mniejszy
   podtytuł, wspólny kolor, a opis i akcje są obok.
2. **Próbnik (GWT 2):** Given gotowy ekran z pustym lub pełnym spisem, When
   zatwierdzenie koloru, Then wysyła się jedno żądanie, kontrolka jest
   nieaktywna podczas zapisu, karta/próbnik pokazują sukces, a pozostałe
   metadane nie zmieniają się.
3. **Błąd koloru (GWT 3):** Given poprzedni kolor, When API odrzuca zapis lub
   wartość jest niepoprawna, Then poprzedni kolor zostaje, pojawia się
   komunikat i drugie zatwierdzenie w trakcie nie wysyła żądania; 401/403 mają
   dotychczasową nawigację.
4. **Brak okładki (GWT 4):** Given brak pliku okładki, When ekran jest gotowy,
   Then jest dotychczasowy nagłówek bez ramki i podtytułu, a zapisany kolor
   działa w próbniku i zostanie użyty po pojawieniu się karty.
5. **Błąd pliku (GWT 5):** Given ścieżka okładki, której obraz nie ładuje się,
   When wystąpi error, Then pojawia się karta z ikoną menu, tytułem i
   podtytułem w wybranym kolorze.
6. **Długość (GWT 6):** Given długie teksty, When karta jest renderowana, Then
   tytuł mieści się w trzech, podtytuł w dwóch liniach, także bez spacji;
   pusty podtytuł nie tworzy pustej linii.
7. **Pole (GWT 7):** Given dialog create/edit, When użytkownik zapisuje dane,
   Then pole jest między tytułem a opisem, trimuje wartość, biały znak czyści,
   limit 150 blokuje zapis i pokazuje dokładny komunikat; konflikt i inny
   błąd zachowują dotychczasowe komunikaty.
8. **Dane i niezależność (GWT 8):** Given zapisany podtytuł/kolor, When
   szczegół, dialog, zapis formularza, zapis koloru i zmiana flagi, Then
   podtytuł jest dostępny w edycji, kolor i okładka nie są nadpisywane,
   lista nie ma nowych kolumn, a karta pokazuje dane po ponownym wczytaniu.
9. **Pisownia (GWT 9):** Given tytuł z małymi literami, When renderowanie,
   Then tylko napis na karcie jest wielkimi literami; bez okładki i w tabeli
   pozostaje pisownia formularza.
10. **Dostęp/stany (GWT 10):** Given gość, user/premium lub loading/not-found/
    error, When wejście albo render, Then guard/nawigacja pozostają bez zmian,
    a próbnik i karta nie pojawiają się w niedozwolonym stanie.

Dodać asercje DOM dla etykiet, podpowiedzi, `aria-live`, disabled podczas
zapisu, stylu koloru i responsywności. Nie pisać testów E2E.

## Weryfikacja ręczna

Po implementacji przejść `/admin/cookbooks/:id` jako administrator dla
scenariuszy 1–8, sprawdzić tabelę bez nowych kolumn oraz odmowę wejścia dla
gościa. Powtórzyć widok przy szerokości 375 px i sprawdzić kartę nad resztą
nagłówka. Uruchomić `ng lint`, `ng build` oraz Vitest dla zmienionych
komponentów/serwisu.
