# PS-157 — plan implementacji API

## Zakres i decyzja architektoniczna

Rozszerzyć istniejącą funkcję `recipes` oraz funkcję `admin`; nie tworzyć nowej
roli ani nowej funkcji Edge. Wartości `image_origin`:
`photography`, `significant_modification`, `full_visualization`; brak pliku
oznacza `null`. `image_origin_locked` jest wyliczane po stronie serwera.

Zmiana zdjęcia i metadanych ma pozostać operacją właściciela, a zmiana treści
i niezablokowanego pochodzenia ma być atomowa przez istniejący RPC
`update_recipe_with_tags`. Akceptacja generatora jest oznaczana w żądaniu
uploadu jako źródło `generator`; nie przyznaje użytkownikowi prawa do
odblokowania już istniejącego pliku.

## Pliki i migracje

- `supabase/migrations/<timestamp>_ps157_recipe_image_origin_rules.sql`:
  przebudowa sygnatury `update_recipe_with_tags`, RPC do adminskiej klasyfikacji
  oraz mechanizm cofnięcia ostatniej podmiany/usunięcia (snapshot poprzedniej
  ścieżki, pochodzenia i blokady, TTL co najmniej 10 minut).
- `supabase/functions/recipes/recipes.handlers.ts`,
  `recipes.service.ts`, `recipes.types.ts` (jeśli potrzebny): walidacja,
  upload/delete/restore i aktualizacja przepisu.
- `supabase/functions/admin/admin.handlers.ts`,
  `admin-recipes.handlers.ts`, `admin-recipes.service.ts`,
  `admin-recipes.types.ts`: endpoint klasyfikacji publicznego przepisu.
- `shared/contracts/types.ts`, `shared/types/database.types.ts`,
  `supabase/functions/_shared/database.types.ts`: DTO i typy po migracji.
- Testy obok handlerów/serwisów oraz migracyjny test RPC w stylu istniejących
  testów `recipes` i `admin-recipes`.

## Endpointy i reguły

### `POST /recipes/{id}/image` — 200

Multipart: `file` wymagany; `origin` wymagany dla ręcznego pliku; opcjonalne
`source: "manual" | "generator"` (domyślnie `manual`). `source=generator`
ustawia wyłącznie `full_visualization` i `image_origin_locked=true`; ręczne
źródło przyjmuje trzy wartości i zawsze ustawia blokadę `false`. Sprawdzić
właściciela, aktywność przepisu, MIME i rozmiar. Przed zmianą zapisać snapshot
poprzedniego pliku/metadanych, po udanym uploadzie atomowo podmienić rekord.
Stary plik pozostawić do cofnięcia, a sprzątanie snapshotów wykonać
best-effort przy kolejnej operacji.

Role: `user`, `premium`, `admin` jako właściciel. Gość `401`, cudzy przepis
`404`. Brak `origin` `400`; błędy storage/bazy `500`.

### `DELETE /recipes/{id}/image` — 204

Właściciel aktywnego przepisu. Snapshot poprzedniego pliku, pochodzenia i
blokady, następnie wyzerowanie `image_path`, `image_origin` i
`image_origin_locked` w jednej operacji. Powtórzenie bez zdjęcia pozostaje
idempotentne. Błędy: `401`, `404`, `500`.

### `POST /recipes/{id}/image/restore` — 200

Bez body; właściciel przywraca niewygasły ostatni snapshot. RPC atomowo
przywraca `image_path`, `image_origin`, `image_origin_locked`, usuwa snapshot
i zwraca DTO bieżącego obrazu. Brak snapshotu lub wygaśnięcie: `409`.
Nie wolno ponownie pytać o pochodzenie ani zużywać kredytów. Błędy: `401`,
`404`, `409`, `500`.

### `PUT /recipes/{id}` — 200

Do istniejącego DTO dodać opcjonalne `image_origin`. Obecność pola oznacza
żądaną zmianę bez wymiany pliku; `null` jest dozwolone tylko razem z
`image_path=null`/brakiem zdjęcia. RPC rozróżnia brak pola od wartości.
Właściciel może zmienić pochodzenie tylko przy `image_origin_locked=false`;
przy zmianie ustawić blokadę `false`. Przy zablokowanym obrazie całe żądanie,
wraz z treścią, odrzucić (`409`). Walidacja formatu `400`, brak zasobu `404`,
brak JWT `401`, błąd bazy `500`.

### `PATCH /admin/recipes/{id}/image-origin` — 200

Body `{ image_origin }`, tylko administrator. RPC sprawdza, że przepis jest
aktywny i `PUBLIC`; nie zmienia treści ani pliku. Zachować poprzednią blokadę:
jeśli była `true`, pozostaje `true`, w przeciwnym razie pozostaje `false`.
Zwrócić klasyfikację i blokadę. `401`/`403` dla braku lub złej roli, `404` dla
braku przepisu, `409` dla niepublicznego/cudzego zakresu, `400` dla wartości
spoza enumu, `500` dla błędu RPC.

### Odczyty

Do `RecipeDetailDto`, mapowania `recipe_details` i odpowiedzi potrzebnych
list dodać `image_origin` oraz `image_origin_locked`; nie wystawiać tych pól
dla okładek ani nie zmieniać `text_origin`. RPC wariantów/listy ma zwracać
metadane tylko tam, gdzie formularz ich potrzebuje.

## RPC, RLS i kredyty

Nowe/przebudowane funkcje `security definer` muszą sprawdzać `auth.uid()` lub
przekazany identyfikator właściciela, kończyć się kodami domenowymi dla
`NOT_FOUND`, `FORBIDDEN`, `CONFLICT` i walidacji oraz mieć:
`revoke all ... from public, anon, authenticated` i jawny `grant` wyłącznie
dla `service_role`. Frontend nigdy nie wywołuje RPC bezpośrednio. RLS tabeli
`recipes` zostaje bez zmian. Upload, restore, klasyfikacja i odczyt metadanych
nie modyfikują pul `image` ani `draft`; koszt pozostaje wyłącznie w istniejącym
`POST /ai/recipes/image`.

## Kopia wariantu

W `recipes.variants.ts` odczytać z rekordu źródłowego razem z
`image_path`: `image_origin` i `image_origin_locked`. Po udanym `storage.copy`
zapisać wszystkie trzy wartości w nowym wariancie w jednym update; przy błędzie
usunąć kopię i pozostawić nowy wariant bez obrazu/metadanych. Dotyczy kopii
ręcznej i `variants/ai`, nie okładek.

## Testy jednostkowe `deno test`

- Handler upload/service: scen. **1, 2, 3, 6, 10** — brak wyboru, trzy wartości,
  generator z blokadą, podmiana odblokowująca nowy plik, brak zmiany kredytów.
- Update RPC/service: scen. **4, 5, 10** — blokada autora i atomowy rollback
  treści, zmiana niezablokowanego pochodzenia, brak kredytów.
- Admin handler/RPC: scen. **7, 8** — tylko publiczny przepis, zachowanie
  wcześniejszej blokady, odmowa prywatnego/współdzielonego.
- Warianty: scen. **9** — kopiowanie pochodzenia i blokady po sukcesie oraz
  brak metadanych po nieudanej kopii.
- Delete/restore: scen. **11** — przywrócenie pliku, pochodzenia i blokady,
  również stanu bez poprzedniego zdjęcia; scen. **10** — pule bez zmian.
- Kontrakty/DTO: scen. **1–11** — odrzucenie niepoprawnych enumów i spójność
  pól `null`/blokady.

## Komendy weryfikacji

`deno test --allow-env --allow-net supabase/functions/recipes`

`deno test --allow-env --allow-net supabase/functions/admin`

`npm run lint` oraz `npm run build`; po migracji `supabase db reset` i
`supabase migration list --local`.

## Czynności ręczne

brak
