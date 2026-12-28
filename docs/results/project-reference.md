# PychaŚwiatowa — referencja wygenerowana z kodu

Wygenerowano: 2026-12-28 przez `.cursor/hooks/generate-reference.ps1`. Nie edytuj ręcznie.
Źródła: `shared/types/database.types.ts`, `supabase/functions`, `src/app/**/*.routes.ts`,
`src/app/core/guards`, `supabase/migrations`. Wzorce ścieżek Edge Functions są wyciągnięte
z kodu heurystycznie (orientacyjnie): szczegóły sprawdź w `*.handlers.ts`.

## Tabele (public) — kolumny


## Widoki (public)


## Funkcje RPC (public) — argumenty


## Enumy


## Edge Functions

Ścieżka: `/functions/v1/{funkcja}`. Metody i wzorce wyciągnięte z kodu handlerów i `index.ts`.

### admin
- pliki: admin.handlers.ts, admin.service.ts, admin.types.ts, admin-ai-credits.handlers.ts, admin-ai-credits.service.ts, admin-auth.ts, admin-cookbook-ai-cover.service.ts, admin-cookbook-flags.service.ts, admin-cookbook-flags.types.ts, admin-cookbook-text.service.ts, admin-recipes.filters.ts, admin-recipes.handlers.ts, admin-recipes.rpc-guard.ts, admin-recipes.service.ts, admin-recipes.types.ts, index.ts
- metody: n/d
- wzorce ścieżek: `/(\.[a-z0-9]+)$/i` · `/\/admin(\/.*)?$/` · `/^\/cookbooks\/([^/]+)$/` · `/^\/users\/([^/]+)\/ai-credits$/` · `/^\/users\/([^/]+)\/role$/`

### ai
- pliki: ai.handlers.ts, ai.service.ts, ai.types.ts, ai-credits.handlers.ts, ai-credits.service.ts, ai-draft-images.ts, ai-draft-metadata.ts, ai-web-recipe-search.ts, index.ts
- metody: GET, POST
- wzorce ścieżek: `/\balt=["']([^"']*)["']/i` · `/\bsrc=["']([^"']+)["']/i` · `/^([\p{L}\p{N}]+)([\s:,.-]*)(.*)$/u` · `/^([\p{L}]+)(\s+)(.*)$/u` · `/^\/recipes\/([^/]+)\/correct\/?$/` · `/<html\b[^>]*?\blang\s*=\s*["']?([a-z]+)/i` · `'/credits'` · `'/credits/'` · `'/recipes/draft'` · `'/recipes/draft/'` · `'/recipes/image'` · `'/recipes/image/'` · `'/recipes/normalized-ingredients'` · `'/recipes/normalized-ingredients/'` · `'/recipes/web-search-draft'` · `'/recipes/web-search-draft/'`

### billing
- pliki: billing.handlers.ts, billing.service.ts, billing.types.ts, index.ts
- metody: n/d
- wzorce ścieżek: `/^\/billing(.*)$/` · `/^\/subscription\/(cancel|resume|customer-portal)\/?$/`

### categories
- pliki: categories.handlers.ts, categories.service.ts, index.ts
- metody: n/d

### checkout
- pliki: checkout.handlers.ts, checkout.service.ts, checkout.types.ts, index.ts
- metody: n/d
- wzorce ścieżek: `/^\/checkout(.*)$/` · `'/sessions'`

### collections
- pliki: collections.handlers.ts, collections.service.ts, collections.types.ts, index.ts
- metody: DELETE, GET, POST, PUT
- wzorce ścieżek: `'/'` · `/^\/(\d+)$/` · `/^\/(\d+)\/cover$/` · `/^\/(\d+)\/favorite$/` · `/^\/(\d+)\/recipes$/` · `/^\/(\d+)\/recipes\/(\d+)$/`

### explore
- pliki: explore.handlers.ts, explore.service.ts, explore.types.ts, index.ts
- metody: GET
- wzorce ścieżek: `/\/explore(\/.*)?$/` · `/^\/recipes\/([^/]+)$/` · `'/recipes'`

### internal
- pliki: ai-credits-monthly-reset.handlers.ts, ai-credits-monthly-reset.service.ts, billing-expire-subscriptions.handlers.ts, billing-expire-subscriptions.service.ts, index.ts, internal.handlers.ts, normalized-ingredients-worker.service.ts
- metody: POST
- wzorce ścieżek: `/^\/internal\/ai-credits\/monthly-reset\/?$/` · `/^\/internal\/billing\/expire-subscriptions\/?$/` · `/^\/internal\/workers\/normalized-ingredients\/run\/?$/`

### me
- pliki: index.ts, me.handlers.ts, me.service.ts
- metody: n/d

### payments-webhook
- pliki: index.ts, payments-webhook.handlers.ts, payments-webhook.service.ts, payments-webhook.types.ts, stripe-mappers.ts
- metody: n/d

### plan
- pliki: index.ts, plan.handlers.ts, plan.service.ts, plan.types.ts
- metody: DELETE, GET, POST
- wzorce ścieżek: `'/'` · `/^\/plan(.*)$/` · `/^\/recipes\/([^/]+)$/` · `'/recipes'`

### profile
- pliki: index.ts, profile.handlers.ts, profile.service.ts, profile.types.ts
- metody: GET, POST
- wzorce ścieżek: `'/'` · `/\/profile(\/.*)?$/` · `'/change-password'` · `'/username-available'`

### public
- pliki: index.ts, public.handlers.ts, public.service.ts, public.types.ts, try-random.ts
- metody: GET
- wzorce ścieżek: `/\/public(\/.*)?$/` · `/^\/cookbooks\/([^/]+)$/` · `/^\/recipes\/([^/]+)$/` · `'/cookbooks'` · `'/cookbooks/promoted'` · `'/recipes'` · `'/recipes/feed'` · `'/recipes/try'`

### recipes
- pliki: index.ts, recipes.handlers.ts, recipes.recently-visited.ts, recipes.service.ts, recipes.variants.ts
- metody: DELETE, GET, POST, PUT
- wzorce ścieżek: `/(\.[a-z0-9]+)$/i` · `/\/recipes\/([^/]+)$/` · `/\/recipes\/([^/]+)\/collections\/?$/` · `/\/recipes\/([^/]+)\/default\/?$/` · `/\/recipes\/([^/]+)\/family\/?$/` · `/\/recipes\/([^/]+)\/flags\/?$/` · `/\/recipes\/([^/]+)\/image\/?$/` · `/\/recipes\/([^/]+)\/image\/restore\/?$/` · `/\/recipes\/([^/]+)\/normalized-ingredients\/?$/` · `/\/recipes\/([^/]+)\/normalized-ingredients\/refresh\/?$/` · `/\/recipes\/([^/]+)\/note\/?$/` · `/\/recipes\/([^/]+)\/order\/?$/` · `/\/recipes\/([^/]+)\/rating\/?$/` · `/\/recipes\/([^/]+)\/usage\/?$/` · `/\/recipes\/([^/]+)\/variant-name\/?$/` · `/\/recipes\/([^/]+)\/variants\/([^/]+)\/?$/` · `/\/recipes\/([^/]+)\/variants\/?$/` · `/\/recipes\/([^/]+)\/variants\/ai\/?$/` · `/\/recipes\/feed\/?$/` · `/\/recipes\/recently-visited\/?$/`

### search
- pliki: index.ts, search.handlers.ts, search.service.ts, search.types.ts
- metody: GET
- wzorce ścieżek: `'/global'` · `'/global/'`

### shopping-list
- pliki: index.ts, shopping-list.handlers.ts, shopping-list.service.ts
- metody: DELETE, GET, PATCH, POST
- wzorce ścieżek: `'/'` · `/^\/items\/([^/]+)$/` · `/^\/shopping-list(.*)$/` · `'/items'` · `'/recipe-items/group'`

### tags
- pliki: index.ts, tags.handlers.ts, tags.service.ts
- metody: n/d

### utils
- pliki: index.ts, utils.handlers.ts, utils.service.ts, utils.types.ts
- metody: POST
- wzorce ścieżek: `'/utils/slugify'` · `'/utils/slugify/'`

## Trasy frontendu (`path` z plików `*.routes.ts`, bez zagnieżdżenia)

- `src/app/app.routes.ts`: (root), cookbooks, cookbooks/:id, explore, pricing, checkout/success, checkout/cancel, checkout, legal/subscription, legal/terms, legal/privacy, legal/publisher, dashboard, my-recipies, my-recipes, recipes, collections, shopping, admin, settings, register, register/verify-sent, login, auth/callback, auth/complete-profile, email-confirmed, email-confirmation-invalid, forbidden, admin/dashboard, admin/users, admin/recipes, admin/cookbooks, recipes/:id
- `src/app/pages/admin/admin.routes.ts`: (root), dashboard, users, recipes, cookbooks/:id, cookbooks
- `src/app/pages/collections/collections.routes.ts`: (root), :id
- `src/app/pages/recipes/recipes.routes.ts`: (root), new, start, assist, import, :id/edit/assist, :id/edit

## Guardy (`src/app/core/guards`)

- `admin-role-match.guard`
- `auth.guard`
- `authenticated-match.guard`
- `checkout-access.guard`
- `guest-only-match.guard`
- `oauth-complete-profile.guard`
- `premium-role-match.guard`
- `unsaved-changes.guard`
- `username-complete-match.guard`

## Strony (`src/app/pages`): admin, auth, checkout, collections, cookbooks, dashboard, explore, forbidden, landing, legal, login, pricing, recipes, register, settings, shopping

## Migracje: 131 plików, ostatnie 5

- `20261216200000_ps159_admin_cookbook_recipe_image_origin.sql`
- `20261217210000_ps160_cookbook_cover_label_snapshot.sql`
- `20261217220000_ps161_ai_variant_text_label.sql`
- `20261219223000_ps67_subscription_lifecycle.sql`
- `20261220183000_sync_subscription_payment_method.sql`

