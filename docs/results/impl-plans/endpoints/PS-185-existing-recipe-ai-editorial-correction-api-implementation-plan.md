# PS-185 — plan implementacji API

## Zakres

Nowy endpoint korekty edytorskiej bieżącego wariantu. Bez zapisu do bazy, bez migracji, bez nowego RPC i bez zmian RLS. `POST /ai/recipes/draft`, `PUT /recipes/{id}` i pula kredytów zostają. Kontrakt zapisu nie dostaje `text_origin` ani `diet_warning`.

## Pliki

- `shared/contracts/types.ts` — DTO żądania i odpowiedzi korekty
- `supabase/functions/ai/index.ts` — komentarz tras
- `supabase/functions/ai/ai.handlers.ts` — router i handler
- `supabase/functions/ai/ai.types.ts`, `ai.types.test.ts` — Zod
- `supabase/functions/ai/ai.service.ts`, `ai.service.test.ts` — prompt, merge, `changes_summary`
- nowy `supabase/functions/ai/ai-correct.test.ts` — własność, kredyty, kody
- bez zmian: `recipes`, migracje, `ai-credits.service.ts` (tylko wywołania istniejących `checkAndDeductCredits` / `refundCreditAfterFailure` / `deductCreditAfterSuccess`)

## Endpoint

`POST /functions/v1/ai/recipes/{id}/correct`

- JWT wymagany; role `user`, `premium`, `admin` z `app_metadata.app_role`
- `{id}` — dodatnia liczba całkowita bieżącego wariantu
- body: `{}` albo `{ "language": "pl" }`; treść przepisu **nie** idzie z klienta
- odpowiedź `200`: `{ draft, meta }` — `draft` jak `AiRecipeDraftDto` po merge; `meta.changes_summary?: string[]` (max 5, puste wpisy usunięte)
- nic nie zapisuje w `recipes`

Router: ścieżka `/recipes/{id}/correct` **przed** `/recipes/draft`. CORS już dopuszcza POST.

## Odczyt i własność

Klient `service_role` czyta `recipe_details`: `id, user_id, deleted_at, name, variant_name, description, ingredients, steps, tips, category_name, tags, servings, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_termorobot, is_grill, is_air_fryer`. Filtr `deleted_at IS NULL`.

Własność: `user_id` z JWT, nigdy z body. Cudzy, brak albo usunięty → `404` (ten sam komunikat co wariant: brak dostępu), bez treści i **przed** kredytem. Flaga `recipe_variants` i limit 10 **nie** obowiązują — korekta nie tworzy wariantu.

Po modelu ponownie sprawdzić, że wariant nadal istnieje i należy do wołającego. Jeśli zniknął: `404`, zwrot kredytu, bez otwierania zapisu.

## Kredyty

Pula `draft`. Kolejność: JWT → Zod → własność → `checkAndDeductCredits` → model → sukces albo zwrot.

- sukces: 1 kredyt (admin bez limitu, jak dziś)
- `402` przy pustej puli, bez modelu
- błąd modelu, sieci, niepoprawny JSON, `422` walidacji treści: `refundCreditAfterFailure`
- `401`/`404`/`400`: kredyt nietknięty

## Prompt i merge

Osobny system prompt korekty (nie `variant_instruction`). Wejście: zserializowany zapisany wariant jako dane, nie polecenie. Język wyniku: polski. Dołączyć `getIngredientAndStepRulesPrompt()` oraz zasady opisu PS-34 z `getSystemPrompt`. PS-184 (łyżeczki, ułamki Unicode) obowiązuje.

Model:

- poprawia język i układ; tłumaczy na polski, gdy treść nie jest po polsku
- może przepisać opis według zasad szkicu; pusty opis może uzupełnić
- składniki i kroki: te same pozycje i czynności, tylko język i układ
- wskazówki: język istniejących; puste zostają puste; bez nowych
- uzupełnia tylko puste czasy, porcje, dietę, kategorię, tagi, kuchnię, trudność
- nie zmienia nazwy, nazwy wariantu, widoczności, zdjęcia ani flag urządzeń

Po odpowiedzi serwer **nadpisuje** wynik źródłem tam, gdzie historyjka zabrania zmiany:

- `name` = nazwa rodziny ze źródła; flagi `is_termorobot` / `is_grill` / `is_air_fryer` = źródło
- wypełnione `servings`, czasy, `diet_type`, `cuisine`, `difficulty`, `category_name`, niepuste `tags` zostają ze źródła
- puste wskazówki źródła → `tips_raw` puste
- `category_name` bez dopasowania do istniejącej kategorii zostaje w drafcie; formularz i tak zostawi puste `category_id`, jak przy szkicu
- `changes_summary`: max 5 punktów po polsku; brak listy nie psuje sukcesu

Odrzucenie semantyczne albo puste składniki/kroki po normalizacji → `422` + zwrot. Jakość „tych samych pozycji” nie jest twardym walidatorem; właściciel akceptuje w formularzu.

## Walidacja, role, błędy

Zod: `id` w ścieżce; body opcjonalne, `language` opcjonalny string. Rola z JWT.

| Kod | Kiedy |
|---|---|
| 200 | udana korekta |
| 400 | złe `id` albo body |
| 401 | brak/nieważny JWT |
| 402 | brak kredytu szkicu |
| 404 | brak, usunięty albo cudzy wariant |
| 422 | model/walidacja odrzuca treść |
| 500 | błąd modelu, sieci albo wewnętrzny |

`201`/`204`/`403`/`409` nie dotyczą tego endpointu. `403` zostaje przy `PUT` cudzego przepisu jak dziś. Brak nowej funkcji `security definer`.

`PUT /recipes/{id}` bez zmian: nie przyjmuje `text_origin`/`diet_warning`; zapis korekty ich nie ustawia.

## Testy `deno test`

- GWT 2, 11: handler woła model tylko dla własnego aktywnego wariantu; odpowiedź 200 bez zapisu; drugi sukces znów rezerwuje kredyt
- GWT 3: prompt korekty zawiera reguły składników/kroków PS-184, opis PS-34, zakaz zmiany składu poza językiem i układem, tłumaczenie na polski; merge nie dopisuje wskazówek gdy źródło puste
- GWT 4: wypełnione metadane i flagi wracają ze źródła; puste mogą przyjść z modelu
- GWT 5: `draft.name` i flagi po merge = źródło
- GWT 8: `402` bez modelu; admin bez potrącenia; sukces nie-admina woła deduct
- GWT 9: błąd modelu/`422` woła refund; brak refundu przy 404 przed modelem
- GWT 10: brak JWT → 401; cudzy/usunięty → 404 przed kredytem; usunięcie w trakcie → 404 + refund
- GWT 12: handler i merge nie zwracają ani nie zapisują `text_origin`/`diet_warning`
- regresja: `POST /ai/recipes/draft` i źródło `variant_instruction` bez zmian kontraktu

Komendy: `deno test --allow-all --unstable --node-modules-dir=none supabase/functions/ai/ai.types.test.ts supabase/functions/ai/ai.service.test.ts supabase/functions/ai/ai-correct.test.ts`; `deno lint` w zmienionym zakresie; `deno check` funkcji `ai`.

## Pokrycie GWT

| GWT | Plan |
|---|---|
| 1 | widoki: przycisk |
| 2 | API 200 + widoki: formularz, loading |
| 3–5 | API prompt/merge + widoki: pola poza AI |
| 6–7 | widoki: PUT / Anuluj (API zapisu bez zmian) |
| 8–10 | API kredyty/dostępu + widoki: dialog i błąd |
| 11 | API bieżący wariant + widoki: ponowienie |
| 12 | API brak pól pochodzenia + widoki: brak etykiety |

## Czynności ręczne

1. Lokalnie, z kluczem modelu: właściciel z kredytem woła `POST /ai/recipes/{id}/correct` na własnym wariancie; sprawdzić 200, brak zmiany wiersza w bazie i spadek puli `draft` o 1. Bez klucza: `NIE_WYKONANO` z powodem.
2. Pusta pula → 402; admin-właściciel → 200 bez spadku; cudzy i usunięty → 404 bez modelu.
3. Po błędzie modelu (albo atrapie) kredyt wraca. Po sukcesie `PUT` nie zmienia `text_origin`/`diet_warning`.
4. Status zapisać jako `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`. Bez wdrożenia zdalnego. Sekret modelu już jest w środowisku funkcji `ai`; nowy sekret nie jest potrzebny.

## Założenia

- Osobny `POST …/correct`, nie nowe `source` draftu: inne reguły merge i brak tworzenia wariantu.
- Cudzy i usunięty maskowane `404`, jak odczyt wariantu do AI.
- Merge po stronie serwera; formularz dodatkowo nie nadpisuje nazwy, nazwy wariantu, widoczności, zdjęcia i flag.
- Brak migracji produkcyjnej i brak nowego sekretu.
