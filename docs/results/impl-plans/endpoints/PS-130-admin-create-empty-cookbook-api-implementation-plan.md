# PS-130 — plan implementacji API: pusta książka kucharska

## Zakres i założenia

- Rozszerzyć istniejącą funkcję Edge `admin`; nie tworzyć nowej funkcji.
- Dodać tabelę `public.cookbooks`, niezależną od `collections`, z kolumnami:
  `id bigint generated identity`, `title text`, `description text not null default ''`,
  `is_published boolean not null default false`, `is_promoted boolean not null default false`,
  `created_by uuid not null references auth.users(id)` oraz `created_at timestamptz not null default now()`.
- `title` jest zapisywany po obcięciu końców; indeks unikalny na
  `lower(btrim(title))` gwarantuje regułę R8 również przy równoczesnych zapisach.
  `description` jest zapisywany po obcięciu końców, a brak/opis z samych spacji daje `''`.
- RLS włączone bez polityk dla `anon`/`authenticated`; operacje wykonuje wyłącznie
  backendowy klient `service_role`. `created_by` pochodzi z `requireAdminContext`, nigdy z body.
- Brak RPC: pojedynczy insert/select przez `service_role` nie wymaga transakcyjnej
  funkcji. Dla tej warstwy nie ma nowych uprawnień `security definer` do `revoke/grant`.

## Pliki do zmiany/dodania

- `supabase/migrations/<timestamp>_ps130_cookbooks.sql` — tabela, indeks, RLS,
  komentarze i kontrola uprawnień.
- `shared/contracts/types.ts` — `AdminCookbookDto`, `GetAdminCookbooksResponseDto`,
  `CreateAdminCookbookCommand`, `CreateAdminCookbookResponseDto`.
- `supabase/functions/_shared/database.types.ts` oraz `shared/types/database.types.ts`
  — wygenerowane typy po migracji.
- `supabase/functions/admin/admin.types.ts` — Zod body i typy pomocnicze.
- `supabase/functions/admin/admin.service.ts` — odczyt, insert i mapowanie błędu
  unikalności.
- `supabase/functions/admin/admin.handlers.ts` — handlery i routing.
- `supabase/functions/admin/index.ts` — dodać `POST` do CORS.
- Testy obok `admin`: `admin-cookbooks.types.test.ts`, `admin-cookbooks.service.test.ts`,
  `admin-cookbooks.handlers.test.ts` (lub odpowiednie rozszerzenie istniejących testów).

## Kontrakt endpointów

### `GET /functions/v1/admin/cookbooks`

- Rola: wyłącznie `admin` z `app_metadata.app_role`, sprawdzona przez
  `requireAdminContext`; gość i pozostałe role dostają odpowiednio `401`/`403`.
- Odpowiedź `200`:
  `{ "data": [{ "id", "title", "description", "is_published", "is_promoted", "created_at" }] }`.
- Pobiera wszystkie rekordy, sortuje `created_at DESC, id DESC`; nie ujawnia `created_by`.
- Błąd dostępu do bazy mapować na `500` i logować bez danych formularza.

### `POST /functions/v1/admin/cookbooks`

- Rola: jak wyżej; `created_by` ustawić z kontekstu JWT.
- Body, bez dodatkowych pól:
  `{ "title": string, "description"?: string, "is_published"?: boolean, "is_promoted"?: boolean }`.
- Zod: tytuł `string`, po trim długość 1–100; opis po trim maksymalnie 500;
  flagi boolean, domyślnie `false`, schema strict. Komunikaty walidacji:
  `Podaj tytuł.`, `Tytuł może mieć najwyżej 100 znaków.`,
  `Opis może mieć najwyżej 500 znaków.`. Nie zmieniać spacji wewnętrznych.
- Odpowiedź `201` z `{ "data": <AdminCookbookDto> }`; opis pusty jako `''`.
- Błąd indeksu unikalnego (`23505`) mapować na `409` i komunikat
  `Książka o tym tytule już istnieje.`. Inne błędy zapisu: `500`.
- `400` = niepoprawny JSON/body; `401` = brak/niepoprawny JWT; `403` = brak roli;
  `404` = nieznana ścieżka; `405` = metoda; `204` tylko preflight OPTIONS;
  `422` i `402` nie są używane przez tę funkcję.

## Migracja, RLS i bezpieczeństwo

1. Utworzyć `cookbooks` z checkami długości tytułu/opisu oraz indeksem
   `lower(btrim(title))`; pozostawić `created_by` jako audyt, nie własność.
2. Włączyć RLS i nie tworzyć polityk dla użytkowników. Zweryfikować testem, że
   bezpośredni odczyt/zapis z klienta `authenticated` jest odrzucany, a
   `service_role` działa.
3. Nie dodawać tabeli do zapytań kolekcji, `/explore` ani istniejących RPC.
4. Po migracji wygenerować oba pliki typów bazy; nie edytować ręcznie referencji projektu.

## Testy jednostkowe `deno test`

- Walidacja: trim, 1/100 znaków, pusty tytuł, same spacje, opis 500/powyżej,
  spacje wewnętrzne, brak flag i wszystkie kombinacje flag (scen. 5–7).
- Handler/router: `GET` i `POST`, `200`/`201`, `400`, `401`, `403`, `404`, `405`
  oraz mapowanie `409` (scen. 1, 5, 7, 8, 10).
- Serwis: sortowanie kompletnej listy po czasie i `id`, mapowanie DTO bez autora,
  `created_by` z kontekstu, błąd unikalności przy zapisie równoległym (scen. 5,
  7, 9, 10, 11).
- RLS/integracja migracji: `authenticated` nie czyta i nie zapisuje, `service_role`
  odczytuje i zapisuje (scen. 10–11).
- Nie testować E2E.

## Komendy weryfikacyjne

```text
deno test --allow-env --allow-net supabase/functions/admin
deno lint supabase/functions/admin supabase/functions/_shared
deno check supabase/functions/admin/index.ts
supabase db reset
supabase migration list --local
```

## Czynności ręczne

brak
