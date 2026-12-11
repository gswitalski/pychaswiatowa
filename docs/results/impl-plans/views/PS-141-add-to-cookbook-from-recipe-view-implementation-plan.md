# PS-141 — plan implementacji widoków

## Cel i zakres

Dodać akcję administratora na obu istniejących stronach szczegółów przepisu
oraz współdzielony dialog wyboru książek. Nie zmieniać strony książki, kart
przepisów, kolekcji, planu ani ocen.

## Komponenty i stan

Rozszerzyć `RecipeDetailViewComponent` o input `isAdmin` i output
`addToCookbook`. Akcję renderować:

- tylko przy załadowanym wariancie `visibility === 'PUBLIC'`, nieusuniętym i
  `isAdmin === true`;
- w `ownerActions` jako ikonę `menu_book` za kolekcją/planem, przed edycją;
- w publicznym `addToCollection` jako przycisk z ikoną i napisem od 960 px,
  a poniżej 960 px jako ikonę z tooltipem/aria-label „Dodaj do książki”.

`RecipeDetailPageComponent` i `ExploreRecipeDetailPageComponent` pobierają rolę
z `AuthService.appRole()`, otwierają dialog i przekazują aktualne `recipe.id`.
Przy zmianie wariantu lub opuszczeniu strony dialog jest zamykany bez zapisu;
ID wariantu zapisany w danych dialogu nie zmienia się podczas jego otwarcia.
Po sukcesie snackbar „Dodano do książki” zostawia użytkownika na tym samym
przepisie. Przy `401` pokaż „Sesja wygasła. Zaloguj się ponownie.” i przejdź do
logowania.

Utworzyć `shared/components/add-to-cookbook-dialog/`:

- `AddToCookbookDialogComponent` z `MatDialog`, reactive form i checkboxami;
- przy otwarciu ładuje wszystkie książki przez `AdminApiService`;
- filtr po `title`, lokalny, `trim`, case-insensitive i zgodny z polskimi
  znakami (normalizacja Unicode), bez zawężania po statusie;
- zachowuje nowe zaznaczenia także wtedy, gdy wiersz jest ukryty filtrem;
- istniejące powiązanie: checked, disabled, „Już w tej książce”;
- `Dodaj` aktywne tylko dla nowych zaznaczeń; podczas POST blokuje Dodaj,
  Anuluj, Escape i klik poza dialogiem, z `aria-busy`;
- stany: „Ładowanie książek...”, „Nie ma jeszcze żadnej książki.”,
  „Brak książek o tym tytule.”, „Nie udało się wczytać książek.” + „Ponów”;
- konflikt: dłuższy komunikat z historyjki i dialog pozostaje otwarty; inny
  błąd: „Nie udało się dodać przepisu.”; po sukcesie zwraca `{ action: 'saved' }`.

Dialog ustawić z `disableClose` wyłącznie na czas zapisu, przywracając
zamknięcie po zakończeniu. Użyć `role="status"`/`role="alert"`, fokus CDK
dialogu i zwrot fokusu na przycisk otwierający.

## Kontrakt komunikacji

Dodać do `AdminApiService`:

- `getRecipeCookbookTargets(recipeId)`;
- `addRecipeToCookbooks(recipeId, { cookbook_ids })`.

Serwis mapuje odpowiedzi Edge Function i statusy błędów tak jak istniejące
metody admina. Żadnych bezpośrednich zapytań Supabase z komponentu.

## Testy jednostkowe

Vitest dialogu i widoków:

- scen. 1: admin widzi akcję publicznego przepisu; gość/user/premium jej nie
  widzą; szerokość >=960 pokazuje napis, mniejsza tylko ikonę.
- scen. 2: widok własny pokazuje ikonę tylko dla publicznego wariantu;
  prywatny/współdzielony ją ukrywa; zmiana wariantu aktualizuje widoczność.
- scen. 3: otwarcie wywołuje GET raz i renderuje wszystkie książki w kolejności
  z API, oba statusy, bez paginacji.
- scen. 4: filtr obcina brzegi, ignoruje wielkość liter i znaki diakrytyczne;
  osobno test pustej listy, pustego wyniku i Ponów po błędzie.
- scen. 5: istniejący wiersz jest zaznaczony, disabled i ma właściwy opis;
  próba odznaczenia nie zmienia stanu.
- scen. 6: Anuluj/Escape/klik poza zamyka przed zapisem; bez nowych zaznaczeń
  Dodaj jest disabled.
- scen. 7: POST zawiera tylko nowe ID, sukces zamyka dialog i pokazuje snackbar,
  bez nawigacji z przepisu.
- scen. 8: `409` zostawia dialog z długim komunikatem, inny błąd z krótkim;
  podczas żądania wszystkie ścieżki zamknięcia są zablokowane.
- scen. 9: POST przekazuje wyłącznie otwarty `recipe.id`; zmiana wariantu
  zamyka dialog bez POST; UI nie prezentuje innych wariantów.
- scen. 10: brak akcji dla nie-admina; `401` prowadzi do logowania; istniejący
  dialog strony książki pozostaje niezmieniony.
- scen. 11: testy klawiatury, aria-label checkboxów, komunikaty live, tooltip
  ikony i breakpointu 960 px.

Dodać testy `AdminApiService` dla GET/POST, body, ścieżek i statusów błędów.
Użyć `NoopAnimationsModule`, `MatDialogRef`/`MAT_DIALOG_DATA` oraz asercji
Vitest opartych na rolach/atrybutach. Bez testów E2E.

## Pliki

- `src/app/shared/components/recipe-detail-view/*`
- `src/app/pages/recipes/recipe-detail/*`
- `src/app/pages/explore/explore-recipe-detail/*`
- `src/app/shared/components/add-to-cookbook-dialog/*`
- `src/app/core/services/admin-api.service.ts` i test
- `shared/contracts/types.ts` (wspólny kontrakt)

## Weryfikacja ręczna widoku

Po implementacji przejść przez `cursor-ide-browser` na szerokości 1280 px i
375 px: administrator na `/explore/recipes/:id` oraz `/recipes/:id`, publiczny
i niepubliczny wariant, otwarcie dialogu, filtrowanie, zaznaczenie, anulowanie,
udany zapis i błędy. Sprawdzić konto gościa, zwykłe i premium, fokus, Escape,
klik poza dialogiem oraz ogłoszenia czytnika. Status zapisać jako `PASS`,
`FAIL`, `NIE_WYKONANO` lub `WYMAGA_WERYFIKACJI`; nie uruchamiać Playwright.

## Założenia

1. Rola jest odczytywana z `AuthService.appRole()`, ale backend pozostaje
   ostatecznym zabezpieczeniem; rekomendacja: nie ufać samemu warunkowi UI.
2. Akcja zostanie dodana do wspólnego widoku szczegółów, aby oba ekrany miały
   identyczne reguły i dostępność; rekomendacja: nie duplikować markupu.
3. „Klik poza oknem” oznacza standardowe zamknięcie `MatDialog`; blokada dotyczy
   wyłącznie trwania POST, zgodnie z R5.
4. Filtrowanie Unicode użyje `normalize('NFD')` i usunięcia znaków łączących;
   rekomendacja: filtrować tylko tytuł, nie status.
5. Dialog nie odświeża danych przepisu po sukcesie, bo zapis nie zmienia
   szczegółów wariantu; snackbar jest wystarczającym potwierdzeniem.
6. Akcja nie pojawia się na kartach list, a brak przepisu/ładowanie/błąd nie
   renderuje przycisku.
