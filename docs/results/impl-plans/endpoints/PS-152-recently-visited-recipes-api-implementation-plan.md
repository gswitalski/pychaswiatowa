# PS-152 — plan implementacji API

## Zakres i decyzja architektoniczna

Dwie zmiany w funkcji `recipes`:

1. Nowy odczyt `GET /functions/v1/recipes/recently-visited` — jeden RPC
   `get_recently_visited_recipes` agreguje całą historię zalogowanego
   użytkownika (grupowanie po `recipe_family_id`, dostęp, deduplikacja,
   kolejność) i zwraca maks. 4 „ostatnie” + 4 „najczęstsze”. Brak nowej
   tabeli i nowego indeksu.
2. Opt-out zapisu wejścia `?record_visit=false` w `GET /recipes/{id}` i
   `GET /explore/recipes/{id}` (kryterium 15; naprawa niezgodności z PS-150).

Tabela `recipe_detail_visits` jest niedostępna dla `authenticated`, więc RPC
woła klient `service_role`, a `p_user_id` pochodzi wyłącznie z JWT.

## Pliki

Nowe:
- `supabase/migrations/20261213210000_ps152_recently_visited_recipes.sql` —
  RPC (timestamp większy od `20261213200000`).
- `supabase/functions/recipes/recipes.recently-visited.ts` — serwis
  (`getRecentlyVisitedRecipes`) i mapowanie wierszy RPC na DTO.
- `supabase/functions/recipes/recipes.recently-visited.test.ts` — testy
  jednostkowe serwisu i handlera (mock klienta/RPC).
- `supabase/functions/recipes/recipes.recently-visited.rpc.test.ts` — test
  RPC na lokalnej bazie wg wzorca `admin/admin-recipes.rpc.test.ts`
  (guard `evaluateLocalDbGuard`, `ignore` gdy baza niedostępna).

Modyfikowane:
- `supabase/functions/recipes/recipes.handlers.ts` — `handleGetRecentlyVisited`,
  routing, opt-out w `handleGetRecipeById`; komentarz nagłówkowy `index.ts`.
- `supabase/functions/explore/explore.handlers.ts` — opt-out zapisu.
- `supabase/functions/_shared/recipe-visits.ts` (+ `.test.ts`) —
  `shouldRecordRecipeDetailVisit(req: Request): boolean`.
- `shared/contracts/types.ts` — DTO poniżej.
- `shared/types/database.types.ts`, `supabase/functions/_shared/database.types.ts`
  — wygenerować z lokalnej bazy; `project-reference.md` nie edytować ręcznie.

## Endpoint i kontrakt

`GET /recipes/recently-visited` — role: `user`, `premium`, `admin` (każdy
zalogowany, bez specjalnych uprawnień admina). Bez JWT `401`; metoda inna niż
GET/OPTIONS `405`; błąd RPC `500 INTERNAL_ERROR` (bez częściowych danych);
brak historii `200` z pustymi listami. Brak parametrów query (ignorowane).
`Cache-Control: no-store`.

Routing: sprawdzić `/\/recipes\/recently-visited\/?$/` **przed**
`extractRecipeIdFromPath` (jak `feed`), a `recipeId` ustawiać na `null` dla tej
ścieżki, inaczej trafi do walidacji ID (`400`).

```ts
export interface RecentlyVisitedRecipeDto {
    id: number;                 // wariant otwierany przez kartę
    name: string;
    image_path: string | null;
    category_id: number | null;
    category_name: string | null;
    visibility: RecipeVisibility;
    is_owner: boolean;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    is_favorite: boolean;
    variant_name?: string | null;      // tylko gdy grupowanie wariantów dozwolone
    active_variant_count?: number;     // j.w.
}
export interface RecentlyVisitedRecipesResponseDto {
    recent: RecentlyVisitedRecipeDto[];     // 0–4
    frequent: RecentlyVisitedRecipeDto[];   // 0–4, bez przepisów z `recent`
}
```

Odpowiedź nie zawiera wejść, dat, liczników ani danych innych osób.

## RPC i migracja

`public.get_recently_visited_recipes(p_user_id uuid, p_recent_limit integer
default 4, p_frequent_limit integer default 4)`; `language sql`/`plpgsql`,
`security definer`, `set search_path = public`. Walidacja: `p_user_id` not null,
limity 1–8, inaczej `raise exception ... using errcode = '22023'`.
Zwraca wiersze `bucket text ('recent'|'frequent')`, `rank integer` oraz pola
karty (kategoria z `categories`, `active_variant_count`).

Algorytm (CTE):
1. Wejścia: `visitor_user_id = p_user_id and visitor_kind = 'user'`
   (indeks `(visitor_user_id, visited_at desc)`).
2. Join `recipes r on r.id = v.recipe_id` **bez** filtra `deleted_at` (wejścia
   na usunięty wariant liczą się do przepisu, GWT 3) i grupowanie po
   `r.recipe_family_id`: `visit_count`, `last_visited_at`, `last_visit_id`
   (id wpisu z `visited_at desc, id desc`), `last_recipe_id` (wariant
   ostatniego wejścia), `first_recipe_id = min(r.id)`.
3. Cel karty — `cross join lateral` (inner) po aktywnych, dostępnych
   wariantach rodziny; brak wiersza = rodzina pominięta (GWT 7–8):
   ```sql
   where r2.recipe_family_id = fam.family_id and r2.deleted_at is null
     and (r2.user_id = p_user_id or r2.visibility = 'PUBLIC')
   order by (r2.id = fam.last_recipe_id) desc, r2.is_default desc,
            r2.sort_order asc, r2.id asc limit 1
   ```
   `is_owner = (r2.user_id = p_user_id)`; `active_variant_count` = liczba
   aktywnych wariantów rodziny.
4. `recent`: kolejność `last_visited_at desc, last_visit_id desc`, limit.
5. `frequent`: rodziny spoza `recent`, kolejność `visit_count desc,
   last_visited_at desc, last_visit_id desc, first_recipe_id asc`, limit
   (deduplikacja po filtrze dostępu, więc zastępuje ją kolejny przepis).

`revoke all on function ... from public, anon, authenticated;`
`grant execute on function ... to service_role;` oraz blok `do $$` z
`has_function_privilege` (błąd, gdy `anon`/`authenticated` mogą wywołać albo
`service_role` nie może). Nie usuwać przeciążeń spoza repozytorium.

Wydajność: zapytanie ograniczone do jednego użytkownika, agregacja po całej
jego historii (PK `recipes.id`, indeks `recipes_recipe_family_id_idx`). Nowego
indeksu nie dodawać bez pomiaru: `EXPLAIN ANALYZE` na ~50 tys. wejść jednego
użytkownika; jeśli > ~150 ms, zgłosić follow-up (np. tabela agregatów) — poza
PS-152.

## Serwis i handler

- Handler: `getAuthenticatedContext(req)` (401), `getIsAdmin(req)`, bez
  parametrów od klienta; log `info` z `userId` i liczebnościami.
- Serwis: `recipe_variants_allowed` (jak `getRecipes`) → gdy `false`, pola
  `variant_name`/`active_variant_count` pomijane (zgodnie z listą przepisów).
  RPC przez `createServiceRoleClient()`; `is_favorite` przez
  `getRecipeFlagsMap(client, ids, userId)` (`_shared/recipe-flags.ts`) dla
  wszystkich zwróconych id jednym zapytaniem. Mapowanie `Number(...)`, `null`
  dla pól opcjonalnych; błąd RPC → `ApplicationError('INTERNAL_ERROR')`.

## Opt-out zapisu wejścia

`shouldRecordRecipeDetailVisit(req)` zwraca `false` tylko dla dokładnie
`record_visit=false`; brak parametru lub inna wartość = zapis jak dziś (bez
nowego `400`, brak regresji). Oba handlery pomijają `recordRecipeDetailVisit`
przy `false`; odpowiedź i cache bez zmian. Parametr nie daje żadnych uprawnień
(może tylko pominąć wpis własnego wejścia).

## Testy `deno test` (numery = kryteria historyjki)

- Serwis/handler (mock): 1 (kształt 4+4), 2/13 (brak JWT → 401, RPC nie
  wołany), 3 (wariant docelowy z RPC przekazany jako `id`), 6–7 (puste listy
  `200`), 9 (RPC dostaje `user.id` z JWT, nie z query), 12 (błąd RPC → 500),
  pole `variant_*` pomijane przy wyłączonej fladze, `Cache-Control: no-store`,
  405 dla POST, routing `recently-visited` przed `/recipes/{id}`.
- RPC (lokalna baza): 1, 3 (suma wariantów, usunięty ostatnio oglądany →
  domyślny dostępny), 4 (deduplikacja, zastąpienie), 5 (remisy `recent` i
  `frequent`, brak okna czasowego), 6, 7, 8 (soft delete, prywatny cudzy,
  własny prywatny/SHARED widoczny), 9 (inni użytkownicy, goście, `null`
  użytkownik), `has_function_privilege`.
- 11: wpis zapisany przed odpowiedzią `GET /recipes/{id}` (`await` w
  handlerze) — test regresyjny kolejności; odpowiedź endpointu `no-store`.
- 14–15: `shouldRecordRecipeDetailVisit` (brak, `false`, `true`, `abc`),
  `handleGetRecipeById`/explore: `record_visit=false` nie woła insertu,
  bez parametru woła; dotychczasowe testy `recipe-visits.test.ts` zielone.

Komendy: `deno test --allow-env --allow-net supabase/functions/recipes/
supabase/functions/_shared/ supabase/functions/explore/`,
`deno check supabase/functions/recipes/index.ts
supabase/functions/explore/index.ts`, `deno lint` tych katalogów,
`npm run build`. Bez Playwright i `e2e/**`.

## Czynności ręczne

1. Lokalnie: `supabase migration up` (lub `db reset`), wygenerować typy bazy,
   uruchomić `supabase functions serve recipes explore`; test RPC wymaga
   lokalnej bazy (inaczej `ignore` = `NIE_WYKONANO`).
2. Wywołać `GET /functions/v1/recipes/recently-visited` z JWT zwykłego
   użytkownika (bez zapisywania tokenów/haseł) i bez JWT (`401`).
3. Wykonać pomiar `EXPLAIN ANALYZE` z sekcji wydajności; wynik opisać w
   podsumowaniu implementacji.
4. Produkcja: wdrożenie migracji i funkcji `recipes`/`explore` po
   zatwierdzeniu przez użytkownika (agent niczego nie wdraża zdalnie).

## Założenia i rekomendacje

- Opt-out (`record_visit=false`) jest w zakresie PS-152: ok. 10 linii kodu
  backendu + 3 wywołania frontu, domyślne zachowanie bez zmian, brak
  migracji; alternatywa (osobny bugfix PS-150) zostawiłaby sekcję
  z nieprawidłową kolejnością po samej edycji. Skutek uboczny: wpisy
  z edycji/normalizacji sprzed poprawki zostają (bez backfillu).
- Dostęp sprawdzany na poziomie rodziny: `visibility`/właściciel są kopią
  grupy (PS-108), więc dostępność jednego aktywnego wariantu = dostępność
  przepisu; wariant docelowy sprawdzany osobno.
- `recipe_family_id` jest `NOT NULL`, więc „przepis bez rodziny” nie wystąpi.
- Przy wyłączonej fladze wariantów karta otwiera ostatnio oglądany aktywny
  wariant, bez `?variant` (pola wariantów pominięte).
- Wejścia innych ról/adminów liczone jak zwykłego użytkownika.

## Historia zmian wymagań

Dodano kryterium 15 (opt-out zapisu wejścia), zaktualizowano zakres, otwartą
kwestię PS-150 i „Historię zmian” w historyjce PS-152.
