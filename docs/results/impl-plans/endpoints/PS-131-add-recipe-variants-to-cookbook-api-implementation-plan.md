# PS-131 — plan implementacji API

## Zakres i założenia

- API pozostaje w funkcji `admin`; każdy handler zaczyna od `requireAdminContext`, więc źródłem roli jest JWT `app_metadata.app_role`, a nie body.
- Powiązanie oznacza konkretny rekord `recipes.id` (wariant), nie rodzinę przepisu. Wpis zachowuje się po soft-delete lub utracie `PUBLIC`; odczyt książki używa `LEFT JOIN`, aby wpis nadal był widoczny, gdy rekord przepisu nie jest już odczytywalny.
- Kolejność jest przechowywana w tabeli relacji jako `position` i jest zwracana deterministycznie po `position, id`; po usunięciu pozycje są renumerowane.
- Dla operacji obejmujących wiele wierszy stosowane są RPC `security definer`, wywoływane wyłącznie przez backend z `service_role`. Funkcje sprawdzają duplikaty, dostępność wariantów i przynależność do książki w jednej transakcji.
- Wyszukiwanie zwraca wyłącznie `visibility = 'PUBLIC'` i `deleted_at IS NULL`, po fragmencie `recipes.name`, bez filtrowania flagą `recipe_variants`; limit wynosi 25, sortowanie: tytuł bez wielkości liter, nazwa wariantu bez wielkości liter, identyfikator.
- `author_username` pochodzi z `profiles.username`; brak wartości mapuje się na `null`, a frontend pokazuje „Nieznany autor”.
- Publiczny URL wariantu buduje frontend z `recipe_id` i danych DTO; API nie dodaje publicznego spisu książek.

## Pliki

### Nowe

- `supabase/migrations/<timestamp>_ps131_admin_cookbook_recipe_variants.sql`
- `shared/contracts/types.ts` — DTO książki ze spisem, wyników wyszukiwania i komend mutacji.
- `supabase/functions/admin/admin-cookbooks.types.ts` — typy i schematy Zod PS-131.
- `supabase/functions/admin/admin-cookbooks.service.ts` — odczyt, wyszukiwanie i wywołania RPC.
- `supabase/functions/admin/admin-cookbooks.handlers.ts` — handlery i routing ścieżek PS-131.
- testy `admin-cookbooks.types.test.ts`, `admin-cookbooks.service.test.ts`, `admin-cookbooks.handlers.test.ts` (rozszerzyć istniejące testy PS-130).

### Modyfikowane

- `supabase/functions/admin/admin.handlers.ts` i `admin.service.ts` albo wydzielone moduły cookbooków, zgodnie z istniejącą separacją odpowiedzialności.
- `supabase/functions/admin/index.ts` tylko jeśli routing wymaga nowej metody HTTP; CORS rozszerzyć o `DELETE` i `PUT`.
- `shared/contracts/types.ts`.
- `src/app/core/services/admin-api.service.ts` wyłącznie przez plan widoków, jako klient tych kontraktów.
- `shared/types/database.types.ts` oraz `supabase/functions/_shared/database.types.ts` wygenerować po migracji.

## Model danych i migracja

Utworzyć `public.cookbook_recipes`:

- `cookbook_id bigint not null references public.cookbooks(id) on delete cascade`,
- `recipe_id bigint not null references public.recipes(id)`,
- `position integer not null check (position >= 0)`,
- `created_at timestamptz not null default now()`,
- klucz główny `(cookbook_id, recipe_id)`,
- indeks `(cookbook_id, position, recipe_id)`,
- indeks wyszukiwania wspierający `lower(name)` oraz filtrowanie `visibility/deleted_at` (w razie obecnych indeksów dobrać do planu zapytania).

Włączyć RLS i wykonać `revoke all on table ... from anon, authenticated; grant all ... to service_role`. Nie dodawać polityk dla kont użytkowników.

RPC:

1. `admin_get_cookbook_with_recipes(p_cookbook_id bigint)` — zwraca metadane książki oraz relacje z lewym połączeniem do `recipes` i `profiles`; pozycja niepubliczna ma `is_public=false`, usunięta ma `is_deleted=true`.
2. `admin_search_public_recipe_variants(p_title text)` — zwraca maksymalnie 25 dostępnych wariantów oraz informację `has_more`; nie przyjmuje flagi feature jako filtra.
3. `admin_add_cookbook_recipes(p_cookbook_id bigint, p_recipe_ids bigint[])` — waliduje istnienie książki, niepustość tablicy, brak duplikatów w książce oraz aktualną publiczność/brak soft-delete wszystkich rekordów; przy jednym naruszeniu rollback całego żądania, błąd domenowy `CONFLICT`.
4. `admin_remove_cookbook_recipe(p_cookbook_id bigint, p_recipe_id bigint)` — usuwa tylko relację i renumeruje pozycje; wpis nie musi być publiczny.
5. `admin_reorder_cookbook_recipes(p_cookbook_id bigint, p_recipe_ids bigint[])` — wymaga dokładnie tego samego zbioru identyfikatorów co książka, zapisuje pełną kolejność atomowo; niezmienny układ może zostać odrzucony bez zapisu.

Każda funkcja `security definer` ma jawny `search_path`, wykonuje kontrolę istnienia książki i:

```sql
revoke all on function public.<nazwa>(...) from public, anon, authenticated;
grant execute on function public.<nazwa>(...) to service_role;
```

Migracja ma sprawdzić, że `anon` i `authenticated` nie mają `EXECUTE`. Nie zmieniać istniejącego modelu flag publikacji/promocji.

## Endpointy

Wszystkie ścieżki są pod `/functions/v1/admin`, wymagają roli `admin`.

### `GET /admin/cookbooks/:id`

- `id`: dodatnia liczba całkowita; błędny format → `400`.
- `200`: `{ data: { cookbook: AdminCookbookDto, recipes: AdminCookbookRecipeDto[] } }`; wpis zawiera `recipe_id`, `title`, `variant_name`, `author_username`, `is_public`, `is_deleted`, `position`.
- `404`: książka nie istnieje.
- `401`/`403`: standardowa autoryzacja.
- `500`: błąd odczytu/RPC.

### `GET /admin/cookbooks/:id/recipes?title=...`

- `title` po trimie musi mieć co najmniej 2 znaki; brak/krótszy tekst → `400` (`VALIDATION_ERROR`). Dla poprawnego tekstu wyszukiwanie jest case-insensitive, także dla polskich znaków.
- `200`: `{ data: AdminCookbookRecipeSearchDto[], has_more: boolean }`; `in_cookbook` blokuje ponowne zaznaczenie. Książka musi istnieć, inaczej `404`.
- `AdminCookbookRecipeSearchDto` zawiera `id`, `title`, `variant_name`, `author_username`, `in_cookbook`.
- `401`, `403`, `404`, `500` jak wyżej.

### `POST /admin/cookbooks/:id/recipes`

- Body: `{ recipe_ids: number[] }`; Zod: dodatnie integery, 1–25, bez duplikatów.
- `201`: `{ data: AdminCookbookDto, added_recipe_ids: number[] }`, z pełnym aktualnym spisem albo równoważnie pełnym wynikiem `GET`.
- `409`: jeden z zaznaczonych wariantów przestał być publiczny, został usunięty lub już należy do książki; cały zestaw odrzucony.
- `400`, `401`, `403`, `404`, `500` zgodnie z formatem `{ code, message, details }`.

### `DELETE /admin/cookbooks/:id/recipes/:recipeId`

- Walidacja obu identyfikatorów jako dodatnich integerów.
- `204` po usunięciu relacji; brak relacji może być traktowany idempotentnie jako `204`.
- `400`, `401`, `403`, `404` dla nieistniejącej książki, `500`; nie wymaga publiczności przepisu.

### `PUT /admin/cookbooks/:id/recipes/order`

- Body: `{ recipe_ids: number[] }`; tablica musi zawierać każdy aktualny wpis dokładnie raz.
- `204` po zapisaniu; niezmieniony układ nie wysyła żądania z UI, ale API pozostaje idempotentne.
- `400` dla niepełnego/duplikowanego układu, `401`, `403`, `404`, `409` dla konfliktu równoległej zmiany, `500`.

## Kontrakty i walidacja

W `shared/contracts/types.ts` dodać:

- `AdminCookbookRecipeDto`,
- `AdminCookbookDetailsDto` i `GetAdminCookbookDetailsResponseDto`,
- `AdminCookbookRecipeSearchDto` i `SearchAdminCookbookRecipesResponseDto`,
- `AddAdminCookbookRecipesCommand/ResponseDto`,
- `ReorderAdminCookbookRecipesCommand`.

DTO nie powinny ujawniać danych przepisu poza tytułem, wariantem, autorem, identyfikatorem i stanami potrzebnymi do oznaczenia. Schematy Zod odrzucają nieznane pola, puste tablice i identyfikatory spoza zakresu bezpiecznego dla `bigint` używanego przez aplikację.

## Testy `deno test`

Pokryć scenariusze historyjki:

- handler/types: 1–3, 5, 7–12 (walidacja ścieżek, body, statusy, rola, komunikaty błędów);
- service/RPC mapping: 2, 5–8, 10–11 (kolejność, autor null, publiczne wyszukiwanie, oznaczenie niepublicznego/usuniętego, atomowe odrzucenie zestawu);
- migracja/RLS: 12 (brak odczytu/zapisu dla `anon` i `authenticated`, `service_role` działa, unikalność relacji);
- idempotencja i konflikty równoległego dodania: przypadek brzegowy po scenariuszu 7;
- zachowanie flag `is_published`/`is_promoted`: 2, 6, 8.

## Komendy weryfikacji

```powershell
supabase db reset
deno test --allow-env --allow-net supabase/functions/admin/*cookbook*.test.ts
deno check supabase/functions/admin/index.ts
deno lint supabase/functions/admin
supabase gen types typescript --local > shared/types/database.types.ts
```

Po stronie frontendowej uruchomić `ng lint` i `ng build`; testy Vitest są opisane w planie widoków.

## Czynności ręczne

1. Utworzyć i zastosować migrację PS-131 w lokalnym Supabase; po wygenerowaniu typów sprawdzić, że tabela `cookbook_recipes` i wszystkie RPC są obecne.
2. W środowisku staging uruchomić migrację przed wdrożeniem funkcji `admin`; potwierdzić, że `service_role` ma `SELECT/INSERT/UPDATE/DELETE` na tabeli i `EXECUTE` na pięciu RPC.
3. Zweryfikować w stagingu SQL-em, że `anon` i `authenticated` nie mają uprawnień do tabeli ani RPC oraz że RLS jest włączone.
4. Wykonać ręcznie scenariusze 1–13 na koncie administratora: pusta książka, wyszukiwanie, dodanie wielu wariantów, usunięcie, przeciąganie kolejności, utrata `PUBLIC`, soft-delete i ponowne dodanie po usunięciu relacji.
5. Sprawdzić dostęp bez roli `admin` oraz na koncie `authenticated`: strona i wszystkie endpointy muszą zwracać odpowiednio blokadę, bez ujawniania danych.
6. Zweryfikować, że istniejące książki PS-130 zachowują flagi publikacji/promocji i że nie pojawia się publiczny spis książek.
