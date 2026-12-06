# PS-133 — plan implementacji API

## Cel i granice

Rozszerzyć istniejącą odpowiedź szczegółów książki o `image_path` wariantu.
Nie powstaje nowy endpoint, nie zmienia się ścieżka HTTP, wyszukiwanie ani
polityki RLS. Scenariusze 1–3, 6, 8, 9 i 11 są pokryte przez istniejący
odczyt szczegółów, odpowiedź dodawania i niezmienione operacje kolejności.

## Założenia

1. Zakres API dotyczy wyłącznie listy wariantów na `/admin/cookbooks/:id`,
   dostępnej dla roli `admin`; gość, `user` i `premium` nie otrzymują danych.
2. Wiersz jest identyfikowany przez `cookbook_recipes.recipe_id`, a zdjęcie
   pochodzi z `recipes.image_path` tego konkretnego wariantu. Dwa warianty
   tego samego tytułu mogą mieć różne wartości.
3. `image_path` jest nullable i jest dodawany równocześnie do kontraktu
   `shared/contracts/types.ts` oraz typów funkcji `admin`.
4. Odpowiedź dodawania przepisów pobiera szczegóły przez ten sam RPC, więc
   nowe wiersze mają identyczny kształt jak w GET. Wyszukiwanie pozostaje
   bez ścieżki obrazu.
5. Bucket `recipe-images` jest publiczny, ale API zwraca ścieżkę, nie buduje
   URL i nie zmienia polityk Storage ani RLS tabel.
6. Usunięcie i zmiana kolejności nie odczytują ponownie listy; lokalne UI
   zachowuje DTO wiersza, w tym zdjęcie.
7. Usunięty lub niepubliczny przepis może zachować `image_path`; API zwraca ją
   wtedy tak samo jak dla aktywnego wariantu. Przy braku przepisu zwraca null.
8. Istniejące kody błędów, walidacja Zod, `service_role`, granty/revoke oraz
   reguły `security definer` pozostają źródłem zachowania poza zmianą pola.

## Pliki

- `supabase/migrations/{timestamp}_ps133_admin_cookbook_recipe_image_path.sql`
  — przebudowa RPC `admin_get_cookbook_with_recipes` i kontrola uprawnień.
- `supabase/functions/admin/admin.types.ts` — pole w typach funkcji oraz
  walidacja/mapowanie kształtu odpowiedzi bez zmian w wyszukiwaniu.
- `supabase/functions/admin/admin.service.ts` — pole w wierszu RPC i mapperze.
- `shared/contracts/types.ts` — pole w `AdminCookbookRecipeDto`.
- `supabase/functions/admin/admin-cookbooks.service.test.ts` — testy mapowania
  i odpowiedzi po dodaniu.
- `supabase/functions/admin/admin-cookbooks.types.test.ts` — regresja typów i
  istniejącej walidacji.

## API i autoryzacja

Pozostają:

- `GET /functions/v1/admin/cookbooks/:id` (200) — tylko JWT z
  `app_metadata.app_role = admin`; zwraca `data.cookbook` i `data.recipes`,
  a każdy wiersz ma `image_path: string | null`.
- `POST /functions/v1/admin/cookbooks/:id/recipes` (201) — ten sam kontrakt
  `AddAdminCookbookRecipesResponseDto`; po atomowym dodaniu pobiera szczegóły
  przez tę samą funkcję RPC, więc nowe wiersze mają `image_path`.
- `GET /functions/v1/admin/cookbooks/:id/recipes` (200) — bez `image_path`;
  okno wyszukiwania pozostaje bez zdjęć.
- `DELETE .../recipes/:recipeId` (204) i `PUT .../recipes/order` (204) —
  bez zmian; frontend zachowuje lokalne DTO i nie pobiera listy ponownie.

`requireAdminContext` pozostaje pierwszą kontrolą w handlerach. Kody błędów
pozostają: 400 dla złego id/body, 401 bez sesji, 403 bez roli admin, 404 dla
brakującej książki, 409 dla konfliktu dodawania/kolejności oraz 500 dla błędu
RPC. 201 i 204 pozostają bez zmian. Nie przewiduje się 402 ani 422.

## DTO, kontrakty i mapowanie

W obu definicjach `AdminCookbookRecipeDto` dodać:

```ts
image_path: string | null;
```

W typie wewnętrznego wiersza RPC dodać nullable `image_path`; mapper ma
przenosić wartość bez normalizacji. `null` jest wynikiem braku ścieżki.
`AdminCookbookRecipeSearchDto` pozostaje bez tego pola. Nie zmieniać DTO
książki, komend dodawania ani kolejności.

## Migracja, RPC i uprawnienia

W nowej migracji użyć `create or replace function
public.admin_get_cookbook_with_recipes(bigint)` z dotychczasową sygnaturą,
`language plpgsql`, `security definer`, `set search_path = public`. W obiekcie
wiersza JSON dodać `image_path: r.image_path`; `left join recipes` pozostaje,
aby usunięty lub brakujący przepis zwracał wiersz z `null`. Odczyt pochodzi
z właściwego `cr.recipe_id`, więc warianty tego samego tytułu nie dzielą
zdjęcia.

Po `create or replace` ponowić jawnie:

```sql
revoke all on function public.admin_get_cookbook_with_recipes(bigint)
    from public, anon, authenticated;
grant execute on function public.admin_get_cookbook_with_recipes(bigint)
    to service_role;
```

Migracja ma wykonać kontrolę `has_function_privilege` dla `anon` i
`authenticated`, analogiczną do PS-131. Nie zmieniać tabel, indeksów, RLS
`cookbook_recipes`, RLS `recipes` ani polityk bucketa `recipe-images`.
Funkcja admin nadal czyta przez klienta `service_role`.

## Walidacja i błędy

Nie dochodzi nowy input, więc istniejące schematy Zod i walidacja ścieżek
pozostają bez zmian. Jeśli RPC zwróci nieoczekiwany kształt, istniejący mapper
ma nadal zwrócić `INTERNAL_ERROR`; `image_path` może być wyłącznie stringiem
albo `null` z danych RPC. Błąd obrazu jest wyłącznie odpowiedzialnością UI,
nie zmienia odpowiedzi ani stanu strony.

## Testy jednostkowe `deno test`

- scenariusz 1: mapper zwraca `image_path` dla wiersza;
- scenariusz 2: dwa warianty zachowują dwie różne ścieżki;
- scenariusz 3: po `admin_add_cookbook_recipes` następuje ten sam odczyt
  szczegółów, a odpowiedź zawiera ścieżki nowych wierszy;
- scenariusz 4: `null` z RPC jest zachowane jako `null` (adresowanie należy
  do widoku);
- scenariusz 6: wiersz usunięty/niepubliczny zachowuje ścieżkę albo `null`;
- scenariusz 8: kolejność nie modyfikuje `image_path` i rollback UI nie wymaga
  dodatkowego API;
- scenariusz 9: odpowiedź pustej listy pozostaje `recipes: []`;
- scenariusz 11: istnieją testy handlera/autoryzacji dla 401/403 oraz test
  migracyjny potwierdza brak execute dla anon/authenticated; RLS pozostaje
  bez zmian;
- regresja: wyszukiwanie nadal zwraca DTO bez `image_path`.

## Komendy weryfikacji

```text
deno test --allow-env --allow-net supabase/functions/admin/admin-cookbooks.types.test.ts supabase/functions/admin/admin-cookbooks.service.test.ts
deno lint supabase/functions/admin
deno check supabase/functions/admin/admin.types.ts supabase/functions/admin/admin.service.ts supabase/functions/admin/admin.handlers.ts
supabase db reset
```

`supabase db reset` wykonać tylko w lokalnym środowisku testowym; nie wdrażać
zdalnie w ramach tej historyjki.

## Czynności ręczne

Brak. Migracja, kontrakty i testy są zmianą kodu repozytorium. Po implementacji
zespół może uruchomić zwykły proces migracji produkcyjnych, ale nie jest to
czynność wymagana do wykonania planu i nie obejmuje konfiguracji sekretów,
zewnętrznych usług ani ręcznej zmiany polityk.
