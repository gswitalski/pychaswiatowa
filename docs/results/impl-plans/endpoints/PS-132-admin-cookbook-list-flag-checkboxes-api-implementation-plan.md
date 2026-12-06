# PS-132 — plan implementacji API

## Zakres i decyzje

- Rozszerzyć istniejącą funkcję Edge `admin`; każdy handler zaczyna od `requireAdminContext`, a rola pochodzi wyłącznie z JWT `app_metadata.app_role`.
- Dodać `PATCH /admin/cookbooks/:id/flags` z komendą `{ flag, value }`. `flag` może być wyłącznie `is_published` albo `is_promoted`; żądanie zmienia dokładnie jedną kolumnę.
- Aktualizować `cookbooks` przez klienta `service_role`, po wcześniejszej walidacji identyfikatora i whitelisty pola. Nie dodawać RPC ani polityk RLS: tabela pozostaje niedostępna dla `anon` i `authenticated`, a backend jest jedyną warstwą zapisu.
- Sukces zwraca `{ data: { id, flag, value } }`, bez drugiej flagi. Dzięki temu frontend może zastosować spóźnioną odpowiedź tylko do właściwego checkboxa.
- Brak rekordu mapować na `404` z komunikatem „Nie znaleziono książki.”; `401`/`403` i pozostałe błędy korzystają ze wspólnego `handleError`.

## Pliki

### Nowe

- `supabase/functions/admin/admin-cookbook-flags.types.ts` — typy i schemat Zod komendy oraz odpowiedzi.
- `supabase/functions/admin/admin-cookbook-flags.types.test.ts` — walidacja pola, wartości i identyfikatora.
- `supabase/functions/admin/admin-cookbook-flags.service.test.ts` — aktualizacja jednej kolumny, `404`, błąd bazy.
- `supabase/functions/admin/admin-cookbook-flags.handlers.test.ts` — statusy, autoryzacja, routing i komunikaty.

### Modyfikowane

- `supabase/functions/admin/admin-cookbook-flags.service.ts` — whitelistowana aktualizacja i mapowanie DTO.
- `supabase/functions/admin/admin.handlers.ts` — handler PATCH i dłuższa ścieżka routingu przed `GET /cookbooks/:id`.
- `supabase/functions/admin/admin.types.ts` lub nowy moduł typów — zgodnie z istniejącym podziałem; nie duplikować kontraktu publicznego.
- `shared/contracts/types.ts` — `UpdateAdminCookbookFlagCommand` i `UpdateAdminCookbookFlagResponseDto`.
- `src/app/core/services/admin-api.service.ts` — klient endpointu, opisany szczegółowo w planie widoków.

## Kontrakt

```text
PATCH /functions/v1/admin/cookbooks/{id}/flags
Authorization: Bearer <JWT admin>
Content-Type: application/json
{ "flag": "is_published" | "is_promoted", "value": boolean }
```

- `id` musi być dodatnią bezpieczną liczbą całkowitą.
- Body jest `.strict()`, wymaga dokładnie `flag` i `value`; nieznane pola, brak pola i zły typ dają `400 VALIDATION_ERROR`.
- `200`: `{ data: { id: number, flag: "is_published" | "is_promoted", value: boolean } }`.
- `401`: wygasła/brak sesji; `403`: brak roli `admin`; `404`: książka nie istnieje; `500`: błąd zapisu.
- Nie zwracać pełnego rekordu, aby odpowiedź nie mogła nadpisać drugiej flagi ani danych odświeżonego wiersza.

## Implementacja i błędy

1. W handlerze wywołać `requireAdminContext`, `validateAdminCookbookId` oraz parser Zod, następnie `updateAdminCookbookFlag`.
2. W serwisie mapować `flag` na stały obiekt aktualizacji (`{ is_published: value }` albo `{ is_promoted: value }`), nigdy nie przekazywać nazwy kolumny bez whitelisty.
3. Wykonać `from("cookbooks").update(update).eq("id", cookbookId).select("id, is_published, is_promoted").single()`. Jeżeli PostgREST zwróci `PGRST116`, rzucić `ApplicationError("NOT_FOUND", "Nie znaleziono książki.")`; inny błąd mapować na `INTERNAL_ERROR`.
4. Z odpowiedzi odczytać tylko wartość wybranego pola i zwrócić DTO `{ id, flag, value }`. Brak danych po udanym zapisie jest błędem wewnętrznym.
5. Router dopasować przed ogólnym `^/cookbooks/([^/]+)$`; dla innej metody zwracać `405` z `Allow: PATCH, OPTIONS`. CORS już dopuszcza `PATCH`.

## Testy `deno test`

- Scenariusze 2–3: `is_published` i `is_promoted` aktualizują tylko wskazaną kolumnę; druga nie występuje w obiekcie `.update()` ani w DTO.
- Scenariusz 4: błąd zapisu zwraca wspólny format błędu i nie udaje sukcesu.
- Scenariusze 5–6 i 8: `401`, `403`, `404`, brak/nieadmin JWT oraz brak dostępu konta użytkownika.
- Scenariusz 7: odpowiedź zawiera identyfikator, nazwę jednej flagi i jej wartość, bez pełnego rekordu.
- Walidacja: niepoprawne ID, flagi, boolean, dodatkowe pola i pusty/niepoprawny JSON.
- Regresja PS-130/131: istniejące `GET/POST /admin/cookbooks` i endpointy spisu nadal działają.

## Weryfikacja

```powershell
deno test --allow-env --allow-net supabase/functions/admin/*cookbook*.test.ts
deno check supabase/functions/admin/index.ts
deno lint supabase/functions/admin
ng lint
ng build
```

Nie tworzyć migracji ani nowych grantów: PS-130 już włącza RLS i odbiera dostęp `anon`/`authenticated`, a aktualizacja używa klienta `service_role`. Jeśli implementacja wybierze jednak RPC zamiast bezpośredniego update, RPC musi mieć jawny `search_path`, `revoke all` dla `public, anon, authenticated`, `grant execute` wyłącznie dla `service_role` oraz test `has_function_privilege`.

## Czynności ręczne

1. Uruchomić lokalnie funkcję `admin` i zalogować się kontem administratora; przełączyć osobno `is_published` i `is_promoted`, sprawdzając odpowiedzi `200` oraz zapis wyłącznie wskazanej kolumny.
2. Sprawdzić, że drugie kliknięcie w trakcie zapisu nie tworzy drugiego żądania, a równoległa zmiana drugiej flagi nie jest nadpisywana.
3. Wymusić błąd zapisu, wygasłą sesję, brak roli `admin` oraz usunięcie książki przed żądaniem; potwierdzić odpowiednio komunikat UI, logowanie z powrotem na `/admin/cookbooks`, `/forbidden` i „Nie znaleziono książki.”.
4. Wykonać odświeżenie listy po dodaniu książki w trakcie zapisu i sprawdzić, że spóźniona odpowiedź nie dopisuje wiersza ani nie zmienia drugiej flagi.
5. Sprawdzić konto `authenticated` bez roli `admin` oraz bezpośredni odczyt/zapis tabeli `cookbooks`: brak dostępu pozostaje zgodny z RLS, a publiczny katalog nadal nie powstaje.
