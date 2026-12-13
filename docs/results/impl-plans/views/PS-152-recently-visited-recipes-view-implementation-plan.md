# PS-152 — plan implementacji widoków

## Zakres i routing

Bez nowej trasy i guardów. Sekcja żyje w `LandingPageComponent` (trasa `/`), a
dla zalogowanych strona jest już w `MainLayoutComponent`
(`authenticatedMatchGuard`). Gość: brak sekcji i brak żądania (GWT 2).
Dodatkowo mała poprawka wywołań w edycji i normalizacji adresu (GWT 15).
Kontrakt, kody błędów i `record_visit` — wyłącznie przez odwołanie do planu
API (`PS-152-recently-visited-recipes-api-implementation-plan.md`).

## Pliki

Nowe:
- `src/app/core/services/recently-visited-recipes.service.ts` (+ `.spec.ts`)
  — `getRecentlyVisited(): Observable<RecentlyVisitedRecipesResponseDto>`;
  `supabase.functions.invoke('recipes/recently-visited', { method: 'GET' })`
  wg wzorca `promoted-cookbooks.service.ts`; błąd → `Error` z komunikatem
  (np. `resolveFunctionInvokeErrorMessage`), brak `data` → `{ recent: [], frequent: [] }`.
  Bez pamięci podręcznej (`shareReplay`/cache), bo GWT 11.
- `src/app/pages/landing/components/recently-visited-recipes-section/`
  `recently-visited-recipes-section.component.{ts,html,scss,spec.ts}` —
  selektor `pych-recently-visited-recipes-section`, standalone, OnPush.

Modyfikowane:
- `src/app/pages/landing/landing-page.component.{ts,html,spec.ts}`.
- `src/app/pages/recipes/services/recipes.service.ts` (+ spec) i
  `src/app/core/services/explore-recipes.service.ts` — opcjonalny trzeci
  argument `options?: { recordVisit?: boolean }` (`false` dopisuje
  `record_visit=false` do query; łączyć z `variant` przez `URLSearchParams`).
  Domyślne wywołania (strony szczegółów) bez zmian.
- `src/app/pages/recipes/recipe-form/recipe-form-page.component.ts` —
  `loadRecipe`: `getRecipeById(id, undefined, { recordVisit: false })`.
- `src/app/pages/recipes/recipe-url-normalization/recipe-url-normalization-page.component.ts`
  — `fetchRecipe`: obie gałęzie z `{ recordVisit: false }`.
- Istniejące specy wywołujące te metody (`recipe-form-page`, ewentualnie
  `recipe-detail-page`/`explore-recipe-detail-page`) — dostosować asercje
  argumentów; dla normalizacji dodać
  `recipe-url-normalization-page.component.spec.ts`, jeśli brak.

Mapowanie DTO → karta: istniejące `mapRecipeListItemToCardData`
(`recipe-card.mapper.ts`); DTO ma wymagane pola `Pick` (opcjonalne
`matching_*` pomijane), więc nowy mapper niepotrzebny.

## Landing: stan i ładowanie

W `LandingPageComponent`: `recentlyVisited = signal<{ status:
'idle'|'loading'|'ready'|'error'; recent; frequent; errorMessage: string|null;
retrying: boolean }>` i `private recentlyVisitedRequestId`.
- `ngOnInit`: `loadRecentlyVisited()` tylko gdy `authService.isAuthenticated()`
  (jak `loadFavoriteCollections`); niezależna subskrypcja, `take(1)`,
  `catchError` ustawia `error` z komunikatem „Nie udało się pobrać ostatnio
  odwiedzanych przepisów” (bez wpływu na inne sekcje).
- Retry: `retrying = true`, ponowne wywołanie, ochrona `requestId` przed
  spóźnioną odpowiedzią; odświeża tylko tę sekcję (GWT 12).
- `computed showRecentlyVisited`: `status === 'error'` **lub**
  `recent.length + frequent.length > 0`. Podczas `idle`/`loading` i przy
  pustej historii sekcja nie jest renderowana — bez szkieletu i bez pustego
  stanu (GWT 6–7); treść poniżej przesuwa się po nadejściu danych
  (świadome założenie historyjki).
- Odczyt przy każdym utworzeniu komponentu strony (powrót na `/` tworzy go na
  nowo; brak `RouteReuseStrategy`), więc GWT 11 bez dodatkowej logiki.

Szablon: pierwszy element w `.container`, przed
`pych-favorite-collections-section` (po `search-section`, GWT 1):

```html
@if (showRecentlyVisited()) {
    <pych-recently-visited-recipes-section
        [recent]="recentlyVisited().recent" [frequent]="recentlyVisited().frequent"
        [errorMessage]="recentlyVisited().errorMessage"
        [isRetrying]="recentlyVisited().retrying" (retry)="onRecentlyVisitedRetry()" />
}
```

## Komponent sekcji

`input()`: `recent` i `frequent` (`RecentlyVisitedRecipeDto[]`),
`errorMessage` (`string | null`), `isRetrying` (`boolean`); `output()`:
`retry`. Czysto prezentacyjny, `computed` mapuje DTO na
`{ card: RecipeCardData, routeType, isOwner, visibility }`.

Układ: `<section aria-labelledby>` z jednym `h2` „Ostatnio odwiedzone”, bez podnagłówków.
- Dane: jedna siatka; najpierw karty `recent`, potem `frequent`. Pusta lista
  nie dodaje kart (GWT 6). Siatka jak w „Najnowsze przepisy” (4 / 3 / 2 / 1
  kolumn: breakpointy 1024, 768, 480 px; styl bazowy z
  `public-recipes-section.scss`, `var(--mat-sys-*)`, bez własnych kolorów);
  `@for ... track card.id`.
- Karta: `pych-recipe-card [recipe]="card" [routeType]="isOwner ? 'private' :
  'public'" [showCategory]="true" [isOwnRecipe]="isOwner"
  [visibility]="isOwner ? visibility : null"`. Link `?variant=` dodaje karta
  przy `activeVariantCount ≥ 2` (GWT 10, 3).
- Błąd: krótki komunikat (`--mat-sys-error`) i `mat-raised-button` „Spróbuj
  ponownie”; podczas `isRetrying` przycisk `disabled` (bez skoku układu).
  Błąd nie wygląda jak brak historii (GWT 12).
- Dostępność: jeden `h2` w hierarchii strony, `aria-live="polite"` na bloku
  błędu, karty zachowują `aria-label` z `pych-recipe-card`.

## Testy Vitest (numery = kryteria)

Specy z `zone.js`, `NoopAnimationsModule`/`provideRouter([])`, mockami
serwisów, wzorzec `landing-page.component.spec.ts`.

- Serwis: GET `recipes/recently-visited`, zwrot DTO, puste `data`, błąd
  invoke → `Error` (GWT 12–13 po stronie klienta).
- Sekcja: jedna siatka 4+4 w kolejności wejścia (1, 4, 5), tylko niepusta lista przy
  pustej drugiej liście (6), brak nagłówka pustego bloku (6), `routeType`
  `private`/`public` wg `is_owner` i href `/recipes/:id-:slug` vs
  `/explore/recipes/:id-:slug` (10), `?variant=` przy ≥ 2 wariantach (3, 10),
  błąd z „Spróbuj ponownie” emitującym `retry` i `disabled` przy
  `isRetrying` (12), ukrycie `visibility` dla cudzych (8).
- Landing: gość — brak wywołania serwisu i brak sekcji (2); zalogowany —
  sekcja przed `pych-favorite-collections-section` (1); pusta historia —
  brak sekcji (7); błąd — komunikat, pozostałe sekcje (`newest`,
  ulubione) działają (12); retry odświeża tylko tę sekcję i ignoruje
  spóźnioną odpowiedź; niezależność od `getPublicRecipes`/kolekcji (14).
  Do istniejących mocków landing speca dodać provider
  `RecentlyVisitedRecipesService` (inaczej powstanie prawdziwy serwis).
- Opt-out (15): `RecipesService.getRecipeById(7, undefined, { recordVisit:
  false })` → URL z `record_visit=false`; z `variant` i opcją oba parametry;
  bez opcji URL jak dotąd; to samo dla `ExploreRecipesService`; spec
  formularza edycji i normalizacji (obie gałęzie) wołają z `recordVisit:
  false`, strony szczegółów — bez opcji.
- 11 (aktualność) pokrywa test serwisu (brak cache) i test landing
  (nowe wywołanie przy nowej instancji).

Uruchomić zmienione specy Vitest, `npm run lint`, `npm run build`. Bez
Playwright i `e2e/**`.

## Czynności ręczne (weryfikacja w przeglądarce)

Wg konwencji (`cursor-ide-browser`, konta z `.env.local`, bez haseł w
artefaktach), po wdrożeniu API lokalnie: zwykły użytkownik z historią ≥ 8
przepisów na `/` (8 kart, kolejność, brak duplikatów, wariant, przejście z
karty własnej i cudzej, powrót na `/` — przepis na pierwszym miejscu), edycja
przepisu i stary adres `/recipes/:id` (brak nowego wpisu, `record_visit=false`
w żądaniu), użytkownik bez historii (sekcja ukryta), błąd odczytu z ponowieniem,
gość (brak sekcji i żądania). Szerokość 1280 i 375 px. Statusy: `PASS`,
`FAIL`, `NIE_WYKONANO`, `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Stan sekcji trzyma `LandingPageComponent` (wzorzec ulubionych kolekcji);
  komponent sekcji jest prezentacyjny.
- `[showCategory]="true"` i `isOwnRecipe`/`visibility` dla własnych kart
  zachowują wygląd zbliżony do „Najnowsze przepisy” i odróżniają własne
  przepisy; do zmiany tylko po decyzji UX.
- Ponowienie nie ukrywa komunikatu błędu — przycisk jest nieaktywny do
  odpowiedzi, co unika migotania układu.
- Brak szkieletu ładowania (zgodnie z historyjką).

## Historia zmian wymagań

Dodano kryterium 15 (opt-out zapisu wejścia w edycji i normalizacji) do
historyjki PS-152; szczegóły w planie API.
