# PS-157 — plan implementacji widoków

## Zakres i istniejące miejsca

Rozszerzyć formularz `src/app/pages/recipes/recipe-form/` oraz panel
`src/app/pages/admin/admin-recipes/`. Zachować standalone, OnPush, sygnały,
prefiks `pych` i Angular Material. Komunikacja wyłącznie przez serwisy Edge
Function; DTO i błędy są zdefiniowane w planie API PS-157.

## Formularz autora

### `pych-recipe-image-upload`

- Dodać `input()` dla `imageOrigin` i `imageOriginLocked`, oraz zdarzenia
  `originChanged`/rozszerzyć `RecipeImageEvent` o zmianę pochodzenia i stan
  przywrócenia.
- Dla nowego ręcznego pliku i podmiany pokazać wymagany wybór:
  „Moja fotografia”, „Zdjęcie istotnie zmienione przez AI”, „Obraz
  wygenerowany przez AI”. Wyboru nie pokazywać przy istniejącym zablokowanym
  pliku; podmiana zablokowanego pliku otwiera wybór dla nowego pliku.
- Przy zmianie niezablokowanego bieżącego obrazu umożliwić wybór bez pliku.
  Zmianę przekazać do strony formularza, aby została zapisana w tym samym
  `PUT /recipes/{id}`. Wyjście bez zapisu nie mutuje modelu.
- Nie wysyłać ręcznego pliku bez wyboru; komunikat walidacyjny ma być przy
  kontrolce i w stanie `error`. Generator przekazuje `source=generator` bez
  pytania, ustawia wizualizację i blokadę.
- Zastąpić obecne cofanie przez `POST /recipes/{id}/image/restore`; snapshot
  lokalny przechowuje tylko stan prezentacji. Po sukcesie odtworzyć ścieżkę,
  pochodzenie i blokadę bez dodatkowego dialogu. Błąd `409` pokazuje komunikat
  „Nie można już cofnąć tej operacji”.
- Zachować drag/drop, schowek, aparat, kompresję i stany `idle`, `dragover`,
  `uploading`, `success`, `error`; podczas uploadu/restore blokować akcje.

### `pych-recipe-form-page`

- W sygnałach trzymać bieżące `imageOrigin`, `imageOriginLocked`, wybrane
  `pendingImageOrigin` i źródło pliku (`manual`/`generator`).
- Przy `populateForm` zasilić metadane z `RecipeDetailDto`. Przy zmianie
  obrazu wyczyścić niezapisany wybór i ustawić nowy wybór dopiero po
  zatwierdzeniu przez upload.
- `createRecipe` po utworzeniu przepisu wywołać upload z wyborem autora;
  brak wyboru zatrzymać przed utworzeniem/uploadem zgodnie z walidacją ekranu.
  Wynik generatora oczekujący w formularzu zachować jako wizualizację z blokadą
  i przekazać przy pierwszym zapisie.
- `updateRecipe` dołączyć zmianę pochodzenia do tej samej komendy co treść.
  Po błędzie `409` pozostawić formularz i wybrane dane, bez nawigacji.
- Przy błędzie `400` wskazać wybór pochodzenia; `401/403` użyć istniejącego
  kierowania logowaniem/forbidden; `404/409/500` pokazać banner/snackbar bez
  utraty poprzedniego obrazu. Loading blokuje zapis, a obraz pozostaje widoczny.
- Nie rysować etykiety zdjęcia na liście, szczegółach ani kolekcji.

## Generator AI

W `applyAiGeneratedImage` przekazać do uploadu znacznik generatora, a nie
traktować wyniku jako ręcznego pliku. Dialog nie dostaje dodatkowego pytania;
oba tryby (`recipe_only`, `with_reference`) mają ten sam efekt wizualny.
Akceptacja nie odświeża ani nie zmniejsza kredytów poza istniejącym
odświeżeniem po generowaniu. Odrzucenie czy ponowne wgranie ręcznego pliku
czyści wybór generatora i wymaga wyboru.

## Panel administratora

- Dodać do tabeli publicznych przepisów akcję „Klasyfikacja zdjęcia” oraz
  dialog `pych-admin-recipe-image-origin-dialog` z `input.required()` dla
  identyfikatora/nazwy, sygnałem wartości, loading/error i `output()` po
  sukcesie.
- Dialog pokazuje trzy wartości, blokuje zapis podczas żądania i informuje,
  że administrator zmienia wyłącznie klasyfikację, bez treści i pliku.
- `AdminApiService` doda metodę `setRecipeImageOrigin(id, origin)` na
  `PATCH /admin/recipes/{id}/image-origin`. Po sukcesie zamknąć dialog i
  odświeżyć listę; `403/409` wyjaśnić użytkownikowi, `400/500` pokazać retry.
- Akcję udostępnić tylko dla wierszy publicznych; jeśli odpowiedź serwera
  odmówi, nie aktualizować lokalnego wiersza. Nie dodawać osobnej trasy.

## Responsywność i dostępność

Desktop: wybór pochodzenia obok podglądu obrazu. Widok poniżej 960 px układa
opcje pionowo i zachowuje szerokość formularza; dialog administratora ma
`max-width: calc(100vw - 32px)`. Każda opcja ma etykietę i opis, fokus
klawiatury, `aria-describedby`; stany błędu używają `role="alert"`, a upload
`aria-live="polite"`. Przycisk cofnięcia pozostaje dostępny w snackbarze.

## Testy Vitest

- `recipe-image-upload.component.spec.ts`: scen. **1, 2, 6, 11** — wymagany
  wybór, trzy wartości i brak blokady, podmiana zablokowanego pliku, restore
  bez ponownego pytania; scen. **4, 5** — ukrycie/zmiana wyboru według blokady
  i zapis wyjścia bez zmian.
- `recipe-form-page.component.spec.ts`: scen. **1, 3, 4, 5, 10** — pending
  image, generator przed pierwszym zapisem, atomowa komenda treści i origin,
  brak zmiany kredytów.
- `ai-recipe-image-preview-dialog.component.spec.ts`: scen. **3, 10** —
  oba tryby generatora, akceptacja/odrzucenie bez wyboru ręcznego i bez
  dodatkowej puli.
- `admin-recipe-image-origin-dialog.component.spec.ts` oraz
  `admin-recipes-page/table.component.spec.ts`: scen. **7, 8** — klasyfikacja
  publicznego przepisu, blokada akcji dla niepublicznego, loading i błędy.
- `recipes.service.spec.ts` / `admin-api.service.spec.ts`: scen. **1–11**
  według używanych metod — poprawne DTO, endpointy i mapowanie statusów.
- `recipe-variants-section.component.spec.ts`: scen. **9** — widoczność
  metadanych po skopiowaniu wariantu; scen. **10** — brak wywołań kredytów.

Nie planować testów Playwright/E2E. Po implementacji zmieniony ekran należy
sprawdzić osobno w przeglądarce zgodnie z procedurą projektu.

## Założenia planu widoków

1. Wejście administratora będzie akcją/dialogiem z istniejącej listy
   `/admin/recipes`, ponieważ obecny panel nie ma trasy pełnej edycji
   cudzego przepisu; nie tworzymy formularza treści.
2. Wybór autora jest częścią komponentu obrazu, ale jego stan zapisu należy
   do strony formularza, aby `PUT` treści i pochodzenia był jedną komendą.
3. Cofnięcie korzysta z serwerowego snapshotu i endpointu restore; klient nie
   ponownie wgrywa pliku jako nowego ręcznego zdjęcia.
4. Pola pochodzenia są prezentowane tylko w formularzu autora i dialogu
   administratora; późniejsza historyjka odpowiada za etykiety w odczytach.
5. Brak pliku nie renderuje wyboru pochodzenia i zawsze oznacza wyczyszczone
   pochodzenie oraz blokadę po udanym usunięciu.
