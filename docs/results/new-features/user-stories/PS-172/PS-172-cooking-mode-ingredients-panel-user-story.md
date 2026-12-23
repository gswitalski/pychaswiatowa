# PS-172: Składniki w trybie gotowania

Źródło: [PS-172 — „Składniki w trybie gotowania”](https://gswitalski.atlassian.net/browse/PS-172).

Slug: `cooking-mode-ingredients-panel`.

## Cel

Jako osoba w trybie gotowania chcę widzieć pełną listę składników przepisu, aby nie wracać do szczegółów po ilość i nazwę składnika.

## Zakres

W zakresie:

- Pełna lista składników bieżącego wariantu otwartego w PS-171: nagłówki i pozycje jak na szczegółach.
- Od 769 px lista obok kroku, zawsze widoczna, bez zwijania. Składniki po lewej, krok po prawej.
- Poniżej 769 px rozwijana sekcja, domyślnie zwinięta, pod bieżącym krokiem i nad wskazówkami.
- Rozwinięta lista na telefonie zostaje otwarta przy Wstecz i Dalej, dopóki użytkownik jej nie zwinie albo nie wyjdzie z trybu.
- Pusty stan „Brak elementów” w miejscu listy, ten sam co na szczegółach.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Przeliczanie porcji, zmiana składników, odznaczanie pozycji.
- Timery, utrzymanie ekranu, zapis lokalny, pasek na szczegółach.
- Liczba porcji, zdjęcie, opis, czasy i ostrzeżenie dietetyczne w trybie.
- Wejście z planu, listy zakupów i książek. Praca bez sieci.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności i RLS.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171 (Gotowe): tryb na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z `GET /recipes/{id}` albo `GET /explore/recipes/{id}` z `record_visit=false`. Ekran: nagłówek, jeden krok, wskazówki, Wstecz/Dalej. Wskazówki zwijają się przy zmianie kroku. Składniki są dziś poza tym ekranem.
- Szczegóły rysują składniki przez `pych-recipe-content-list`: nagłówki, pozycje, pusty stan „Brak elementów”. Dwie kolumny składniki/kroki od 769 px (`max-width: 768px` składa układ).
- DTO szczegółów ma `ingredients` jako listę `{ type: 'header' | 'item', content }`. Formularz i zapis wymagają składników; pusta lista jest rzadka, ale możliwa.
- PS-116: RLS na `recipes` — zalogowany czyta nieusunięty własny albo `PUBLIC`; gość tabeli nie czyta. `SHARED` działa jak prywatny.

Zależność: PS-171. Ta historyjka nie blokuje PS-173.

## Kryteria akceptacji (Given–When–Then)

1. **Szeroki ekran.** *Given* otwarty tryb na szerokości ≥ 769 px, *When* użytkownik patrzy na układ, *Then* widzi bieżący krok i pełną listę składników obok: składniki po lewej, krok po prawej. Lista nie ma zwijania.
2. **Telefon przy otwarciu.** *Given* otwarty tryb na szerokości < 769 px, *When* tryb się otwiera, *Then* sekcja składników jest zwinięta i stoi pod bieżącym krokiem oraz nad wskazówkami. Duży tekst kroku zostaje pierwszy.
3. **Rozwinięcie na telefonie.** *Given* zwinięta sekcja na telefonie, *When* użytkownik ją rozwija, *Then* widzi pełną listę składników tego wariantu, w tym nagłówki sekcji składników. Rozwinięcie nie zwija wskazówek.
4. **Pusta lista.** *Given* przepis z pustą listą składników, *When* tryb jest otwarty, *Then* w miejscu listy widać „Brak elementów”. Na telefonie sekcja składników nadal jest, żeby dało się ten stan zobaczyć.
5. **Zmiana kroku na telefonie.** *Given* rozwinięta lista na telefonie, *When* użytkownik używa Wstecz albo Dalej na ekranie albo systemowego albo przeglądarkowego Wstecz albo Dalej, *Then* lista zostaje otwarta, dopóki jej nie zwinie albo nie wyjdzie z trybu. Wskazówki nadal zwijają się przy zmianie kroku, jak w PS-171.
6. **Ponowne wejście.** *Given* rozwinięta sekcja na telefonie, *When* użytkownik wychodzi z trybu, odświeża kartę albo ponownie otwiera „Gotuj”, *Then* nowa sesja startuje ze zwiniętą sekcją. Zapamiętanie rozwinięcia między sesjami nie jest wymagane.
7. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* otwiera tryb, *Then* widzi te same składniki wariantu co na szczegółach, bez osobnego logowania w trybie. Rola nie zmienia listy.

## Przypadki brzegowe

- Zmiana szerokości okna w trakcie trybu przełącza układ obok / sekcja rozwijana. W tej samej sesji powrót z szerokiego ekranu na telefon przywraca ostatni stan zwinięcia z telefonu.
- Składniki należą do wariantu otwartego w PS-171, z tym samym `?variant=` co tryb.
- Lista z samymi nagłówkami pokazuje te nagłówki, tak jak szczegóły. Pusty stan dotyczy pustej tablicy.
- Gdy na telefonie nie ma wskazówek, składniki stoją pod krokiem i nad Wstecz/Dalej.
- Składniki i wskazówki otwierają się niezależnie; obie sekcje mogą być rozwinięte naraz.
- Długa rozwinięta lista wydłuża stronę. Użytkownik przewija tryb do wskazówek i przycisków kroków. Przyciski nie są przyklejane do dołu ekranu w tej historyjce.
- Stany ładowania, błędu, braku kroków `item` i wyjścia zostają jak w PS-171. Składniki pojawiają się dopiero na udanym ekranie trybu.
- Brak dostępu, gość z `/recipes/…` i zły albo usunięty wariant zostają jak w PS-171; lista należy do wariantu, który faktycznie się wczytał.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Na telefonie sekcja składników stoi pod krokiem i nad wskazówkami: duży tekst kroku zostaje pierwszy, a składniki otwiera się niżej na tej samej stronie.
2. Rozwinięta lista zostaje otwarta przy Wstecz i Dalej, dopóki użytkownik jej nie zwinie albo nie wyjdzie z trybu.

Runda 2: `BRAK_PYTAŃ`.

Decyzje z epiku i z Jiry:

- Pełna lista składników, obok na szerokim ekranie, rozwijana na telefonie, bez przeliczania porcji.
- Gość na publicznym przepisie ma ten sam tryb co zalogowany.

Założenia z analizy historyjki, włączone do zakresu:

- Próg 769 px jest ten sam co dwie kolumny na szczegółach.
- Na telefonie po zwinięciu i ponownym rozwinięciu lista zostaje ta sama.
- Dostęp, trasy i odczyt zostają jak w PS-171. Nowe tabele, migracje, RLS i kontrakty nie są potrzebne.
- Lista to surowe `ingredients` wariantu, bez znormalizowanych składników z listy zakupów.
- Od 769 px lista jest zawsze widoczna; decyzje o zwijaniu dotyczą tylko szerokości poniżej 769 px.
- Liczba porcji i ostrzeżenie dietetyczne zostają poza trybem, jak w PS-171. Ilości zostają takie, jak zapisano w liniach składników.
- Dokładny napis zwiniętej sekcji, rozmiar tekstu kroku przy dwóch kolumnach i przewijanie długiej listy zostają planowi widoków.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Napis zwiniętej sekcji, układ dwóch kolumn i przewijanie długiej listy zostają planowi widoków.

## Definition of Done

- Kryteria 1–7 spełnione. W przeglądarce sprawdzono listę obok kroku na szerokości 1280, zwinięcie i rozwinięcie na 375, miejsce sekcji pod krokiem i nad wskazówkami, utrzymanie rozwinięcia przy zmianie kroku, pusty stan, nagłówki sekcji, zmianę szerokości oraz ponowne wejście ze zwiniętą sekcją. Sprawdzono też gościa na publicznym przepisie i zalogowanego na obu trasach trybu.
- Testy Vitest obejmują listę składników wariantu z nagłówkami, układ od 769 px, zwinięcie przy otwarciu poniżej 769 px, rozwinięcie pełnej listy, pusty stan „Brak elementów”, miejsce pod krokiem i nad wskazówkami, utrzymanie rozwinięcia przy Wstecz/Dalej, zwinięcie wskazówek przy zmianie kroku oraz zwinięcie przy ponownym wejściu.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
