# PS-150 — plan implementacji widoków

## Zakres

Rozszerzyć istniejący ekran `/admin/recipes` o akcję „Wejścia” przy każdym
wierszu. Akcja otwiera dziennik tego przepisu i wszystkich jego wariantów na
tym samym widoku, bez nowej trasy i pozycji menu. Zapis wejść na ekranach
`/recipes/:id-:slug` i `/explore/recipes/:id-:slug` realizuje API po udanym
odczycie; widoki nie wysyłają osobnego zdarzenia i nie pokazują komunikatu o
zapisie.

## Pliki i komponenty

- `src/app/core/services/admin-api.service.ts` — metoda
  `getRecipeVisits(recipeId, query)` wywołująca plan API przez GET.
- `shared/contracts/types.ts` — użyć DTO z planu API.
- `src/app/pages/admin/admin-recipes/admin-recipes.models.ts` — akcja wiersza,
  dane dialogu i stan dziennika.
- `admin-recipes-page.component.ts` — otwieranie jednego dialogu, przekazanie
  `row.id`, zamknięcie poprzedniego okna i zwrot fokusu.
- `admin-recipes-table.component.ts/html/scss` — przycisk „Wejścia”, etykieta
  ARIA, układ akcji i ewentualne przewijanie poziome.
- Nowy standalone
  `src/app/pages/admin/admin-recipes/admin-recipe-visits-dialog.component.ts`
  wraz z `.html`, `.scss` i `.spec.ts` — odczyt, stany oraz paginacja.
- Odpowiadające `admin-api.service.spec.ts`,
  `admin-recipes-page.component.spec.ts` i
  `admin-recipes-table.component.spec.ts` — testy Vitest.

Nie zmieniać routingu, nawigacji admina, tabeli publicznej poza nową akcją,
ekranów szczegółów ani istniejących filtrów/sortowania listy.

## Serwis i przepływ dialogu

`AdminApiService.getRecipeVisits` buduje `admin/recipes/{id}/visits` z
`page` i `page_size`, propaguje statusy 401/403/404/500 tak jak pozostałe
metody. Nie wykonywać bezpośrednich odczytów Supabase w komponentach.

Kliknięcie „Wejścia” zatrzymuje domyślną akcję i propagację, otwiera dialog
z `recipeId`, nazwą oraz etykietą wiersza. Przed otwarciem kolejnego zamknąć
poprzedni; po zamknięciu przywrócić fokus do właściwego przycisku. Dialog nie
zmienia filtrów, sortowania ani strony głównej listy. Escape i przycisk
zamknięcia działają przez standardowy `MatDialog`.

Dialog używa standalone, `OnPush`, sygnałów i `input()`/`output()` tylko tam,
gdzie są potrzebne. Przy otwarciu ładuje stronę 1 z rozmiarem 25. Zmiana
paginatora pobiera wybraną stronę, zachowując poprzednią treść podczas
odświeżania. Odpowiedź starsza niż ostatnie żądanie nie może nadpisać stanu.

## Tabela dziennika i stany

Nagłówek dialogu: „Wejścia: {nazwa przepisu}”. Kolumny:

1. `Wariant` — `variant_name` albo „Wariant usunięty”;
2. `Osoba` — „Gość”, aktualna nazwa użytkownika z e-mailem pomocniczo albo
   „Konto usunięte”;
3. `Data i godzina` — `pl-PL`, data i krótka godzina, z bezpiecznym fallbackiem
   dla niepoprawnego ISO.

Stan ładowania pokazuje spinner i tekst „Ładowanie wejść…”. Pusta historia
pokazuje „Brak wejść dla tego przepisu.”. Błąd odczytu pokazuje komunikat
„Nie udało się pobrać wejść.” oraz „Spróbuj ponownie”; nie używać pustego
stanu jako fallbacku błędu. Przy błędzie 401/403 zamknąć lub przekierować
zgodnie z istniejącym wzorcem panelu, bez renderowania danych. 404 pokazuje
komunikat, że przepis nie jest już publiczny.

Paginacja Material pozostaje w dialogu i używa `totalItems`, `pageSize`,
`currentPage`; na stronie 25/50/100 zgodnie z API. Sortowanie pochodzi
wyłącznie z API, więc UI nie dodaje sort headera. Dialog powinien mieć
`aria-labelledby`, `aria-live` dla loading/error/empty oraz czytelne etykiety
przycisków.

Od 960 px tabela dziennika może mieć trzy kolumny obok siebie; poniżej 960 px
dialog układa dane w czytelne wiersze lub pozwala na poziomy scroll, bez
ukrywania osoby, wariantu i daty. Użyć tokenów `--mat-sys-*`, zachować
widoczny focus i istniejące wzorce responsywnej tabeli admina. Na szerokości
375 px nie dodawać osobnej trasy ani nowych elementów nawigacji.

## Pokrycie GWT i testy Vitest

- Scenariusze 1–2: testy istniejących komponentów szczegółów pozostają
  zabezpieczeniem, że widok nie wysyła dodatkowego logowania; test serwisów
  admina sprawdza poprawne wywołanie GET dziennika.
- Scenariusz 3: test tabeli potwierdza brak „Wejścia” poza wierszem listy
  publicznej i zachowanie istniejących akcji.
- Scenariusz 4: test dialogu sprawdza, że błąd zapisu nie tworzy stanu ani
  komunikatu po stronie UI; błąd odczytu ma osobny retry.
- Scenariusz 5: test tabeli i dialogu obejmuje przycisk, wszystkie warianty,
  kolejność z API, pustkę, błąd i paginację.
- Scenariusz 6: test renderuje aktualną nazwę, e-mail, „Gość”, „Konto
  usunięte” oraz „Wariant usunięty”, bez dodatkowych identyfikatorów gościa.
- Scenariusz 7: test potwierdza brak przycisku dla przepisu schodzącego z
  listy oraz brak osobnej pozycji menu.
- Scenariusz 8: test routingu/strony zachowuje dotychczasowe 401/403 panelu;
  test dialogu nie udostępnia danych po błędzie autoryzacji.

Testy metody `AdminApiService` zamockują dokładny endpoint, query string,
GET, sukces, 401/403, 404, błąd 500 i pustą odpowiedź. Testy komponentów użyją
Vitest, TestBed, `NoopAnimationsModule` i kontrolowanych Observable. Uruchomić
odpowiednie testy Vitest, lint i `npm run build`; bez Playwright i `e2e/**`.

## Czynności ręczne

Szczegółowe czynności ręczne są w planie API. Po implementacji widoku należy
wykonać jego kroki na `/admin/recipes` przy szerokości 1280 px oraz, ponieważ
zmiana dotyczy układu dialogu, 375 px: otworzyć wejścia, sprawdzić loading,
pustkę, błąd z retry, warianty, etykiety osób, paginację, fokus po zamknięciu
i brak zmiany filtrów/sortowania listy. Statusy oznaczyć jako `PASS`, `FAIL`,
`NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- „Wejścia” jest akcją w każdej linii tabeli, a nie kolumną licznika; licznik
  pozostaje poza zakresem historyjki.
- Dialog jest rekomendowany zamiast trasy, bo wymaganie mówi o tym samym widoku
  listy i nie wymaga linkowalnego archiwum.
- Paginacja dziennika nie wpływa na paginację listy przepisów.
- E-mail jest informacją pomocniczą pod nazwą; dla gościa nie pokazuje się
  żaden identyfikator techniczny.
- Błąd pobrania dziennika nie jest pustką; ponowienie powtarza tylko odczyt
  dialogu. Brak danych nie wymaga realtime.

## Historia zmian wymagań

Brak zmian historyjki PS-150. Plan doprecyzowuje wyłącznie dialog,
responsywność, fokus, stany oraz sposób użycia istniejącego panelu.
