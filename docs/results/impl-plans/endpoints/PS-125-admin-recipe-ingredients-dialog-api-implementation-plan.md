# PS-125 — plan implementacji API

## Zakres

Plan obejmuje jeden odczyt administracyjny:
`GET /admin/recipes/{id}/ingredients` w Edge Function `admin`. Odpowiedź jest
jednym DTO z metadanymi wariantu, surową tablicą składników przepisu,
statusem normalizacji i nazwami znormalizowanymi. Nie zmienia się
`GET /admin/recipes`, odczyt właściciela ani istniejące migracje/RLS.

## Pliki do zmiany

- `shared/contracts/types.ts` — dodać wspólne DTO składników administracyjnych.
- `supabase/functions/admin/admin-recipes.types.ts` — typy i walidacja dodatniego
  `recipeId`.
- `supabase/functions/admin/admin-recipes.handlers.ts` — handler z kontrolą
  ścieżki i odpowiedzi.
- `supabase/functions/admin/admin-recipes.service.ts` — odczyt i walidacja
  danych przepisu oraz normalizacji.
- `supabase/functions/admin/admin.handlers.ts` — trasa przed ogólnym
  `/recipes`.
- `supabase/functions/admin/admin-recipes.ingredients.service.test.ts`,
  `admin-recipes.ingredients.handlers.test.ts` — testy `deno test`.

Nie dodawać migracji ani RPC: odczyt wykona serwisowym klientem dwa selekty
wewnętrznie, ale frontend wykona jedno żądanie.

## Kontrakt i przepływ

DTO `GetAdminRecipeIngredientsResponseDto`:

- `recipe_id: number`,
- `recipe_name: string`,
- `variant_name: string | null`,
- `ingredients: { type: 'header' | 'item'; content: string }[]`,
- `normalized_ingredients_status: 'PENDING' | 'READY' | 'FAILED'`,
- `normalized_names: string[]`.

Handler najpierw używa `requireAdminContext`, waliduje `id` jako dodatnią
liczbę całkowitą i wywołuje serwis. Router rozpoznaje
`/^\/recipes\/([^/]+)\/ingredients$/`, przed `/recipes`; tylko `GET` jest
dozwolony, a inne metody dostają 405.

Serwis pobiera z `recipes` wyłącznie potrzebne kolumny i wymusza
`id = recipeId`, `visibility = 'PUBLIC'`, `deleted_at IS NULL`. Brak wiersza
zwraca jednolity `NOT_FOUND` (także dla przepisu prywatnego, szkicu,
usuniętego i nieistniejącego). `ingredients` musi być tablicą poprawnych
obiektów `header`/`item` z tekstowym `content`; błędny zapis kończy się
`INTERNAL_ERROR`.

Gdy status jest `PENDING` albo `FAILED`, serwis zwraca pustą
`normalized_names`, ukrywając starszy zapis. Dla `READY` pobiera jeden wiersz
z `recipe_normalized_ingredients`; jego brak albo niepoprawne `items`/`name`
kończy się `INTERNAL_ERROR`, bez częściowej odpowiedzi. Dla statusu spoza
trzech wartości również zwraca `INTERNAL_ERROR`. Nazwy zachowują kolejność i
duplikaty; ilość i jednostka nie trafiają do DTO. Logować identyfikator,
status i wynik bez danych wrażliwych.

## Pokrycie scenariuszy i testy

- Scenariusze 3–4: test serwisu mapuje `header`/`item`, zachowuje kolejność,
  duplikaty i różne długości, a dla `READY` zwraca wyłącznie nazwy.
- Scenariusz 5: test serwisu dla `PENDING` i `FAILED` potwierdza pustą tablicę
  nazw mimo istniejącego starszego wiersza.
- Scenariusz 6: test serwisu zachowuje pustą tablicę składników oraz pustą
  tablicę nazw dla `READY` z pustym wynikiem.
- Scenariusz 7: testy serwisu/handlera sprawdzają brak wiersza przy `READY`,
  nieczytelny JSON, obcy status, błąd bazy oraz jednolity kod błędu bez
  urwanego DTO.
- Scenariusz 9: test handlera wymaga admina, a test serwisu odrzuca każdy
  niepubliczny/usunięty/nieistniejący przepis; istniejące testy listy
  potwierdzają brak zmian w `GET /admin/recipes`.
- Scenariusze 1–2, 8 i 10 nie wymagają dodatkowej logiki API; ich pełne
  pokrycie znajduje się w planie widoku.

Testy użyją wstrzykiwanego klienta z kontrolą wywołań `from/select/eq/is`,
mocków `requireAdminContext` i `assertEquals/assertRejects`; obejmą sukces,
walidację ID, 401/403, 404, 405, kolejność wywołań routera i brak zmiany
istniejącego endpointu. Uruchomić `deno test` dla zmienionych testów oraz
`deno lint` i `deno check` dla funkcji.

## Założenia

1. DTO zwraca pełne elementy składników, aby frontend mógł odfiltrować
   nagłówki zgodnie z R2; zwraca tylko `name` normalizacji, bez ilości i
   jednostki.
2. Odczyt używa klienta `service_role`, lecz filtr publiczności i soft-delete
   pozostaje jawny w serwisie i jest objęty testem.
3. R4 (trim i odrzucanie pustych wartości) pozostaje prezentacją widoku;
   API nie zmienia treści przechowywanego JSONB.
4. Błędy dostają istniejący format `handleError`; frontend pokazuje własny
   komunikat „Nie udało się wczytać składników.”.

## Czynności ręczne

1. Uruchomić lokalne Supabase i `admin` (`supabase start`,
   `supabase functions serve admin`).
2. Zalogować się lokalnie kontem administratora i uzyskać token zgodnie z
   `.env.local`; nie wpisywać sekretów do repozytorium.
3. Wywołać
   `GET http://localhost:54331/functions/v1/admin/recipes/{publicRecipeId}/ingredients`
   z nagłówkami `Authorization: Bearer <TOKEN>` oraz `apikey`.
4. Zweryfikować DTO dla `READY` z nagłówkami i duplikatami, `PENDING`, `FAILED`
   oraz `READY` bez wiersza normalizacji.
5. Powtórzyć wywołanie dla przepisu prywatnego, szkicu, usuniętego,
   nieistniejącego oraz tokenu bez roli `admin`; potwierdzić brak treści
   składników i właściwy błąd.
6. Zweryfikować, że `GET /admin/recipes` nie zawiera składników ani statusu,
   a `GET /recipes/{id}/normalized-ingredients` nadal zwraca dotychczasowy
   kontrakt ilości/jednostki.
7. Po implementacji uruchomić `deno test`, `deno lint` i `deno check` dla
   zmienionej funkcji. Status ręcznej weryfikacji wpisać jako
   `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
