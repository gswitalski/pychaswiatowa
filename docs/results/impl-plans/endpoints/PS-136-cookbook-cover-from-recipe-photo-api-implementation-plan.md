# PS-136 — plan implementacji API

## Zakres i decyzja techniczna

Rozszerzyć funkcję `admin` o zapis kopii zdjęcia wariantu jako okładki
książki. Dostęp pozostaje wyłącznie przez `requireAdminContext` i `service_role`.
Kopia jest plikiem w bucketcie `recipe-images`, a nie żywym odwołaniem do
`recipes.image_path`.

## Pliki

- `supabase/migrations/{timestamp}_ps136_cookbook_covers.sql` — kolumny,
  RPC ustawiające okładkę i RPC/zmiana usuwania książki.
- `shared/contracts/types.ts` — `AdminCookbookCoverDto`,
  rozszerzenie `AdminCookbookDetailsDto` oraz komendy/odpowiedzi ustawienia.
- `supabase/functions/admin/admin.types.ts` — typy, schema `recipe_id` i
  mapowanie błędów.
- `supabase/functions/admin/admin.service.ts` — odczyt, kopia Storage,
  zapis RPC i sprzątanie.
- `supabase/functions/admin/admin.handlers.ts` — handler i trasa.
- `supabase/functions/admin/admin-cookbooks*.test.ts` — testy `deno test`.
- `src/app/core/services/admin-api.service.ts` — wywołanie endpointu (DTO
  pozostaje współdzielone).

## Model danych i RPC

Dodać do `cookbooks`:

- `cover_image_path text null`,
- `cover_recipe_id bigint null references public.recipes(id)`.

`cover_recipe_id` jest informacją historyczną i nie jest kluczem własności:
nie dodawać constraintu wymagającego aktualnej obecności wariantu w spisie.
Indeks nie jest potrzebny. `GET /admin/cookbooks/:id` zwraca oba pola w
`cookbook`; lista książek ich nie zwraca.

Dodać `public.admin_set_cookbook_cover(p_cookbook_id bigint,
p_recipe_id bigint, p_cover_image_path text) returns jsonb` jako
`security definer`, `set search_path = public`. RPC w jednej transakcji:

1. sprawdza istnienie książki;
2. sprawdza, że `(cookbook_id, recipe_id)` jest w `cookbook_recipes`;
3. pobiera wariant z `deleted_at is null`, `visibility = 'PUBLIC'` i
   `nullif(btrim(image_path), '') is not null`;
4. aktualizuje tylko ścieżkę kopii i identyfikator wariantu, zwracając
   poprzednią ścieżkę oraz nowy stan.

Brak warunku R3 daje `CONFLICT` (wariant spoza książki, usunięty,
niepubliczny lub bez zdjęcia), brak książki `NOT_FOUND`, pusta ścieżka
`VALIDATION_ERROR`. `revoke all ... from public, anon, authenticated` oraz
`grant execute ... to service_role`; migracja zawiera kontrolę
`has_function_privilege`, tak jak PS-131.

Usuwanie książki musi najpierw pobrać `cover_image_path`, usunąć rekord
książki kaskadowo, a następnie usunąć plik w Storage. Błąd sprzątania nie
cofa usunięcia rekordu i jest logowany; nie ujawnia się go jako błąd
transakcji. Nowa książka otrzymuje `NULL`.

## Endpoint

`POST /functions/v1/admin/cookbooks/{cookbookId}/cover`, rola `admin`.

Body: `{ "recipe_id": number }`; ścisły Zod, dodatnia bezpieczna liczba całkowita.
Odpowiedź `200`: `{ data: AdminCookbookDetailsDto }`, z aktualną okładką.
Kody: `400/422` dla nieprawidłowego identyfikatora lub body, `401` brak sesji,
`403` brak roli, `404` nieznana książka, `409` naruszenie R3,
`500` błąd kopiowania, RPC albo odczytu. Komunikat dla nieudanej operacji:
`Nie udało się zapisać okładki.`.

Serwis przed zapisem pobiera bieżące `image_path` wariantu z kontrolą spisu
i używa `storage.from('recipe-images').copy(source, destination)`.
Destination ma unikalną ścieżkę książki i znacznik czasu. Jeśli kopiowanie
albo RPC się nie powiedzie, usuwa nową kopię i pozostawia poprzedni rekord.
Po udanym RPC usuwa poprzednią ścieżkę (jeśli istnieje); błąd tego sprzątania
loguje bez cofania nowej okładki. Równoległe zapisy używają atomowego RPC:
ostatni udany update jest stanem książki, a sprzątanie dotyczy ścieżki
zwróconej przez własny update.

`GET /admin/cookbooks/{id}` rozszerzyć o `cover_image_path` i
`cover_recipe_id`; adres nie trafia do `GET /admin/cookbooks`. W istniejących
odpowiedziach brak okładki to `null`.

## Kontrakty i mapowanie

`AdminCookbookCoverDto`:
`{ cover_image_path: string | null; cover_recipe_id: number | null }`.
`AdminCookbookDto` listy pozostaje bez tych pól. `AdminCookbookDetailsDto.cookbook`
używa rozszerzonego DTO szczegółów albo pól opcjonalnych tylko w tym DTO;
implementacja ma zachować brak zdjęcia jako `null`, bez pustego URL.

## Testy jednostkowe (`deno test`)

- Scenariusze 1–2: mapowanie szczegółów z okładką i bez niej; zapis kopii
  zwraca nową ścieżkę.
- Scenariusz 3: RPC odrzuca usunięty, niepubliczny i pusty obraz oraz zachowuje
  poprzedni stan; priorytet komunikatu jest sprawdzany po stronie widoku.
- Scenariusz 4: RPC zwraca poprzednią ścieżkę, a serwis usuwa ją po udanej
  zamianie.
- Scenariusze 5–7: zapis identyfikatora wariantu, niezależne destination dla
  dwóch książek, odrzucenie po zdjęciu źródła ze spisu i ponowne dopuszczenie.
- Scenariusz 8: GET pustego spisu nadal zwraca okładkę, a lista książek nie
  zawiera pól okładki.
- Scenariusz 9: błąd `copy`, błąd RPC i błąd usuwania starego pliku; drugi
  udany zapis zostawia ostatnią ścieżkę.
- Scenariusz 10: 401/403/404/409 i wariant spoza książki.
- Scenariusz 11: usunięcie książki usuwa rekord okładki i próbuje usunąć plik,
  przepisy pozostają.

Uruchomienie: `deno test supabase/functions/admin/*cookbook*test.ts`,
`deno lint supabase/functions/admin`, `deno check supabase/functions/admin/index.ts`.

## Czynności ręczne

Brak.

## Założenia

- Używany jest ten sam publiczny bucket `recipe-images`; nie tworzy się
  osobnego bucketu ani publicznej trasy.
- Walidacja dostępności wariantu jest powtórzona w RPC, aby wyścig po
  odczycie źródła nie zapisał niedozwolonej okładki.
- Nieudane usunięcie starego pliku jest osieroceniem do późniejszego
  sprzątania, nie błędem użytkownika, zgodnie z R8.
- `cover_recipe_id` może wskazywać usunięty lub usunięty ze spisu wariant,
  ponieważ R7 wymaga zachowania kopii.
