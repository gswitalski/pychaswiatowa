# PS-125 — plan implementacji widoku

## Zakres

Widok pozostaje na `/admin/recipes`. Wiersz tabeli dostaje akcję „Składniki”,
która otwiera standalone dialog tylko do odczytu i wywołuje
`GET /admin/recipes/{id}/ingredients`. Lista przepisów, filtry, sortowanie,
link „Otwórz przepis” oraz odczyt właściciela pozostają bez zmian.

## Pliki do zmiany i dodania

- `src/app/core/services/admin-api.service.ts` — metoda
  `getRecipeIngredients(id)`.
- `src/app/pages/admin/admin-recipes/admin-recipes.models.ts` — akcja wiersza
  i typ danych dialogu.
- `src/app/pages/admin/admin-recipes/admin-recipes-page.component.ts` —
  otwieranie jednego dialogu i zarządzanie przełączeniem/fokusem.
- `src/app/pages/admin/admin-recipes/admin-recipes-table.component.ts/html/scss`
  — przycisk, output, układ komórki i responsywność tabeli.
- `src/app/pages/admin/admin-recipes/admin-recipe-ingredients-dialog.component.ts/html/scss`
  — nowy dialog, stany ładowania/błędu/treści i dwie listy.
- odpowiadające pliki `*.spec.ts` — testy Vitest.

Dialog użyje `MatDialogModule`, `MatButtonModule`, `MatIconModule`,
`MatProgressSpinnerModule` i CDK/Material focus management zgodnie z obecnymi
wzorcami. Wszystkie komponenty będą standalone, `OnPush`, z sygnałami oraz
prefiksem `pych`.

## Model i zachowanie

Wiersz otrzyma `ingredientsAriaLabel` z nazwą przepisu i wariantu, gdy wariant
po trimie jest niepusty. Kliknięcie przycisku nie nawiguje do linku i emituje
identyfikator oraz trigger focusu. Strona przechowuje referencję do dialogu:
przed otwarciem kolejnego zamyka poprzedni, więc szybkie kliknięcia nie tworzą
stosów, a widoczny jest tylko ostatnio wybrany wariant. Po zamknięciu focus
wraca do przycisku, który otworzył dialog; Escape i widoczny przycisk zamykają
go bez zmiany filtrów, sortowania ani strony.

Dialog otrzymuje nazwę przepisu, opcjonalną nazwę wariantu i identyfikator.
Tytuł to `{nazwa} — {wariant}` po trimie wariantu albo sama nazwa. Po otwarciu
wywołuje metodę serwisu; retry ponawia ten sam identyfikator. Nowe ładowanie
nie czyści poprzedniej udanej treści, a odpowiedź starsza niż ostatnie żądanie
jest ignorowana. Pierwsze niepowodzenie pokazuje dokładnie
„Nie udało się wczytać składników.” i „Spróbuj ponownie”, bez list.

Mapowanie DTO:

1. lewa sekcja „W przepisie” filtruje `type: 'item'`, trimuje brzegi
   `content`, odrzuca puste wyniki, zachowuje kolejność i duplikaty;
2. prawa sekcja dla `READY` trimuje `normalized_names`, odrzuca puste,
   zachowuje kolejność i duplikaty; zero wyników pokazuje
   „Brak nazw znormalizowanych.”;
3. dla `PENDING` pokazuje „Normalizacja w toku.”, a dla `FAILED`
   „Normalizacja nie powiodła się.”;
4. obie puste listy mogą mieć własne komunikaty; błąd zastępuje obie listy.

Nie renderować ilości, jednostki, nagłówków, edycji, kopiowania, wyszukiwania
ani ponownej normalizacji. Listy mają niezależne przewijanie, bez paginacji.
Od szerokości 960 px sekcje są obok siebie w kolejności „W przepisie”,
„Nazwy znormalizowane”; poniżej 960 px dialog zajmuje szerokość ekranu, a
sekcje układają się pionowo w tej samej kolejności. Użyć tokenów
`--mat-sys-*`, widocznego focusu, `aria-labelledby`, `aria-live` dla ładowania,
statusów, pustek i błędu oraz etykiet przycisku z nazwą przepisu/wariantu.

## Pokrycie scenariuszy i testy Vitest

- Scenariusz 1: test tabeli sprawdza przycisk na każdym wierszu, kolejność za
  linkiem i zachowanie linku w nowej karcie.
- Scenariusz 2: test strony/dialogu sprawdza zakres jednego `id`, tytuł z
  wariantem po trimie i tytuł bez wariantu.
- Scenariusz 3: test dialogu sprawdza filtrowanie nagłówków, trim pozycji,
  kolejność nazw READY oraz brak ilości/jednostki.
- Scenariusz 4: test dialogu sprawdza niezależne długości list i zachowanie
  duplikatów.
- Scenariusz 5: test dialogu dla PENDING/FAILED sprawdza komunikaty i
  ukrycie starszych nazw.
- Scenariusz 6: test dialogu sprawdza oba komunikaty pustki, także równocześnie.
- Scenariusz 7: test dialogu sprawdza loading, błąd sieci, błąd niespójnego
  DTO, retry, zachowanie starej treści podczas kolejnego ładowania oraz
  ignorowanie spóźnionej odpowiedzi.
- Scenariusz 8: test strony sprawdza jedno otwarte okno przy drugim kliknięciu,
  przełączenie na ostatni wiersz, brak akcji edycji/kopiowania i zamknięcie
  przez przycisk/Escape; test stylów/DOM potwierdza breakpoint 960 px i
  niezależne przewijanie.
- Scenariusz 9: test serwisu sprawdza dokładny endpoint i metodę GET, a test
  strony potwierdza brak ponownego pobierania listy oraz zachowanie filtrów,
  sortowania i strony; test istniejącego właścicielskiego widoku pozostaje
  bez zmian.
- Scenariusz 10: test DOM sprawdza etykietę przycisku, dialog modalny,
  `aria-live`, fokus wejścia i powrót fokusu po zamknięciu.

Testy metody `AdminApiService` zamockują `SupabaseService.functions.invoke`
  dla sukcesu, błędu i pustej odpowiedzi. Testy komponentów użyją Vitest,
  TestBed, `NoopAnimationsModule` i obserwowalnych kontrolowanych odpowiedzi;
  nie dodawać E2E. Po implementacji uruchomić testy Vitest, `ng lint` i
  `ng build`.

## Założenia

1. „To samo okno” oznacza jedną aktywną instancję dialogu tego samego
   komponentu; kliknięcie innego wiersza zamyka poprzednią treść i otwiera
   ostatni wariant bez drugiego okna.
2. Tytuł i etykieta używają wartości wiersza listy, natomiast listy i status
   pochodzą wyłącznie z jednego DTO endpointu.
3. Komunikat dla nieczytelnego DTO pozostaje tym samym komunikatem błędu
   odczytu; dialog nie próbuje częściowo renderować danych.
4. Szerokość `max-width: 960px` jest granicą układu, a sam dialog na wąskim
   ekranie używa `width: 100vw` i zachowuje marginesy bez poziomego overflow.
5. Testy ręczne są opisane wyłącznie w planie API; ten plan obejmuje testy
   jednostkowe zgodnie z DoD.
