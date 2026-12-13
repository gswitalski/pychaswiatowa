# PS-151: Kolumna z liczbą wejść na liście przepisów publicznych

Źródło: [PS-151 — „dodatkoa kolumna z Liczbą wejsć na przepis”](https://gswitalski.atlassian.net/browse/PS-151).

Slug: `admin-recipe-visit-count-column`.

## Cel

Jako administrator chcę na liście przepisów publicznych widzieć, ile razy otwarto szczegóły danego wariantu, i ułożyć listę po tej liczbie, aby porównać warianty bez otwierania dziennika każdego z osobna.

## Zakres

W zakresie:

- Kolumna „Liczba wejść” na `/admin/recipes`, za kolumną „Liczba ocen”. W komórce jest liczba zapisanych wejść tego wiersza, czyli tego wariantu (`recipes.id`), od początku dziennika.
- Sortowanie tej kolumny na całej przefiltrowanej liście, w obu kierunkach, tak jak „Liczba ocen”.
- Liczba jest częścią istniejącego odczytu listy. Widzi ją tylko administrator.

Poza zakresem:

- Suma wejść całej rodziny wariantów i zrównywanie komórki z liczbą pozycji w oknie „Wejścia”.
- Okno czasowe (7 dni, 30 dni) oraz liczba różnych osób zamiast liczby wejść.
- Filtr od–do po liczbie wejść, nowa pozycja w menu, zmiana przycisku „Wejścia”.
- Liczba na stronie przepisu, u autora, na stronie głównej i na kartach „ostatnio” albo „najczęściej” otwierane.
- Odtwarzanie wyświetleń sprzed dziennika (PS-150). Zmiana tego, co jest wejściem i kto jest zapisywany.

## Zależności i stan obecny

- Lista przepisów publicznych (PS-204, filtry PS-107, kolumna „Wariant” z PS-112) jest pod `/admin/recipes`, tylko dla administratora. Wiersz to jeden nieusunięty przepis publiczny. Kolumny sortowane dziś: nazwa, autor, kategoria, data utworzenia, średnia ocena, liczba ocen. Po otwarciu strony lista jest po dacie utworzenia, od najnowszych. Przy remisie niższe ID jest wyżej. Zmiana sortowania wraca na pierwszą stronę. ID, wariant, znaczniki i akcje nie są sortowane.
- Dziennik (PS-150) zapisuje każde udane pokazanie szczegółów wariantu, bez limitu czasu: gość, zalogowany, właściciel i administrator. Odświeżenie, drugi ekran i zmiana wariantu to osobne wpisy. Przycisk „Wejścia” otwiera historię całej rodziny, więc ta historia może być dłuższa niż liczba w wierszu. Odczyt dziennika i tabeli wejść jest tylko dla roli serwisowej; gość i zwykły użytkownik listy nie dostają.
- Wejście dotyczy wariantu, który się wyświetlił. Lista, edycja, siatka książki, dialog składników, nieudane wczytanie i samo przekierowanie ze starego adresu wpisu nie tworzą.

## Kryteria akceptacji (Given–When–Then)

1. **Liczba tego wariantu.** *Given* administrator jest na liście przepisów publicznych, a wariant ma zapisane wejścia, *When* widzi wiersz tego wariantu, *Then* kolumna „Liczba wejść” pokazuje, ile wpisów dziennika ma ten wariant, od początku zapisu. Wejścia innych wariantów tej samej rodziny nie wchodzą do komórki. Brak wpisów pokazuje 0. Okno „Wejścia” może mieć więcej pozycji niż komórka.
2. **Co wchodzi do liczby.** *Given* wariant ma wejścia gościa, zalogowanego, właściciela, administratora i osoby, której konta już nie ma, oraz osobne wejścia z odświeżenia, *When* administrator czyta wiersz, *Then* każde z tych zapisanych wejść zwiększa liczbę o jeden. Wejście zapisane przy innym wariancie zwiększa wiersz tamtego wariantu.
3. **Sortowanie.** *Given* lista ma warianty o różnej liczbie wejść i aktywne filtry, *When* administrator sortuje po „Liczba wejść”, *Then* układa się cała przefiltrowana lista, nie tylko bieżąca strona, a widok wraca na pierwszą stronę. Pierwsze kliknięcie jest od najmniejszej liczby, drugie od największej. Przy tej samej liczbie niższe ID jest wyżej. Dopóki tej kolumny nie wybierze, lista zostaje po dacie utworzenia, od najnowszych. Pozostałe sortowania i filtry działają jak dotychczas. Filtra po liczbie wejść nie ma.
4. **Tylko lista administratora.** *Given* kolumna jest na liście publicznych, *When* korzysta z niej administrator, *Then* widzi ją obok dotychczasowych kolumn, a przycisk „Wejścia” zostaje. Gość i użytkownik bez roli administratora dostają dotychczasową odmowę listy. Liczba nie pojawia się na stronie przepisu ani w odczycie dla autora.
5. **Przepis schodzi z listy.** *Given* wariant ma policzone wejścia, *When* przestaje być publiczny albo zostaje miękko usunięty, *Then* znika z listy razem z komórką. Wpisy zostają w dzienniku. Publiczny wariant z tej samej rodziny nie przejmuje jego liczby.
6. **Stany listy.** *Given* lista się ładuje, jest pusta albo odczyt się nie udaje, *When* administrator patrzy na stronę, *Then* stany ładowania, pustki i błędu są takie jak dziś. Kolumna jest widoczna wtedy, gdy widoczna jest tabela. Liczba jest z chwili pobrania listy. Otwarcie przepisu w innej karcie nie zmienia komórki, dopóki lista nie zostanie pobrana ponownie. Na wąskim ekranie kolumna przewija się w poziomie razem z tabelą.

## Przypadki brzegowe

- Wiele wariantów jednej potrawy ma osobne liczby. Ta sama liczba na dwóch wierszach nie oznacza tej samej rodziny.
- Wejście właściciela na przepisie prywatnym albo udostępnionym linkiem nie tworzy wiersza na tej liście i nie dolicza się do publicznego rodzeństwa.
- Miękko usunięty wariant zostaje w oknie „Wejścia” rodziny, ale jego wpisy nie zwiększają liczby żywego wiersza.
- Bardzo duża liczba jest zwykłą liczbą całkowitą, bez skrótu i bez limitu.
- Jednoczesne nowe wejście w trakcie oglądania listy jest widoczne dopiero po następnym pobraniu listy.
- Nieudany zapis wejścia na szczegółach, tak jak dziś, nie zwiększa liczby, bo wpis nie powstaje.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Liczba dotyczy tylko wariantu z tego wiersza. Sortowanie pokazuje, który wariant jest otwierany. Liczba może być mniejsza niż liczba pozycji w oknie „Wejścia”.
2. Liczone są wszystkie zapisane wejścia, bez limitu czasu.

Runda 2: `BRAK_PYTAŃ`.

Założenia:

- Kolumna nazywa się „Liczba wejść” i stoi za „Liczba ocen”, z tym samym wyrównaniem liczbowym. Brak wejść pokazuje 0.
- Liczone jest każde zapisane udane pokazanie szczegółów, także powtórne: odświeżenie, drugi ekran szczegółów i zmiana wariantu. To liczba wejść, a nie liczba różnych osób.
- W liczbie są goście, zalogowani, właściciel i administrator, czyli wszyscy, którzy już trafiają do dziennika. Własne wejścia autora i wejścia z „Otwórz przepis” pozostają w liczbie.
- Wejść sprzed uruchomienia dziennika nie ma w danych i ta historyjka ich nie odtwarza.
- Sortowanie działa jak przy „Liczba ocen”: cała przefiltrowana lista, oba kierunki, pierwsze kliknięcie od najmniejszej wartości, drugie od największej, powrót na pierwszą stronę, a przy remisie niższe ID jest wyżej. Po otwarciu strony lista nadal jest po dacie utworzenia, od najnowszych.
- Nie dodajemy filtra od–do po liczbie wejść ani nowej pozycji w menu. Przycisk „Wejścia” zostaje. Liczba nie pojawia się na stronie przepisu, u autora ani na stronie głównej.
- Liczbę widzi tylko administrator, razem z listą. Wartość jest z chwili wczytania listy. Otwarcie przepisu w innej karcie nie zmienia komórki, dopóki lista nie zostanie pobrana ponownie.
- Przepis prywatny, udostępniony linkiem albo miękko usunięty nie ma własnego wiersza z liczbą.
- Na wąskim ekranie kolumna przewija się w poziomie razem z resztą tabeli.

## Otwarte kwestie

Brak otwartych kwestii produktowych.

## Definition of Done

- Kryteria 1–6 spełnione. W przeglądarce administrator na `/admin/recipes` widzi liczbę wiersza, zero przy braku wejść oraz sortowanie w obu kierunkach na więcej niż jednej stronie. Okno „Wejścia” może pokazać więcej pozycji niż komórka. Osoba bez roli administratora listy nie odczytuje.
- Testy Vitest obejmują komórkę z liczbą i z zerem, miejsce kolumny, zdarzenie sortowania w obu kierunkach oraz brak nowej pozycji menu i pozostawienie przycisku „Wejścia”.
- `deno test` obejmuje liczbę równą wpisom tego `recipes.id`, pominięcie wpisów innego wariantu rodziny, zero przy braku wpisów, sortowanie rosnąco i malejąco z remisem po ID oraz odmowę listy bez roli administratora.
- `npm run lint`, `npm run build` oraz lint i sprawdzenie typów zmienionych funkcji Deno przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
