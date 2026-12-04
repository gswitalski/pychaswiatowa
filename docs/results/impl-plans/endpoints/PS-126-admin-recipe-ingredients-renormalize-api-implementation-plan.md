# PS-126 — plan implementacji API

## Zakres

Plan dodaje administracyjne uruchomienie ponownej normalizacji wariantu z
okna PS-125. Odczyt `GET /admin/recipes/{id}/ingredients`, odczyt właściciela
oraz `POST /recipes/{id}/normalized-ingredients/refresh` pozostają bez zmian.
Nowa ścieżka jest chroniona rolą `admin` z JWT i obejmuje wyłącznie aktywne,
publiczne przepisy widoczne na `/admin/recipes`.

## Pliki do zmiany i dodania

- `shared/contracts/types.ts` — DTO odpowiedzi uruchomienia.
- `supabase/functions/admin/admin-recipes.types.ts` — typ DTO i walidacja ID.
- `supabase/functions/admin/admin-recipes.handlers.ts` — handler POST.
- `supabase/functions/admin/admin-recipes.service.ts` — wywołanie RPC i
  mapowanie odpowiedzi.
- `supabase/functions/admin/admin.handlers.ts` — router dla nowej, dłuższej
  ścieżki przed ogólnym `/recipes`.
- `supabase/migrations/{timestamp}_ps126_admin_normalized_ingredients_refresh.sql`
  — administracyjne RPC z uprawnieniami `service_role`.
- `supabase/functions/admin/admin-recipes.service.test.ts`,
  `admin-recipes.handlers.test.ts` — testy `deno test`.

Nie zmieniać workera, promptu AI, limitów prób ani istniejącego RPC właściciela.

## Kontrakt i przepływ

Nowy endpoint:
`POST /admin/recipes/{id}/ingredients/normalize`.

Odpowiedź `AdminRecipeIngredientsNormalizationResponseDto`:

- `recipe_id: number`,
- `status: 'PENDING'`.

Handler najpierw wywołuje `requireAdminContext`, waliduje dodatnie całkowite
ID i przekazuje je do serwisu. Body jest ignorowane albo odrzucane jako
nieobsługiwane; administrator i przepis są ustalani wyłącznie z JWT oraz URL.
`GET` i inne metody dla tej ścieżki zwracają 405 zgodnie z obecnym routerem.

Serwis wywołuje nowe RPC, nie wykonuje kilku niezależnych zapisów. RPC:

1. pobiera przepis z `visibility = 'PUBLIC'` i `deleted_at IS NULL`;
2. przy braku wiersza zwraca `NOTFD`, tak samo dla prywatnego, usuniętego i
   nieistniejącego przepisu;
3. pobiera `recipes.user_id` i zapisuje go do `normalized_ingredients_jobs.user_id`;
4. dla `READY` albo `FAILED` ustawia przepis na `PENDING`, zeruje timestamp i
   przez `INSERT ... ON CONFLICT (recipe_id)` resetuje istniejące zadanie;
5. dla `PENDING` zwraca `PENDING` bez resetowania zadania ani tworzenia
   kolejnego wiersza. Unikalny indeks `recipe_id` pozostaje ochroną
   współbieżności; RPC musi wykonywać operację atomowo;
6. ustawia `next_run_at = now()`, `attempts = 0`, `last_error = null` tylko
   przy rzeczywistym ponownym zakolejkowaniu.

Pole `user_id` zadania oznacza autora przepisu, nie administratora. To zachowuje
dotychczasową semantykę workera: `user_id` służy do logów i parametrów
normalizacji, a nie do nadawania uprawnień administratorowi. RPC nie przyjmuje
tego pola od klienta i nie ufa body.

Weryfikacja migracji: `normalized_ingredients_jobs.status` ma już wartości
`PENDING`, `RUNNING`, `RETRY`, `DONE`, `FAILED`; `RETRY` jest dopuszczony przez
constraint, indeks `...status_next_run` i `claim_normalized_ingredients_jobs`.
Nowa migracja nie dodaje ani nie zmienia statusu `RETRY`. Przy ponownym
zakolejkowaniu resetuje zadanie także z `RETRY`, a worker nadal stosuje
dotychczasowy backoff i limit pięciu prób.

RPC ma `SECURITY DEFINER`, `set search_path = public`, `revoke all` dla
`public, anon, authenticated`, jawny `grant execute` wyłącznie dla
`service_role` oraz asercję `has_function_privilege`. Serwisowy klient jest
używany dopiero po wcześniejszej kontroli admina w handlerze. Błędy mapować
przez istniejący `ApplicationError`/`handleError`; logować administratora,
recipe ID, status poprzedni i wynik bez danych składników.

## Pokrycie scenariuszy i testy

- Scenariusze 1–3: test handlera wymaga admina, waliduje ID i test serwisu
  mapuje odpowiedź `PENDING`.
- Scenariusz 8: test RPC/serwisu potwierdza brak ponownego resetu przy
  `PENDING`; test współbieżności migracji sprawdza jeden job po unikalnym
  `recipe_id`.
- Scenariusz 9: test błędu RPC/sieci mapuje uruchomienie na błąd bez częściowej
  odpowiedzi.
- Scenariusz 11: testy odrzucają brak admina oraz przepis prywatny, szkic,
  usunięty i nieistniejący; potwierdzają brak zmian statusu przy odmowie.
- Scenariusz 12: istniejące testy GET admina i właścicielskiego POST pozostają
  zielone; test nowej ścieżki potwierdza, że `user_id` pochodzi z autora.
- Testy migracji/RPC sprawdzają `RETRY` jako status istniejący, `next_run_at`
  gotowe do claim oraz reset `attempts`/`last_error` tylko dla nowego enqueue.

Uruchomić `deno test` dla zmienionych testów, `deno lint` i `deno check` dla
funkcji. Nie planować E2E.

## Założenia

1. Ścieżka `POST /admin/recipes/{id}/ingredients/normalize` jest osobnym
   endpointem administracyjnym, aby nie rozszerzać własnościowego POST.
2. Odpowiedź nie zwraca statusu kolejki ani `job_id`; frontend używa istniejącego
   odczytu składników PS-125 jako jedynego źródła statusu.
3. Żądanie na `PENDING` jest bezpiecznym no-opem i zwraca sukces `PENDING`;
   przypadek `RETRY` dotyczy kolejki, lecz status przepisu pozostaje `PENDING`,
   więc również nie jest resetowany z poziomu drugiego żądania.
4. Publiczny, nieusunięty zakres jest sprawdzany w RPC, mimo że lista i
   handler mają ten sam zakres; chroni to przed wyścigiem i bezpośrednim
   użyciem funkcji.
5. RPC administracyjne nie zmienia RLS tabel; dostęp do niego ma wyłącznie
   funkcja Edge przez `service_role`.

## Czynności ręczne

1. Uruchomić lokalne Supabase i funkcję `admin`.
2. Dla administratora wywołać POST dla przepisu `READY` i `FAILED`; sprawdzić
   `PENDING`, wyzerowanie timestampu i pojedynczy rekord kolejki.
3. Powtórzyć POST przy `PENDING` oraz dla dwóch szybkich żądań; sprawdzić brak
   drugiego zadania i brak ponownego zerowania prób w istniejącym jobie.
4. Poczekać na worker: sprawdzić przejścia `RETRY` → `RUNNING` → `DONE` albo
   `FAILED`, bez zmiany kodu workera.
5. Sprawdzić odmowy dla tokenu bez roli admin oraz przepisu prywatnego,
   usuniętego i nieistniejącego, a także brak zmian w endpointach właściciela.
6. Status ręcznej weryfikacji po implementacji oznaczyć jako `PASS`, `FAIL`,
   `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Aktualizacja (2026-12-04): PENDING resetuje zadanie

Zastępuje zapisy o no-opie przy `PENDING`. Nowa migracja
`20261204235500_ps126_admin_normalized_ingredients_refresh_pending.sql`
(`create or replace` tego samego RPC, ponowne `revoke`/`grant` i asercja
uprawnień) resetuje zadanie (`status='PENDING'`, `attempts=0`,
`last_error=null`, `next_run_at=now()`) również gdy przepis ma status
`PENDING`. Wyjątek: zadanie `RUNNING` z `updated_at` młodszym niż 10 minut
nie jest zmieniane (odpowiedź nadal `PENDING`); starsze `RUNNING` uznajemy za
zawieszone. Kontrakt endpointu bez zmian. Czynność ręczna: sprawdzić POST przy
`PENDING`/`RETRY` (reset prób) oraz przy świeżym `RUNNING` (bez zmian).
