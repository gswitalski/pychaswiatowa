# Plan implementacji API — PS-158

> Historyjka: `docs/results/new-features/user-stories/PS-158/PS-158-service-terms-ai-content-notice-user-story.md`
> Plan widoków: `docs/results/impl-plans/views/PS-158-service-terms-ai-content-notice-view-implementation-plan.md`

**Nie dotyczy:** PS-158 zmienia wyłącznie publiczny asset `public/assets/legal/terms.md`,
ładowany przez istniejący Angular viewer. Nie ma zmian w Edge Functions, endpointach,
DTO/kontraktach, Zod, migracjach, RLS, RPC, rolach JWT, Storage ani sekretach.

## Zakres i kontrakt

Brak nowych lub zmienianych endpointów, body, odpowiedzi HTTP, DTO, migracji, RLS,
RPC, ról JWT i sekretów. `/legal/terms` pozostaje publiczne; viewer pobiera
`/assets/legal/terms.md`, a `/legal/subscription` osobny asset. Nie powstaje API/CMS,
wersjonowanie, nowa trasa ani mechanizm publikacji etykiet.

## Weryfikacja

Nie dodawać `deno test` — backend nie jest zmieniany. Plan widoków pokrywa GWT 1–4.
Po implementacji: `npm run lint`, `npm run test:run`, `npm run build`; diff
`supabase/shared/contracts` ma być pusty.

## Czynności ręczne

Brak czynności API, migracji produkcyjnych, sekretów i konfiguracji zewnętrznych usług.
Asset publikuje się razem z etykietami; bez powiadomienia i ponownej akceptacji.

## Założenia

1. Data publikacji pozostaje `28.02.2026`; zmienia się tylko „Ostatnia aktualizacja”.
2. Brak banera, maila i ponownej akceptacji pozostaje poza zakresem.
