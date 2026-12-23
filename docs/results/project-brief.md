# PychaŚwiatowa — brief dla planerów

Zwięzły skrót projektu (ok. 3 KB). Szczegóły czytaj punktowo:
- struktura bazy, RPC, Edge Functions, trasy, guardy: `docs/results/project-reference.md`
  (generowany z kodu),
- kontekst produktowy, backlog, plan testów: `docs/results/project-prd.md`,
- zrealizowane historyjki: `docs/results/project-summary.md` (rejestr).

Używaj `rg -n "<fraza>"` i `Read` z `offset`/`limit`. Przy sprzeczności prawdą jest kod.

## Stack i architektura
- Frontend: Angular 21, Angular Material, standalone components (prefiks `pych`),
  sygnały, `inject`, Sass. Testy: Vitest.
- Backend: Supabase (PostgreSQL + RLS, Auth, Storage, Edge Functions/Deno).
  REST = Edge Functions w `supabase/functions/{funkcja}` (`/recipes` →
  `/functions/v1/recipes`), współdzielony kod w `supabase/functions/_shared`.
- Kontrakty DTO: `shared/contracts/types.ts`; typy bazy:
  `shared/types/database.types.ts` i `supabase/functions/_shared/database.types.ts`.
- AI: OpenAI (draft przepisu, normalizacja), Gemini (zdjęcia). Hosting: Firebase
  (frontend), Supabase Cloud (backend). CI: GitHub Actions.
- Lokalnie (`supabase/config.toml`): API `54331`, baza `54332`, Studio `54333`,
  Mailpit `54334`.

## Role i uprawnienia
- `user` (Free), `premium`, `admin`; rola z JWT (`app_metadata.app_role`), nigdy
  z body. Gość = brak JWT. Rola nie jest w `profiles`.
- Kredyty AI: pule `draft` i `image` (Free dożywotnio, Premium miesięcznie,
  admin bez limitu). Limit „Mojego planu”: Free 3, Premium/admin 50.

## Dane
- Tabele: `profiles`, `categories`, `recipes` (soft delete `deleted_at`,
  JSONB: składniki/kroki/wskazówki; od PS-108 każdy przepis należy do grupy
  `recipe_families` z wariantem `Podstawowa`, a `recipes.name`/`visibility` to
  kopie grupy; od PS-109 operacje wariantów przez `recipes` na kliencie
  `service_role`, flaga `feature_flags` `disabled`/`admin`/`all` w `/me`;
  od PS-118 zapis szkicu AI jako wariantu to `POST /recipes/{id}/variants/ai`
  i trasa `/recipes/:id/edit/assist`),
  `tags`, `collections`, `cookbooks` (PS-130: tytuł, opis, publikacja
  i promocja; tylko administrator, przez funkcję `admin`; RLS bez polityk;
  od PS-131 spis wariantów w `cookbook_recipes`, kolejność `position`;
  od PS-136 okładka to kopia zdjęcia wariantu: `cover_image_path`,
  `cover_recipe_id`, RPC `admin_set_cookbook_cover` tylko dla `service_role`),
  `recipe_collections`, `recipe_tags`, `user_ai_credits`, `user_recipe_flags`,
  `user_recipe_notes`, `recipe_ratings`, plan i lista zakupów, joby
  normalizacji składników, `recipe_detail_visits` (PS-150: udane wejście
  na szczegóły wariantu, zapis best-effort z `recipes` i `explore`; odczyt
  tylko przez RPC `admin_get_recipe_detail_visits` dla `service_role`).
- Od PS-116 RLS na `recipes` jest włączone: `authenticated` czyta nieusunięty
  własny albo `PUBLIC` (gość nie czyta tabeli); zapisu z konta nie ma
  (`service_role`). Widok `recipe_details` ma `security_invoker`. RLS profili,
  tagów i kolekcji w migracjach pozostaje wyłączone. Funkcje `security definer`:
  `revoke` dla `public/anon/authenticated`, jawny `grant` (zwykle `service_role`).
- Migracje: `supabase/migrations/{timestamp}_{opis}.sql`.

## Edge Functions
`admin`, `ai`, `billing`, `categories`, `checkout`, `collections`, `explore`,
`internal`, `me`, `payments-webhook`, `plan`, `profile`, `public`, `recipes`,
`search`, `shopping-list`, `tags`, `utils`.

## Frontend (`src/app`)
- `core` (serwisy, guardy, modele), `shared`, `layout`, `pages/{strona}`:
  `admin`, `auth`, `checkout`, `collections`, `dashboard`, `explore`,
  `forbidden`, `landing`, `legal`, `login`, `pricing`, `recipes`, `register`,
  `settings`, `shopping`, `cookbooks`.
- Panel: od PS-150 na `/admin/recipes` akcja „Wejścia” otwiera dziennik wariantów rodziny (bez nowej trasy). Od PS-130 trasa `/admin/cookbooks` (lista i utworzenie pustej książki); od PS-131 `/admin/cookbooks/:id` (spis wariantów, dodawanie, usuwanie, kolejność); od PS-136 na tej stronie nagłówek pokazuje okładkę, a spis ma „Ustaw jako okładkę” / „Odśwież okładkę” (`POST /admin/cookbooks/:id/cover`). Ten sam guard co `/admin`.
- Publiczna książka: od PS-144 trasa `/cookbooks/:id` (gość i zalogowany, ten sam komponent) czyta `GET /public/cookbooks/{id}` z funkcji `public`. Od PS-154 `/cookbooks` pokazuje wszystkie opublikowane książki (`GET /public/cookbooks`), a szczegóły nie wymagają już promocji ani okładki.
- Tryb Gotuj (PS-171): pełny ekran poza layoutami, trasy `/recipes/:id-:slug/cooking` (zalogowany) i `/explore/recipes/:id-:slug/cooking` (gość i zalogowany). Gość z prywatnego prefiksu `/recipes/.../cooking` trafia na explore. Odczyt z istniejących GET szczegółów z `record_visit=false`. Od PS-176 singleton `CookingProgressService` trzyma krok i timery wariantu w `localStorage` (`pycha:cooking-mode:progress:v1`) i liczy czas także poza trybem. Od PS-177 szczegóły tego wariantu (`/recipes/…` i `/explore/recipes/…`) pokazują przyklejony pasek timerów z tego zapisu i wejściem do „Gotuj”; sterowanie zostaje w trybie.
- Trasy: `app.routes.ts`; guardy m.in. `authenticatedMatchGuard`,
  `usernameCompleteMatchGuard`, `adminRoleMatchGuard`, `premiumRoleMatchGuard`,
  `unsavedChangesGuard`. Layout: App Shell (Sidebar + Topbar), Bottom Bar
  poniżej 960 px.
- Komunikacja z API: serwisy wywołujące Edge Functions; stany ładowania, błędu
  i pustej listy są standardem.

## Zasady procesu
- Proces historyjki używa testów jednostkowych (Vitest, `deno test`). Testy E2E
  (Playwright, `e2e/**`) są osobnym, opcjonalnym artefaktem: `/ps-e2e PS-{N}` i
  `/ps-e2e-backlog`; błędy testów triażuje `/ps-e2e-triage` (tickety w Jirze).
  Strategia i rejestr w `docs/results/e2e/`.
- Nie wdrażaj zdalnie; commit wykonuje użytkownik.
