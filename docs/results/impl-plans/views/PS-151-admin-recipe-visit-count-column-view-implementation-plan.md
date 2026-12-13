# PS-151 — plan implementacji widoków

## Zakres i routing

Rozszerzyć istniejącą stronę `/admin/recipes` o kolumnę „Liczba wejść”
bez nowej trasy, pozycji menu ani osobnego odczytu. Kolumna stoi bezpośrednio
za „Liczba ocen”, jest liczbowa i sortowalna. Przycisk „Wejścia” oraz dialog
PS-150 pozostają bez zmian. Widok nadal jest dostępny wyłącznie przez
istniejący guard administratora.

## Pliki i model widoku

Modyfikować:

- `src/app/core/services/admin-api.service.ts` — serializacja i typowanie
  odpowiedzi `visit_count` przez istniejący `getRecipes`.
- `src/app/pages/admin/admin-recipes/admin-recipes.models.ts` —
  `visitCount` w `AdminRecipesTableRowVm` oraz mapowanie sortowania
  `visit_count`.
- `admin-recipes-page.component.ts` — mapowanie DTO, dodanie kolumny do
  `displayedColumns`, zachowanie sortowania/paginacji/filtrów.
- `admin-recipes-table.component.ts/html/scss` — nagłówek, komórka,
  mapowanie Material Sort i ewentualne minimalne poszerzenie tabeli.
- `admin-recipes-page.component.spec.ts`,
  `admin-recipes-table.component.spec.ts` i
  `admin-api.service.spec.ts` — testy Vitest.

Kontrakty DTO są definiowane w planie API; widok nie wykonuje bezpośrednich
odczytów Supabase ani RPC.

## Przepływ danych i sortowanie

`AdminRecipesPageComponent` przekazuje `visit_count` w istniejącym query
`getRecipes`. Nie zmieniać domyślnego `sort_by=created_at`,
`sort_dir=desc`, filtrów ani korekty strony poza zakresem obecnego
mechanizmu. Po kliknięciu nagłówka:

1. pierwsze kliknięcie nowej kolumny emituje `visit_count/asc`;
2. drugie kliknięcie emituje `visit_count/desc`;
3. strona wraca na 1, zachowując `page_size` i zastosowane filtry;
4. odpowiedź API ustawia aktywny nagłówek i kierunek.

`AdminRecipesTableComponent` rozszerza mapy `COLUMN_TO_SORT_BY_MAP` i
`SORT_BY_TO_COLUMN_MAP` o `visitCount: visit_count`. Nie implementować
sortowania lokalnego: cała przefiltrowana lista jest sortowana przez API.
Przy remisie kolejność pochodzi z API.

## Renderowanie i stany

Nagłówek „Liczba wejść” należy umieścić po „Liczba ocen”, a w komórce
renderować zwykłą liczbę całkowitą `row.visitCount`, w tym `0`. Użyć tej
samej klasy wyrównania liczbowego co „Liczba ocen” oraz `mat-sort-header`.
Nie pokazywać licznika w dialogu wejść, na szczegółach przepisu, u autora ani
na innych ekranach.

Istniejące loading, empty i error pozostają bez zmian. Podczas odświeżania
widoczna tabela zachowuje poprzednie dane i opacity; po błędzie nie zastępować
wartości pustką. Przy pustej liście kolumna istnieje tylko razem z tabelą,
zgodnie z obecnym renderowaniem.

Tabela zachowuje poziomy scroll na wąskim ekranie. Zwiększyć `min-width`
tylko o szerokość nowej kolumny, bez ukrywania wartości i bez zmiany dialogu
PS-150. Utrzymać etykiety dostępności Material oraz istniejący focus.

## Testy Vitest

- Scenariusze 1–2: test mapowania strony renderuje licznik wariantu,
  `0` i wartości wszystkich zapisanych wejść otrzymane w DTO; test nie
  sumuje rodzeństwa, bo każdy wiersz ma własne `visit_count`.
- Scenariusz 3: test tabeli sprawdza miejsce kolumny po „Liczba ocen”,
  wyrównanie liczbowe, sześć dotychczasowych plus nowy nagłówek sortowania,
  emisję `visit_count/asc` i `visit_count/desc`; test strony sprawdza reset
  do pierwszej strony przy aktywnych filtrach i zachowanie `page_size`.
- Scenariusz 4: test strony/tabeli potwierdza kolumnę wyłącznie w tabeli
  admina, brak nowej pozycji menu i pozostawienie akcji „Wejścia”; istniejące
  testy 401/403 pozostają.
- Scenariusz 5: test mapowania nie pokazuje wiersza przepisu usuniętego/
  niepublicznego, a publiczne rodzeństwo zachowuje własną wartość.
- Scenariusz 6: testy zachowują loading, pustkę, błąd, retry, migawkę po
  pobraniu oraz poziomy scroll; test serwisu sprawdza obecność
  `sort_by=visit_count` w query.

Testy komponentów używają `zone.js`, `NoopAnimationsModule`, TestBed i
Vitest zgodnie z istniejącymi wzorcami. Uruchomić odpowiednie testy Vitest,
`npm run lint` i `npm run build`; bez Playwright i `e2e/**`.

## Czynności ręczne

Po implementacji przejść na `/admin/recipes` jako administrator przy
szerokości 1280 px: sprawdzić kolejność kolumn, liczniki wariantów, zero,
sortowanie rosnące/malejące, reset pierwszej strony, filtry i akcję
„Wejścia”. Przy szerokości 375 px sprawdzić poziomy scroll i widoczność
kolumny. Sprawdzić loading, pustkę, błąd z retry oraz brak kolumny dla osoby
bez uprawnienia administratora. Statusy oznaczyć jako `PASS`, `FAIL`,
`NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Model pola w UI to `visitCount`, a transport/API pozostaje `visit_count`.
- Kolumna jest renderowana przed znacznikami i akcjami, dokładnie za
  „Liczba ocen”; nie zastępuje przycisku „Wejścia”.
- Wartość jest migawką odpowiedzi listy, bez automatycznego odświeżania po
  otwarciu przepisu lub dialogu.
- Responsywność korzysta z istniejącego przewijania tabeli; nie dodawać
  alternatywnej karty ani nowego elementu nawigacji.

## Historia zmian wymagań

Brak zmian historyjki PS-151.
