# PS-141 — plan implementacji API

## Cel i zakres

Udostępnić administratorowi listę wszystkich książek z informacją, czy otwarty
publiczny wariant przepisu już należy do książki, oraz atomowe dopisanie wariantu
do wielu nowych książek. Nie zmieniać istniejącego API strony książki.

## Kontrakt

Rozszerzyć `shared/contracts/types.ts`:

- `AdminCookbookRecipeTargetDto`: `id`, `title`, `is_published`, `in_cookbook`.
- `GetAdminCookbookRecipeTargetsResponseDto`: `{ data: AdminCookbookRecipeTargetDto[] }`.
- `AddAdminRecipeToCookbooksCommand`: `{ recipe_id: number, cookbook_ids: number[] }`.
- `AddAdminRecipeToCookbooksResponseDto`: `{ added_cookbook_ids: number[] }`.

Endpointy w funkcji `admin`:

- `GET /admin/recipes/{recipeId}/cookbooks` — lista książek posortowana
  `created_at DESC, id DESC`; `in_cookbook` liczone dla dokładnie tego wariantu.
- `POST /admin/recipes/{recipeId}/cookbooks` — waliduje `recipe_id` z URL oraz
  unikalną, niepustą listę `cookbook_ids`; zwraca dodane identyfikatory.

Oba handlery zaczynają od `requireAdminContext`, używają schematów Zod, a
serwis korzysta wyłącznie z klienta `service_role`. Błędy mapować na istniejący
format `{ code, message, details }`: `401` dla wygasłej sesji, `403` dla braku
roli, `404` dla nieistniejącego przepisu/książki, `409` dla niedostępnego
wariantu lub istniejącego powiązania, pozostałe `500`.

## Baza i atomowość

Dodać migrację `supabase/migrations/{timestamp}_ps141_add_recipe_to_cookbooks.sql`.
Utworzyć funkcję `security definer` RPC przyjmującą `p_recipe_id bigint` i
`p_cookbook_ids bigint[]`. W jednej transakcji:

1. sprawdzić, że przepis istnieje, `deleted_at IS NULL` i `visibility = 'PUBLIC'`;
2. sprawdzić istnienie wszystkich książek;
3. odrzucić cały zestaw, jeśli którekolwiek powiązanie już istnieje;
4. pobrać `coalesce(max(position) + 1, 0)` osobno dla każdej książki i wstawić
   wariant na końcu, zachowując kolejność `cookbook_ids`;
5. zwrócić `added_cookbook_ids`.

Nie zmieniać publikacji, promocji, okładki ani istniejących pozycji. Klucz
`cookbook_recipes (cookbook_id, recipe_id)` oraz blokady/unikalność chronią
równoległe zapisy; konflikt wycofuje całą transakcję. Nadać RPC wyłącznie
`service_role`, wykonać `revoke all ... from public, anon, authenticated` i
kontrolę `has_function_privilege`. RLS tabel pozostaje bez polityk dla kont.

Lista książek może użyć zapytania serwisowego z `LEFT JOIN cookbook_recipes`,
bez paginacji i bez filtrowania po stronie API; filtr tytułu będzie lokalny w
widoku. Nie ujawniać książek ani członkostwa poza chronionym endpointem.

## Pliki i testy

- `supabase/functions/admin/admin.handlers.ts`, `admin.service.ts`,
  `admin.types.ts`: routing, walidacja, DTO i obsługa RPC.
- `supabase/functions/admin/admin-cookbook-recipe-targets.*` tylko jeśli
  rozdzielenie modułu poprawi czytelność; zachować konwencję funkcji `admin`.
- `shared/contracts/types.ts`.
- migracja oraz wygenerowane typy bazy.
- `src/app/core/services/admin-api.service.ts`: metody GET/POST.

Testy `deno test`:

- scen. 1–2: dostęp kontrolowany przez `requireAdminContext`; publiczny
  wariant akceptowany, prywatny/współdzielony/usunięty odrzucany.
- scen. 3: pełna lista obu typów książek i sortowanie.
- scen. 4: odpowiedź pusta oraz brak wpływu lokalnego filtra UI na API.
- scen. 5: poprawne `in_cookbook`.
- scen. 6: pusty zestaw odrzucony walidacją.
- scen. 7: atomowe dopisanie do jednej i wielu książek, pozycja na końcu,
  brak zmian danych książki.
- scen. 8: `409` dla każdego konfliktu i brak częściowego zapisu; `500` dla
  błędu nieznanego.
- scen. 9: tylko `recipe_id` z żądania, bez innych wariantów.
- scen. 10: `401/403`, RLS tabel i uprawnienia RPC dla `anon`/`authenticated`.
- scen. 11: kontrakt nie zawiera operacji usuwania ani zmiany kolejności.

Testy Vitest `AdminApiService`: poprawne ścieżki, body, mapowanie `401/403/409/500`
oraz brak danych odpowiedzi.

## Czynności ręczne

1. Uruchomić migracje lokalne, funkcję `admin` i frontend.
2. Zalogować się jako administrator i otworzyć publiczny przepis na
   `/explore/recipes/:id`; sprawdzić GET listy: szkice i publikacje są obecne,
   kolejność jest od najnowszej, a członkostwo jest prawidłowe.
3. Wysłać POST z jednym i kilkoma `cookbook_ids`; sprawdzić, że wariant trafia
   na koniec każdej książki, a pozycje, flagi i okładki nie zmieniają się.
4. Powtórzyć POST z prywatnym/usuniętym wariantem, nieistniejącą książką i
   istniejącym powiązaniem; potwierdzić `409` i brak częściowego dopisania.
5. Wywołać GET/POST bez JWT oraz jako konto bez roli `admin`; potwierdzić
   odmowę i brak dostępu do tabel/RPC z konta użytkownika.
6. Zweryfikować `deno test`, `deno lint` i `deno check` dla zmienionych funkcji
   oraz `ng lint`/`ng build` po implementacji frontendowej.

## Założenia

1. Jeden endpoint POST przyjmuje wariant i listę książek, bo tylko taki kontrakt
   gwarantuje atomowość między książkami; rekomendacja: nie wykonywać wielu POST-ów.
2. `in_cookbook` jest zwracane dla wszystkich książek, a filtr tytułu działa
   wyłącznie w przeglądarce; rekomendacja: jednorazowa lista bez paginacji zgodnie
   z historyjką.
3. `position` wylicza się pod blokadą/unikalnością w RPC; rekomendacja: zachować
   istniejący mechanizm dopisywania z PS-131.
4. Komunikat domenowy `409` jest rozróżniany przez frontend na błąd zestawu,
   natomiast API nie ujawnia, który element ujawnił konflikt.
5. Nie dodaje się osobnego endpointu do usuwania; usuwanie pozostaje na stronie
   książki.
