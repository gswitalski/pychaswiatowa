# PS-151 — plan implementacji API

## Zakres i decyzja architektoniczna

Rozszerzyć istniejący `GET /functions/v1/admin/recipes` o licznik udanych
wejść na szczegóły dla konkretnego `recipes.id`. Licznik ma być wyliczany
z `recipe_detail_visits`, bez okna czasowego i bez grupowania po
`recipe_family_id`. Nie dodawać endpointu ani osobnego odczytu: wartość ma
wejść do tego samego RPC/odczytu co pozostałe kolumny listy.

Dodać sortowanie `visit_count` po całej przefiltrowanej liście, przed
paginacją. Kierunek `asc`/`desc` dotyczy licznika, a remis rozstrzyga
`recipes.id asc`. Domyślny sort pozostaje `created_at desc`, a pozostałe
filtry, role i kontrakt paginacji pozostają bez zmian.

## Pliki i obiekty

Nowe:
- `supabase/migrations/{timestamp}_ps151_admin_recipe_visit_count.sql` —
  rozszerzenie obu wariantów RPC listy admina (`admin_get_recipes_page` oraz
  `admin_get_recipes_page_v2`) o agregat i sortowanie.

Modyfikowane:
- `supabase/functions/admin/admin-recipes.types.ts` — `visit_count` w DTO oraz
  `visit_count` w dozwolonych polach sortowania.
- `supabase/functions/admin/admin-recipes.service.ts` — typ surowego wiersza,
  bezpieczne mapowanie licznika i przekazanie sortowania przez istniejący
  mechanizm.
- `supabase/functions/admin/admin-recipes.service.test.ts`,
  `admin-recipes.handlers.test.ts` i testy RPC/migracji — licznik, sortowanie,
  zero, remisy i regresja dotychczasowych filtrów.
- `shared/contracts/types.ts` — `AdminRecipesSortBy` oraz
  `AdminRecipeListItemDto`.
- `shared/types/database.types.ts` i
  `supabase/functions/_shared/database.types.ts` — wygenerować z lokalnej
  bazy; nie edytować ręcznie `project-reference.md`.

Nie zmieniać tabeli `recipe_detail_visits`, zapisu wejść, RLS listy ani
istniejącego RPC `admin_get_recipe_detail_visits`.

## Endpoint, kontrakt i uprawnienia

Istniejący endpoint:

`GET /admin/recipes?page=1&page_size=25&sort_by=visit_count&sort_dir=asc`

Role: administrator; bez sesji `401`, bez roli `admin` `403`, niepoprawne
parametry `400 VALIDATION_ERROR`, błąd bazy `500`. Odpowiedź zachowuje
`data`, `pagination` i `sorting`, a każdy element `data` otrzymuje:

```text
visit_count: number
```

`visit_count` jest liczbą wszystkich zapisanych wierszy
`recipe_detail_visits` z `recipe_id = recipes.id`; dla braku wpisów wynosi
`0`. Wpisy innych wariantów rodziny nie są uwzględniane. Przepis prywatny,
niepubliczny lub miękko usunięty nadal jest odrzucany przez istniejący zakres
RPC.

Parser Zod dopuszcza wyłącznie `visit_count` dodatkowo do obecnych wartości
`sort_by`; `sort_dir` pozostaje `asc`/`desc`. Nie dodawać filtra po liczbie
wejść ani nowych parametrów query.

## Migracja, RPC i wydajność

W obu RPC dodać do wiersza agregat:

```sql
(select count(*)::bigint
 from public.recipe_detail_visits v
 where v.recipe_id = r.id) as visit_count
```

Agregat musi być dostępny przed filtrowaniem/sortowaniem i nie może zmienić
`total_items`. Dla sortowania `visit_count` użyć `visit_count asc/desc`,
następnie `id asc`; dla pozostałych pól zachować bieżące reguły i tie-breaker.
Wariant `v2` zachowuje `variant_name` i `active_variant_count`.

Migracja ma wykonać `create or replace function` z pełną aktualną sygnaturą,
zaktualizować `returns table`, powtórzyć:
`revoke all ... from public, anon, authenticated` oraz
`grant execute ... to service_role`, a następnie sprawdzić
`has_function_privilege` dla `anon`, `authenticated` i `service_role`.
Nie usuwać przeciążeń spoza repozytorium. Przed ewentualnym indeksem ocenić
plan zapytania; istniejący indeks zaczynający się od `recipe_id` wspiera
agregację, więc nie dodawać nowego indeksu bez pomiaru.

## Walidacja, mapowanie i testy Deno

- Walidacja odbywa się po `requireAdminContext`, tak jak dziś; nie ufać roli
  z query ani body.
- `visit_count` mapować jako bezpieczną nieujemną liczbę całkowitą; `null`,
  NaN lub wartość niepoprawna z RPC ma kończyć się błędem wewnętrznym, a nie
  udawać poprawnego wyniku.
- Testy obejmują scenariusze 1–2: licznik tylko dla `recipes.id`, wszystkie
  zapisane wejścia, gość/użytkownik/usunięte konto i zero.
- Scenariusz 3: filtrowanie przed liczeniem `total_items`, sortowanie rosnące
  i malejące, pierwsze kliknięcie `asc`, remis po niższym ID, paginacja oraz
  domyślne `created_at desc`.
- Scenariusz 4–5: zakres publiczny/admin, soft delete bez przejęcia wpisów
  przez inny wariant.
- Scenariusz 6: odpowiedź z licznikiem w loading/error nie zmienia istniejących
  kodów błędów; regresja wszystkich dotychczasowych sortowań i filtrów.

Uruchomić odpowiednie `deno test --allow-env --allow-net
supabase/functions/admin/`, test RPC na lokalnej bazie, `deno check
supabase/functions/admin/index.ts`, `deno lint supabase/functions/admin` oraz
`npm run build`. Nie planować Playwright ani `e2e/**`.

## Czynności ręczne

1. Uruchomić lokalne Supabase i funkcję `admin`. Przygotować co najmniej trzy
   publiczne warianty, w tym dwa w jednej rodzinie, z odpowiednio: zerem,
   różną liczbą wejść i remisem; dodać wpisy gościa, użytkownika,
   administratora, odświeżenia oraz wpis wariantu rodzeństwa.
2. Jako administrator wywołać `GET /functions/v1/admin/recipes` bez sortowania
   i potwierdzić licznik per wariant, zero oraz brak sumowania rodziny.
3. Powtórzyć odczyt z `sort_by=visit_count` dla `asc` i `desc`, na więcej niż
   jednej stronie, z aktywnym filtrem; sprawdzić pierwszeństwo niższego ID
   przy remisie i powrót na stronę pierwszą po zmianie sortowania.
4. Ustawić wariant jako prywatny albo miękko usunąć, ponowić listę i
   potwierdzić zniknięcie wiersza bez przeniesienia jego wejść na rodzeństwo.
5. Powtórzyć żądanie bez sesji oraz z rolą `user`/`premium`; oczekiwane są
   odpowiednio `401/403`. Nie zapisywać tokenów ani haseł. Statusy oznaczyć
   jako `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Nazwa pola transportowego to `visit_count`, zgodna z istniejącymi
  `ratings_count` i `average_rating`.
- Licznik jest migawką z chwili pobrania listy; nowe wejście nie aktualizuje
  już pobranej odpowiedzi i nie wymaga realtime.
- Agregacja liczy każdy zapisany wiersz, także po usunięciu konta lub
  wariantu; zakres listy decyduje wyłącznie o widoczności wiersza.
- Obsługa `admin_get_recipes_page` i `admin_get_recipes_page_v2` pozostaje
  równoległa, aby flaga wariantów nie zmieniała kontraktu listy.

## Historia zmian wymagań

Brak zmian historyjki PS-151.
