# PS-126 — plan implementacji widoku

## Zakres

Plan rozszerza dialog składników z PS-125. Administrator może z tego samego
okna potwierdzić ponowną normalizację, obserwować status przez około 2 minuty
i ręcznie odświeżyć status po limicie albo błędzie. Lista przepisów, jej
filtry, sortowanie, paginacja i linki pozostają bez zmian.

## Pliki do zmiany i dodania

- `src/app/core/services/admin-api.service.ts` — metoda
  `refreshRecipeIngredients(id)`.
- `src/app/pages/admin/admin-recipes/admin-recipe-ingredients-dialog.component.ts/html/scss`
  — akcja, potwierdzenie, polling i komunikaty.
- `src/app/pages/admin/admin-recipes/admin-recipe-ingredients-dialog.component.spec.ts`
  — testy Vitest dialogu i stanów.
- `shared/contracts/types.ts` — użycie DTO odpowiedzi uruchomienia, jeśli nie
  zostało dodane w planie API.

Nie zmieniać strony tabeli poza ewentualnym zachowaniem istniejącego focusu
po zamknięciu dialogu.

## Model i zachowanie

Dialog zachowuje obecne sygnały `loading`, `error` i `response`, a dodaje:

- `confirmationOpen`,
- `refreshing`,
- `polling`,
- `timeoutReached`,
- `actionMessage` i `actionError`,
- referencję/identyfikator bieżącego pollingu oraz token żądania.

Po udanym odczycie wyliczyć `hasNormalizableItems`: istnieje element
`type: 'item'`, którego `content.trim()` nie jest pusty. Przycisk
„Normalizuj ponownie” jest aktywny wyłącznie dla `READY` albo `FAILED` i
`hasNormalizableItems`; przy `PENDING` pozostaje nieaktywny z tekstem
„Normalizacja już trwa.”, a bez pozycji item z tekstem „Brak składników do
normalizacji.”. Przy błędzie odczytu akcja nie jest renderowana.

Kliknięcie aktywnej akcji otwiera inline panel potwierdzenia w tym samym
dialogu. Panel zawiera dokładny tekst „Ponowna normalizacja zastąpi obecne
nazwy. Kontynuować?” oraz „Normalizuj ponownie” i „Anuluj”. Nie wywoływać API
przed potwierdzeniem. Anulowanie i Escape zamykają tylko panel, przywracają
fokus na przycisk i nie zmieniają odpowiedzi.

Po potwierdzeniu:

1. wyłączyć akcję i ustawić stan lokalny `PENDING`, ukrywając stare nazwy;
2. wywołać `POST admin/recipes/{id}/ingredients/normalize`;
3. przy sukcesie pokazać „Normalizacja w toku.” i uruchomić polling;
4. przy błędzie przywrócić poprzednią odpowiedź, zatrzymać polling i pokazać
   „Nie udało się uruchomić normalizacji.” oraz „Spróbuj ponownie”.

Polling korzysta z istniejącego `getRecipeIngredients(id)`, nie odczytuje
bezpośrednio tabeli i nie odświeża listy `/admin/recipes`. Odpytywać co około
5 sekund, maksymalnie przez 2 minuty od udanego uruchomienia. Zatrzymać przy
`READY`, `FAILED`, zamknięciu dialogu, zmianie ID lub błędzie. Odpowiedź z
niepasującym `recipe_id` albo niepoprawnym DTO traktować jak błąd odczytu.
Poprzednią treść zachować do nadejścia poprawnego wyniku.

Po `READY` pokazać nowe listy i „Normalizacja zakończona.”; po `FAILED`
ukryć nazwy, pokazać „Normalizacja nie powiodła się.” i ponownie udostępnić
akcję. Po limicie, gdy nadal `PENDING`, zatrzymać polling i pokazać
„Normalizacja trwa dłużej niż zwykle.” oraz „Odśwież”. Błąd pollingu pokazuje
„Nie udało się odświeżyć statusu.” i „Odśwież”, zachowując poprzednią treść.
„Odśwież” wykonuje pojedynczy GET; dla `PENDING` nie wznawia samoczynnego
pollingu, a dla `READY`/`FAILED` kończy oczekiwanie i aktualizuje widok.

Do zatrzymywania timerów użyć `takeUntilDestroyed` oraz osobnego tokenu
żądań/switchowania, aby zamknięcie, ponowne otwarcie lub szybkie kliknięcie
innego wiersza nie mogło zapisać spóźnionej odpowiedzi. Konstrukcja ma
utrzymać poprzednią udaną treść podczas kolejnego ładowania, zgodnie z
istniejącym wzorcem dialogu.

## Układ i dostępność

Panel potwierdzenia znajduje się w obrębie dialogu i nie tworzy drugiego
`MatDialog`. Przyciski akcji nie zasłaniają list. Zachować breakpoint 960 px:
sekcje obok siebie powyżej granicy, poniżej pełna szerokość i układ pionowy.
Komunikaty uruchomienia, pollingu, wyniku, limitu i błędów mają
`aria-live="polite"`; przyciski mają etykiety zależne od nazwy przepisu i
wariantu. Po otwarciu potwierdzenia fokus przechodzi do panelu/akcji
potwierdzenia, po anulowaniu lub Escape wraca na „Normalizuj ponownie”.
Stan przycisku i komunikaty muszą być dostępne z klawiatury oraz dla czytnika.

## Pokrycie scenariuszy i testy Vitest

- Scenariusz 1: aktywna akcja dla `READY`/`FAILED` z niepustym itemem,
  nieaktywność dla `PENDING`, samych nagłówków i pustych po trimie.
- Scenariusz 2: inline confirmation, dokładny tekst, brak POST przed
  potwierdzeniem, anulowanie/Escape i powrót fokusu.
- Scenariusz 3: metoda serwisu używa dokładnego endpointu POST; po sukcesie
  status lokalny to `PENDING`, stare nazwy są ukryte, akcja zablokowana.
- Scenariusze 4–5: kontrolowany timer/observables sprawdzają polling co około
  5 sekund, przejście do `READY`/`FAILED`, nowe nazwy, komunikaty i stop.
- Scenariusz 6: fake timers sprawdzają limit około 2 minut, zatrzymanie i
  jednorazowe „Odśwież” dla `PENDING`/`READY`/`FAILED`.
- Scenariusz 7: zamknięcie dialogu anuluje polling; ponowne otwarcie wykonuje
  jeden GET i nie uruchamia automatycznego oczekiwania dla `PENDING`.
- Scenariusze 8–10: testy błędu POST/GET, retry, zachowania poprzedniej treści,
  niepoprawnego `recipe_id`, ignorowania spóźnionej odpowiedzi i braku
  duplikatów żądań.
- Scenariusz 11: test dialogu pokazuje komunikat odmowy jako błąd uruchomienia,
  bez zmiany poprzedniego DTO.
- Scenariusz 12: test istniejącej strony potwierdza brak reloadu listy,
  filtrów/sortowania/paginacji i brak zmian w endpointach właściciela.
- Scenariusz 13: test DOM/ARIA i stylów potwierdza focus, `aria-live`,
  breakpoint 960 px, kolejność sekcji i brak overflow akcji.

Używać Vitest, TestBed, `NoopAnimationsModule` i kontrolowanych odpowiedzi;
dla czasu użyć fake timers. Nie dodawać E2E. Po implementacji uruchomić
testy zmienionych komponentów/serwisu, `ng lint` i `ng build`.

## Założenia

1. Status po potwierdzeniu jest optymistycznie ustawiany na `PENDING`, ale
   poprzedni DTO zachowuje się jako snapshot do przywrócenia po błędzie POST.
2. Polling rozpoczyna się dopiero po udanym POST, nie po samym otwarciu dialogu
   ani po ponownym otwarciu dla przepisu już będącego w `PENDING`.
3. Ręczne „Odśwież” po limicie lub błędzie jest pojedynczym odczytem; gdy
   zwróci `PENDING`, nie uruchamia kolejnego automatycznego limitu.
4. Odpowiedź `FAILED` może ponownie aktywować akcję, jeżeli nadal ma niepuste
   pozycje item; brak itemów zawsze wygrywa i blokuje akcję.
5. Polling nie jest stanem globalnym: zamknięcie dialogu kończy oczekiwanie,
   zadanie backendowe działa dalej, a następne otwarcie pokazuje tylko bieżący
   odczyt i ręczne „Odśwież”.
6. Komunikaty są po polsku i używają istniejących mechanizmów błędów serwisu;
   UI nie pokazuje `job_id`, `RETRY` ani szczegółów technicznych kolejki.

## Czynności ręczne

1. Otworzyć składniki przepisu `READY`, potwierdzić i sprawdzić ukrycie starych
   nazw oraz komunikat `PENDING`.
2. Zweryfikować automatyczne przejście `PENDING` → `READY` i `FAILED`, limit
   czasu z przyciskiem „Odśwież”, pojedyncze odświeżenie oraz ponowienie.
3. Sprawdzić anulowanie/Escape, focus, błąd uruchomienia, błąd odczytu,
   przepis bez pozycji `item` i szerokość poniżej 960 px.
4. Status ręcznej weryfikacji oznaczyć jako `PASS`, `FAIL`, `NIE_WYKONANO` albo
   `WYMAGA_WERYFIKACJI`.

## Aktualizacja (2026-12-04): akcja aktywna także przy PENDING

Zastępuje zapisy o nieaktywności przy `PENDING` (sekcje powyżej). `canNormalize`
dopuszcza `PENDING` (nadal wymaga pozycji `item` i braku błędu/odświeżania);
etykieta przycisku to zawsze „Normalizuj ponownie” lub „Brak składników do
normalizacji.”; panel potwierdzenia przy `PENDING` ma tekst „Normalizacja już
trwa. Uruchomienie jej od nowa zastąpi bieżące zadanie. Kontynuować?”. Testy:
aktywny przycisk i tekst potwierdzenia dla `PENDING`; blokada bez `item`.
