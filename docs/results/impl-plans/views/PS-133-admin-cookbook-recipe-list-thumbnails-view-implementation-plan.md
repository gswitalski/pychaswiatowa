# PS-133 — plan implementacji widoku

## Zakres

Rozszerzyć istniejący standalone `pych-admin-cookbook-detail-page` na trasie
`/admin/cookbooks/:id`. Routing i `adminRoleMatchGuard` pozostają bez zmian.
Kontrakt wiersza, w tym `image_path`, pochodzi z planu API; DTO i błędów nie
kopiować ani redefiniować w planie widoku.

## Założenia

1. Widok dotyczy wyłącznie spisu wariantów książki; nagłówek, flagi, przycisk
   dodawania, powrót i istniejące stany strony pozostają bez zmian.
2. Dostęp nadal zapewnia istniejący `canMatch`/`adminRoleMatchGuard`; nie
   dodajemy alternatywnej ścieżki dla innych ról.
3. Miniatura jest dekoracją: nie jest linkiem, przyciskiem, uchwytem CDK ani
   elementem tabulacji; obraz i placeholder są ukryte przed czytnikiem.
4. Publiczny URL powstaje w UI według istniejącego wzorca: biała ścieżka to
   brak obrazu, pełny HTTP(S) jest używany bez zmian, a pozostała ścieżka
   przechodzi przez publiczny bucket `recipe-images`.
5. Błąd ładowania jednego pliku zastępuje tylko tę miniaturę placeholderem i
   nie zmienia stanu ani komunikatu ładowania książki.
6. Wiersz ma stałą miniaturę 48×48 px, `object-fit: cover`, lekkie
   zaokrąglenie i neutralne tło; ikona placeholdera to `restaurant_menu`
   bez tekstu.
7. Drag-and-drop, strzałki, usuwanie i rollback operują na istniejących
   obiektach wierszy, dlatego zdjęcie zawsze podróżuje z wierszem.
8. Poniżej 960 px akcje są zawijane z wcięciem obejmującym uchwyt i
   miniaturę; miniatura nie schodzi do osobnej linii.
9. Dialog „Dodaj przepisy” i jego wyszukiwanie nie renderują miniaturek;
   po skutecznym dodaniu szczegóły są odświeżane istniejącym przepływem.
10. Nie implementuje się uploadu, podmiany, powiększenia obrazu ani testów
    E2E; zakres testów ogranicza się do Vitest.

## Pliki i komponenty

- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.html`
  — dekoracyjna miniatura/placeholder między uchwytem a `.recipe-info`.
- `.../admin-cookbook-detail-page.component.scss` — rozmiar, układ i breakpoint.
- `.../admin-cookbook-detail-page.component.ts` — sygnał błędów ładowania
  obrazów oraz funkcja budowania publicznego URL.
- `.../admin-cookbook-detail-page.component.spec.ts` — testy Vitest
  scenariuszy UI.
- `src/app/core/services/admin-api.service.ts` — bez zmiany endpointów;
  istniejące `getCookbookDetails` i `addCookbookRecipes` wykorzystują
  rozszerzony kontrakt API.

Nie tworzyć nowej trasy ani nowego endpointu. Nie zmieniać dialogu
„Dodaj przepisy”; wyszukiwanie nadal nie otrzymuje `image_path`.

## Stan i adres obrazu

W komponencie utrzymywać sygnał zbioru `recipe_id` z błędem ładowania obrazu,
czyszczony przy nowej odpowiedzi szczegółów. Dodać funkcję:

- obciąć białe znaki;
- pustą wartość zwrócić jako brak obrazu;
- `http://` i `https://` zwrócić bez zmian;
- pozostałą ścieżkę przekształcić przez
  `SupabaseService.storage.from('recipe-images').getPublicUrl(path)`.

Do szablonu przekazywać wyłącznie gotowy adres. `error` obrazka ma usunąć
identyfikator z aktywnych obrazów i wyświetlić placeholder tylko w tym
wierszu; nie zmieniać `pageState` ani komunikatu błędu książki. Nie włączać
retry ani pobierania obrazu przez API.

## Szablon, dostępność i zachowanie

W każdym `.recipe-row`, po przycisku z `cdkDragHandle`, dodać stały kontener
48×48 px. Gdy ścieżka jest użyteczna, renderować `img` z `alt=""`,
`aria-hidden="true"` i obsługą `(error)`; w przeciwnym razie renderować
neutralny placeholder z ikoną `restaurant_menu` oznaczoną
`aria-hidden="true"`. Miniatura nie może być linkiem, przyciskiem,
`cdkDragHandle` ani elementem tabulacji. Link tytułu, wariant, autor, napisy
usuniętego/niepublicznego przepisu oraz akcje zachować.

`cdkDrag` obejmuje nadal cały artykuł, a jedynym uchwytem pozostaje istniejący
przycisk. Ponieważ `image_path` należy do obiektu wiersza, `move`, `drop`,
rollback, strzałki i usuwanie przenoszą/usuwają miniaturę razem z wierszem.
Nie pobierać szczegółów ponownie po tych operacjach.

## Style i responsywność

Utworzyć klasę kontenera obrazu z `width: 48px`, `height: 48px`,
`flex-shrink: 0`, lekkim `border-radius`, `overflow: hidden` i tłem
`var(--mat-sys-surface-container)`. Obraz ma mieć `width/height: 100%` oraz
`object-fit: cover`. Placeholder centruje ikonę, bez tekstu.

Od 960 px zachować jeden wiersz: uchwyt, miniatura, blok tekstu, akcje.
Poniżej 960 px miniatura pozostaje w pierwszym rzędzie obok uchwytu i tekstu,
a `.row-actions` ma wcięcie obejmujące uchwyt i miniaturę, tak aby zaczynało
się na wysokości `.recipe-info` (około `2.5rem + 48px + gap`, zgodnie z
rzeczywistym gapem). Nie pozwolić, aby miniatura się kurczyła lub schodziła
do osobnej linii. Nie zmieniać stanów loading/error/empty/not-found.

## Obsługa API i błędów

`AdminApiService` nadal wywołuje `GET admin/cookbooks/:id` oraz istniejące
`POST admin/cookbooks/:id/recipes`; rozszerzone DTO przychodzi z planu API.
Statusy 401/403/404 i komunikaty strony pozostają jak dziś. Błąd pojedynczego
`img` nie może uruchomić stanu „Nie udało się wczytać książki.”. Odpowiedź
dodawania nadal powoduje odświeżenie przez istniejący przepływ komponentu,
więc nowe wiersze mają miniatury. Dialog wyszukiwania pozostaje bez
miniaturek.

## Testy Vitest

Rozszerzyć istniejący `admin-cookbook-detail-page.component.spec.ts`, z
`NoopAnimationsModule` i testami przez DOM:

- scenariusz 1: każdy wiersz ma 48×48 obraz/placeholder we właściwym miejscu,
  a istniejące linki i akcje pozostają;
- scenariusz 2: dwa warianty tego samego tytułu używają własnych ścieżek;
- scenariusz 3: po dodaniu i odświeżeniu nowe wiersze mają miniatury, a dialog
  wyszukiwania nie renderuje obrazów;
- scenariusz 4: biała ścieżka daje placeholder, pełny HTTP(S) pozostaje
  bez zmian, a ścieżka względna używa publicznego URL `recipe-images`;
- scenariusz 5: brak ścieżki i zdarzenie `error` pokazują ikonę bez tekstu,
  przy zachowaniu listy;
- scenariusz 6: usunięty/niepubliczny wiersz pokazuje obraz, jeśli go ma,
  oraz placeholder bez obrazu; napisy i brak linku pozostają;
- scenariusz 7: miniatura nie jest linkiem ani elementem tabulacji, tytuł
  nadal działa;
- scenariusz 8: przeciąganie/strzałka i rollback zachowują `image_path`;
- scenariusz 9: loading, error, empty i not-found nie renderują wierszy;
- scenariusz 10: media query poniżej 960 px utrzymuje miniaturę przy tekście
  i wcięcie akcji za uchwytem oraz miniaturą;
- scenariusz 11: dostęp trasy pozostaje kontrolowany przez istniejący guard;
  test routingu nie wymaga zmiany.

Testy nie obejmują E2E ani powiększania/podmiany zdjęcia.

## Weryfikacja

```text
npx ng test --watch=false --include='src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.spec.ts'
npx ng lint
npx ng build
```

Weryfikacja ręczna z DoD historyjki obejmuje szeroki i wąski ekran, błąd
pojedynczego obrazu, warianty z różnymi ścieżkami, dodawanie, usuwanie,
przenoszenie, tabulację i dialog dodawania bez miniaturek.
