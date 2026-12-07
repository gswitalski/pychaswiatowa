# PS-134 — plan implementacji API

## Zakres i decyzje

- Rozszerzyć istniejącą funkcję Edge `admin`; każdy nowy handler zaczyna od `requireAdminContext`, a rola pochodzi wyłącznie z JWT `app_metadata.app_role`.
- Dodać `PATCH /admin/cookbooks/:id` do atomowej edycji `title`, `description`, `is_published` i `is_promoted` oraz `DELETE /admin/cookbooks/:id` do usunięcia książki.
- Używać klienta `service_role`; nie otwierać tabel `cookbooks` ani `cookbook_recipes` dla `anon`/`authenticated` i nie dodawać bezpośredniego dostępu z frontendu.
- Edycja zwraca pełny zaktualizowany `AdminCookbookDto`, aby lista mogła podmienić wartości bez zmiany pozycji. `created_at` i `created_by` nie występują w komendzie aktualizacji.
- Usunięcie wykonuje pojedynczy `delete` rekordu `cookbooks`; istniejące `on delete cascade` usuwa jego spis, ale nie przepisy. Sukces zwraca `204` bez body.
- Błędy mapować przez wspólny `handleError`: walidacja `400`, brak sesji `401`, brak roli `403`, brak książki `404`, konflikt tytułu `409`, pozostałe błędy `500`.

## Pliki

### Modyfikowane

- `supabase/functions/admin/admin.handlers.ts` — handlery i routing PATCH/DELETE przed ogólnym `GET /cookbooks/:id`.
- `supabase/functions/admin/admin.service.ts` — typowane update/delete, mapowanie konfliktu i braku rekordu.
- `supabase/functions/admin/admin.types.ts` — schemat wspólnego body, parser oraz walidacja identyfikatora (bez duplikowania istniejącego schematu tworzenia).
- `shared/contracts/types.ts` — `UpdateAdminCookbookCommand` i odpowiedź edycji.
- `src/app/core/services/admin-api.service.ts` — klient endpointów (opisany funkcjonalnie w planie widoków).

### Nowe

- Testy Deno w istniejących plikach `admin-cookbooks.*.test.ts` lub osobnym pliku PS-134, obejmujące parser, serwis i routing.
- Migracja nie jest potrzebna: istniejący indeks unikalny obsługuje konflikt bez względu na wielkość liter i końcowe spacje, a `cookbook_recipes.cookbook_id` ma `on delete cascade`.

## Kontrakt

```text
PATCH /functions/v1/admin/cookbooks/{id}
Authorization: Bearer <JWT admin>
Content-Type: application/json
{ "title": string, "description": string, "is_published": boolean, "is_promoted": boolean }
```

- `id` musi być dodatnią bezpieczną liczbą całkowitą.
- Body jest `.strict()` i wymaga wszystkich czterech pól. Serwer przycina końcowe i początkowe spacje tytułu oraz opisu, zachowuje spacje wewnątrz i stosuje limity 1–100 / 0–500.
- `200`: `{ data: AdminCookbookDto }`.
- Konflikt indeksu `lower(btrim(title))` mapować na „Książka o tym tytule już istnieje.”. Aktualizujący rekord należy wyłączyć z kontroli logicznej, a integralność pozostawić bazie.

```text
DELETE /functions/v1/admin/cookbooks/{id}
Authorization: Bearer <JWT admin>
```

- `204` oznacza usunięcie książki i kaskadowego spisu.
- `404` oznacza, że rekord nie istniał; operacja nie może usuwać przepisów ani relacji innych książek.

## Implementacja i błędy

1. W routerze dopasować `/cookbooks/:id` po dłuższych ścieżkach flag i spisu, a przed obecnym GET-em. Dla PATCH/DELETE wywołać osobne handlery; nagłówek `Allow` ma zawierać `GET, PATCH, DELETE, OPTIONS`.
2. Reużyć `AdminCookbookBodySchema` po wydzieleniu komendy update wymagającej pól; parser ma zwracać już oczyszczone wartości i komunikaty tworzenia. Nie akceptować pól audytowych ani nieznanych pól.
3. W serwisie wykonać update wyłącznie czterech kolumn i `.select(ADMIN_COOKBOOK_SELECT).single()`. Mapować `23505` na konflikt, `PGRST116` na `NOT_FOUND`, a resztę na błąd wewnętrzny.
4. Dla delete wykonać `.delete().eq("id", cookbookId).select("id").single()` (albo równoważny wynik z kontrolą liczby usuniętych rekordów). Brak wyniku mapować na `NOT_FOUND`; nie wykonywać osobnych delete na spisie.
5. Zachować istniejące endpointy GET/POST/flag/detail i ich DTO. Testować, że odpowiedź edycji nie zmienia `created_at`/`created_by`, a odpowiedź delete nie zwraca danych.

## Testy `deno test`

- Scenariusze 2–4: parser i update wszystkich czterech pól, trim końców, zachowanie spacji wewnętrznych, pełny DTO oraz brak zmiany audytu.
- Scenariusz 5: pusty/przekraczający limit tytuł i opis nie wywołuje bazy.
- Scenariusz 6: konflikt tytułu z inną książką, także przy różnicy wielkości liter lub końcowych spacjach; własny tytuł przechodzi.
- Scenariusze 7 i 10: błąd bazy, `404` edycji i delete oraz właściwe kody/komunikaty.
- Scenariusz 8: delete książki ze spisem, bez operacji na `recipes` i bez wpływu na inne książki; regresja kaskady i RLS.
- Scenariusz 11: `401`, `403`, nieadmin oraz metody niedozwolone; istniejące endpointy PS-130–133 nadal działają.
- Walidować identyfikatory, typy, kompletność body, dodatkowe pola i pusty/niepoprawny JSON.

## Weryfikacja

```powershell
deno test --allow-env --allow-net supabase/functions/admin/*cookbook*.test.ts
deno check supabase/functions/admin/index.ts
deno lint supabase/functions/admin
ng lint
ng build
```

Jeśli implementacja wybierze RPC zamiast bezpośredniego update/delete, każda funkcja `security definer` musi mieć jawny `search_path`, `revoke all` dla `public, anon, authenticated`, `grant execute` wyłącznie dla `service_role` oraz migracyjny test `has_function_privilege`. Preferowany jest obecny bezpośredni klient `service_role`, więc nie tworzyć migracji.

## Czynności ręczne

1. Uruchomić lokalnie funkcję `admin`, zalogować się kontem administratora i na `/admin/cookbooks` zmienić tytuł, opis oraz obie flagi; potwierdzić `200`, aktualizację czterech pól, zachowanie audytu i pozycji wiersza.
2. Sprawdzić własny tytuł bez zmiany, konflikt tytułu przy różnej wielkości liter i końcowych spacjach, limity pól oraz błąd zapisu; potwierdzić komunikaty bez częściowej zmiany.
3. Usunąć książkę opublikowaną, promowaną i zawierającą spis; potwierdzić `204`, zniknięcie spisu, pozostawienie przepisów oraz niezmienność innych książek.
4. Spróbować edycji i usunięcia nieistniejącego ID, drugiego żądania w trakcie pierwszego, wygasłej sesji i konta bez roli `admin`; potwierdzić odpowiednio `404`, brak duplikatu, logowanie z powrotem na listę i `/forbidden`.
5. Sprawdzić konto `authenticated` bez roli `admin` oraz bezpośredni odczyt/zapis tabel `cookbooks` i `cookbook_recipes`: dostęp pozostaje odebrany przez RLS, a publiczny katalog i bezpośredni frontendowy zapis nie powstają.
