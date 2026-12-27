# PS-185 — plan implementacji widoków

## Zakres i routing

Bez nowych tras. Przycisk na szczegółach `/recipes/:id-:slug` i `/explore/recipes/:id-:slug`. Po sukcesie istniejące `/recipes/:id/edit`. Zapis: istniejące `PUT /recipes/{id}`. DTO i błędy: plan API PS-185.

Poza zakresem UI: `/admin/recipes`, „Moje przepisy”, tryb gotowania, `/recipes/:id/edit/assist`.

## Pliki

- `src/app/shared/components/recipe-detail-view/` — przycisk, `output()` korekty, loading
- `src/app/pages/recipes/recipe-detail/` i `explore/explore-recipe-detail/` — klik, dialog, błąd, nawigacja
- `src/app/pages/recipes/services/ai-recipe-draft.service.ts` (albo cienki serwis korekty) — `POST ai/recipes/{id}/correct`
- `src/app/pages/recipes/services/recipe-draft-state.service.ts` — kontekst korekty, **bez** `variantContext`
- `src/app/pages/recipes/recipe-form/` — nałożenie korekty, baner zmian, Anuluj bez PUT
- `shared/contracts/types.ts`
- specyfikacje Vitest widoku szczegółów, obu stron, formularza i serwisu

## Przycisk i dostęp

`pych-recipe-detail-view`: przy `headerMode === 'ownerActions'` **oraz** `isOwner()` ikona zaraz obok „Edytuj przepis”. `mat-icon-button`, ikona `spellcheck`, tooltip i `aria-label`: „Korekta edytorska”. Nowe `output()` `editorialCorrect`; loading: `input()` `isCorrecting`.

Na `/recipes/…` nagłówek nadal ma `ownerActions`; przycisk tylko gdy `isOwner()`, tak jak `onEdit`. Na explore `ownerActions` jest tylko dla właściciela. Gość, inny zalogowany i admin przy cudzym: brak przycisku.

W trakcie korekty: spinner na przycisku, `disabled`, drugi klik nic nie robi. Stan ładowania widoczny na szczegółach.

## Klik, kredyty, błędy

Obie strony szczegółów, tylko właściciel:

1. Znany brak kredytu szkicu (`draft.remaining === 0`, limit nie `unlimited`) → **bez** API, ten sam `AiCreditsExhaustedDialogComponent` co asysta przy `402` (dane z `AiCreditsService` / `GET /ai/credits`). Przycisk zostaje widoczny i klikalny, także na Free.
2. W przeciwnym razie `POST` korekty. Admin (`unlimited`) idzie od razu do API.
3. Sukces: `refreshCredits()`, `setDraft` z kontekstem korekty (`recipeId`, bez `variantContext`), nawigacja `/recipes/{id}/edit`.
4. `402` z API: ten sam dialog, zostać na szczegółach.
5. Inny błąd (`404`/`422`/`500`/sieć): komunikat na szczegółach (istniejący `MatSnackBar` albo dotychczasowy obszar błędu strony), formularz się nie otwiera, przepis bez zmian.

Nie ustawiać `variantContext` — inaczej formularz wejdzie w przegląd wariantu i zapisze `POST …/variants/ai`.

## Formularz po korekcie

`loadRecipe` już woła `consumeDraft` po `populateForm`. Dla kontekstu korekty:

- nałożyć opis, składniki, kroki, wskazówki oraz **puste wcześniej** metadane z `draft`
- **nie** brać z draftu: `name`, `variantName`, `visibility`, zdjęcie, `isTermorobot`/`isGrill`/`isAirFryer`
- wypełnione czasy, porcje, dieta, kategoria, tagi, kuchnia, trudność zostawić z przepisu (siatka na wypadek modelu)
- baner „Co zmieniło AI” jak przy „Opisie AI”: do 5 punktów + „To pomoc AI, a nie gwarancja poprawności”; pusta lista = bez banera, formularz i tak otwarty
- `isEditMode` zostaje true; „Zapisz zmiany” → `PUT`; „Anuluj” → szczegóły **bez** `updateRecipe`
- odświeżenie edycji bez stanu korekty: zwykły GET, stara treść

Etykieta AI czytelnika, `text_origin`, `diet_warning`: bez zmian w szablonach szczegółów.

## Material, a11y, responsywność

Przycisk w rzędzie ikon nagłówka; na 375 px ten sam rząd co edycja (może się zawijać jak dziś). Loading nie zasłania przepisu białym overlayem. Dialog kredytów: dotychczasowa szerokość i `mobile-fullscreen-dialog`. Fokus i etykiety na przycisku, spinnerze i banerze.

## Testy Vitest

- GWT 1: właściciel widzi przycisk przy `ownerActions`; `isOwner false` albo inny `headerMode` — brak; explore nie-właściciel — brak
- GWT 2: sukces woła API raz, `setDraft` bez `variantContext`, router na `/recipes/{id}/edit`; drugi klik przy loadingu nie woła API
- GWT 5, 7: formularz po korekcie zachowuje nazwę, wariant, widoczność, zdjęcie, flagi; Anuluj nie woła `updateRecipe`
- GWT 6: „Zapisz zmiany” woła `PUT` (istniejący submit edycji)
- GWT 8: `remaining === 0` otwiera dialog i nie woła API; Free z kredytem widzi przycisk; `402` z API też otwiera dialog
- GWT 9: błąd API zostawia szczegóły i pokazuje komunikat
- GWT 11: korekta używa `id` otwartego wariantu
- GWT 12: szczegóły po zapisie nie dostają nowej etykiety z korekty (brak nowego pola UI)

GWT 3–4: merge głównie w `deno`; Vitest formularza sprawdza, że wypełnione metadane i flagi nie są nadpisane.

Komendy: Vitest zmienionych speców; `npm run lint`; `npm run build`.

## Weryfikacja w przeglądarce

Rola `user` (`TEST_USER_EMAIL`), szerokość 1280 i 375. Właściciel na `/recipes/…` i na własnym publicznym `/explore/recipes/…`: przycisk obok edycji. Gość i inny user na explore: brak. Przy kredycie udana korekta → formularz z listą zmian; Anuluj → stara treść na szczegółach; ponownie korekta i „Zapisz zmiany” → nowa treść. Pusta pula: dialog, bez AI. Free z kredytem: przycisk jest. Brak klucza modelu: żywa korekta `NIE_WYKONANO` z powodem.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1 | user; gość | `@smoke` `@mobile` | własny przepis z API | — |
| 2, 5, 7 | user | `@smoke` | własny przepis; stub AI korekty | — |
| 6, 11 | user | — | dwa warianty z API; stub AI; PUT | — |
| 8 | user | — | konto z 0 kredytów szkicu albo stub `402` | zużycie puli wspólnego konta |
| 9 | user | — | stub AI → 500 | — |
| 3, 4, 12 | user | — | stub AI z poprawionym tekstem | jakość żywego modelu |
| 10 | user | — | — | samo API, bez ekranu korekty |

Playwright dopiero w `/ps-e2e PS-185`. Historyjka nie wymaga E2E w tym etapie.

## Założenia

- Ikona `spellcheck`, etykieta „Korekta edytorska”.
- Znany brak kredytu: `remaining === 0` także gdy `isExhausted` jest false przez `loading`.
- Przycisk przy pustej puli zostaje klikalny (GWT 8), inaczej niż „Dalej” w asyście.
- Kontekst korekty w `RecipeDraftStateService` bez `variantContext`.
