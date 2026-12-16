# PS-159 — plan implementacji API

## Zakres i decyzja architektoniczna

Uzupełnić istniejące odczyty o `image_origin` obrazu wariantu i nie tworzyć
nowego endpointu, tabeli, RPC ani migracji. Backend nadal zwraca samą ścieżkę
pliku; etykieta jest wyliczana wyłącznie w interfejsie. Wartości są ograniczone
do `photography`, `significant_modification`, `full_visualization` albo
`null`. `image_origin_locked` pozostaje polem formularza i nie jest potrzebne
do rysowania etykiety.

## Pliki i kontrakty

- `shared/contracts/types.ts`: dodać nullable `image_origin` do każdego DTO,
  który niesie obraz przepisu/wariantu: karty list, szczegóły publiczne i
  właściciela, warianty, ostatnio odwiedzane, plan, kolekcje, eksplorację,
  publiczną książkę oraz spis książki administratora.
- `supabase/functions/_shared/database.types.ts` i
  `shared/types/database.types.ts`: odświeżyć typy po istniejących kolumnach,
  bez zmiany schematu.
- `supabase/functions/recipes/recipes.service.ts` i
  `recipes.recently-visited.ts`: rozszerzyć selekcje oraz mapowania list,
  szczegółów i wariantów o `image_origin`.
- `supabase/functions/public/public.service.ts`: rozszerzyć listę, szczegóły
  przepisu i przepisy w szczegółach książki publicznej.
- `supabase/functions/explore/explore.service.ts`,
  `supabase/functions/plan/plan.service.ts`,
  `supabase/functions/collections/collections.service.ts`: dołączyć pochodzenie
  do odpowiedzi rysujących obraz.
- `supabase/functions/admin/admin.service.ts` oraz typy DTO admina: dołączyć
  pochodzenie do miniatur przepisów w spisie książki, również dla rekordów
  niepublicznych i usuniętych.

## Zasady dostępu i mapowania

Każda odpowiedź zawierająca `image_path` przepisu zawiera pochodzenie tego
samego rekordu `recipes`; nie wolno pobierać go z książki ani kolekcji. Dla
okładki kolekcji pobrać `image_origin` razem z aktualnie wskazanym przepisem.
Nie dodawać własnego pochodzenia kolekcji ani książki. Publiczne funkcje
zwracają pochodzenie wyłącznie publicznych przepisów; prywatny przepis innego
użytkownika nie ujawnia żadnych danych. Funkcja admina może zwrócić pochodzenie
dla miniatur w swoim istniejącym, uprzywilejowanym zakresie.

Gdy `image_path` jest `null` lub pusty, mapowanie zwraca `image_origin: null`
niezależnie od historycznej wartości kolumny. Przywrócenie obrazu korzysta z
istniejących danych snapshotu i zachowuje pochodzenie. Upload, odczyt,
mapowanie i etykieta nie zmieniają pul kredytów ani ścieżki Storage.

## Odczyty wymagające zmian

1. Listy `recipes`, ostatnio odwiedzane, `explore` i publiczne feedy — select,
   typy wierszy i mapery kart.
2. `GET /recipes/{id}` oraz publiczny szczegół — pochodzenie bieżącego
   wariantu i każdego elementu `variants`.
3. `GET /recipes/{id}/variants` — `image_origin` przy `image_path`, aby zmiana
   wariantu mogła odświeżyć etykietę.
4. Kolekcje — lista, szczegół, sidebar/drzewo oraz aktualna okładka przepisu.
5. Plan — elementy szuflady z pochodzeniem obrazu.
6. Publiczna książka — przepisy na liście i w szczegółach; nie oznaczać
   `cover_image_path`, bo okładka książki jest poza PS-159.
7. Admin — miniatury przepisów w spisie książki, bez rozszerzania tabeli
   przepisów administratora ani okna klasyfikacji.

## Testy `deno test`

- `recipes`: listy, szczegół i warianty — oba oznaczane pochodzenia, fotografia,
  `null`, brak ścieżki oraz zmiana bieżącego wariantu.
- `public`: publiczny szczegół, feed i książka — pochodzenie dla gościa oraz
  brak ujawnienia prywatnego przepisu; brak pochodzenia dla okładki książki.
- `explore`, `collections`, `plan`: spójność `image_path` i `image_origin`,
  aktualna okładka kolekcji oraz brak danych po niedostępnym obrazie.
- `admin`: miniatury spisu książki dla niepublicznego i usuniętego przepisu.
- Kontrakty/mapowania: dozwolone wartości enumu i normalizacja pustej ścieżki.

Nie dodawać testów Playwright/E2E.

## Weryfikacja

`deno test --allow-env --allow-net supabase/functions/recipes`

`deno test --allow-env --allow-net supabase/functions/public`

`deno test --allow-env --allow-net supabase/functions/explore`

`deno test --allow-env --allow-net supabase/functions/collections`

`deno test --allow-env --allow-net supabase/functions/plan`

`deno test --allow-env --allow-net supabase/functions/admin`

`npm run lint` oraz `npm run build`.

## Czynności ręczne

- Uruchomić lokalne API i frontend, a następnie sprawdzić odpowiedzi publiczne
  dla gościa: lista, szczegół przepisu i spis opublikowanej książki; potwierdzić
  obecność pochodzenia tylko przy obrazie przepisu.
- Jako właściciel sprawdzić szczegół, listę wariantów, kolekcję i plan dla
  fotografii, modyfikacji, wizualizacji oraz pustego obrazu.
- Jako administrator sprawdzić miniaturę przepisu publicznego, niepublicznego
  i usuniętego w spisie książki; potwierdzić, że tabela admina i okładka książki
  nie dostały tego pola w UI.
- Porównać stan pul kredytów i ścieżkę pliku przed i po odczytach; nie powinny
  się zmienić.
