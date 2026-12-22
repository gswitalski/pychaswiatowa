# PS-171 — plan implementacji widoków

## Zakres i routing

Dodać pełnoekranowy ekran trybu „Gotuj” poza `MainLayoutComponent` i
`PublicLayoutComponent`, aby nie renderować żadnego chrome aplikacji. Tryb
korzysta z tych samych uprawnień, co szczegóły, ale sam ekran obsługuje
ładowanie i błędy przez istniejące serwisy.

Rekomendowane adresy:

- `/recipes/:id-:slug/cooking?variant=:variant` — wejście z prywatnych
  szczegółów dla zalogowanego.
- `/explore/recipes/:id-:slug/cooking?variant=:variant` — wejście z explore
  dla gościa i zalogowanych.

Dodać matcher dla obu adresów, także wariant legacy `:id/cooking`, który
normalizuje się do sluga tak jak szczegóły. Trasy trybu umieścić przed grupami
layoutów i przed zwykłymi trasami szczegółów; po wejściu gościa na wariant
`/recipes/.../cooking` przekierować do odpowiadającego `/explore/.../cooking`
z zachowaniem query. Nie umieszczać numeru kroku w URL. Query `variant`
przenosić przy wejściu, normalizacji i wyjściu.

## Pliki i komponenty

Nowe:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts`,
  `.html`, `.scss`, `.spec.ts` — standalone, selector
  `pych-cooking-mode-page`, `OnPush`, sygnały i pełny stan ekranu.
- `src/app/core/routing/recipe-url.matchers.ts` — matchery adresów trybu
  (albo osobny plik matcherów, jeśli pozwoli to uniknąć duplikacji).

Modyfikowane:

- `src/app/app.routes.ts` — dwie trasy trybu bez layoutu oraz przekierowanie
  gościa z prywatnego prefiksu.
- `src/app/pages/recipes/recipes.routes.ts` i
  `src/app/pages/recipes/recipe-detail/recipe-detail-page.component.ts`;
  `src/app/pages/explore/explore-recipe-detail/explore-recipe-detail-page.component.ts`
  — przycisk „Gotuj”, aktualny wariant, zachowanie niezapisanej notatki i
  nawigacja do właściwego adresu.
- odpowiadające szablony i testy stron szczegółów.
- `src/index.html` tylko jeśli potrzebna będzie bezpieczna deklaracja typu
  `gtag`; preferować istniejący globalny skrypt bez zmiany konfiguracji
  Clickio/GA.

Nie rozszerzać `RecipeDetailViewComponent` o cały tryb. Dodać do niego
prezentacyjny przycisk/zdarzenie `cook`, z etykietą i stanem disabled przy
braku `item`; logikę budowania adresu pozostawić stronom szczegółów.

## Serwis API i stan komponentu

W trybie użyć `RecipesService.getRecipeById(id, variant, { recordVisit:
false })` dla `/recipes` oraz `ExploreRecipesService.getExploreRecipeById(...)`
z tą samą opcją dla `/explore`. Nie dodawać nowego serwisu ani bezpośredniego
odczytu Supabase. Odpowiedź starsza niż bieżące żądanie nie może nadpisać
stanu.

Stan sygnałowy:

- `recipe: RecipeDetailDto | null`;
- `isLoading`, `error`;
- `currentItemIndex` — indeks tylko w przefiltrowanej tablicy `item`;
- `items` — `computed` z `recipe.steps.filter(type === 'item')`;
- `currentItem`, `totalItems`, `currentNumber`;
- `currentSection` — ostatni nagłówek `header` przed bieżącym elementem,
  pusta wartość przed pierwszym nagłówkiem;
- `tipsExpanded` — domyślnie `false`, resetowane przy wejściu/zmianie kroku;
- `hasTips`, `hasItems`, `isFirst`, `isLast`.

Przy braku `item` nie renderować ekranu kroku: pokazać krótką informację
„Brak kroków do gotowania” i przycisk wyjścia do tych samych szczegółów.
Błąd `400/403/404/500` renderować w pełnoekranowym stanie błędu, a dla gościa
na `404` zachować istniejące CTA logowania z explore; nie otwierać osobnej
strony logowania trybu. Wyjście zawsze prowadzi do trasy szczegółów
faktycznie wczytanego wariantu.

## Nawigacja i historia przeglądarki

- Kliknięcie „Gotuj” zawsze rozpoczyna od `currentItemIndex = 0`.
- „Wstecz” na ekranie jest disabled dla pierwszego kroku; na pozostałych
  cofa indeks o jeden. „Dalej” analogicznie zwiększa indeks i jest disabled
  na ostatnim. Przy jednym kroku oba są disabled.
- Każdy udany krok zapisuje stan sesji w historii przeglądarki przez
  `history.pushState` bez zmiany adresu. `popstate` odczytuje indeks i
  aktualizuje sygnały; nie wykonywać ponownego GET. Pierwszy krok ma stan
  powrotu do szczegółów, więc systemowy Wstecz prowadzi do tych samych
  szczegółów. Przeglądarki Dalej odtwarzają krok tylko po cofnięciu bez
  nowej ścieżki.
- Przy bezpośrednim adresie trybu utworzyć sentinel historii tak, aby
  systemowy Wstecz z kroku 1 kierował do szczegółów tego wariantu, a nie poza
  przepis. Przycisk wyjścia nawiguje bezpośrednio i nie przechodzi przez
  historię kroków.
- Odświeżenie i nowa karta ponownie pobierają DTO z flagą
  `record_visit=false` i startują od kroku 1. Nie używać localStorage,
  sessionStorage ani systemowego Fullscreen API.
- Wyjście z prywatnych szczegółów respektuje `unsavedChangesGuard`; przed
  nawigacją wykorzystać istniejące pytanie o niezapisane notatki.

## Widok, dostępność i responsywność

Szablon trybu zawiera wyłącznie:

- zwarty tytuł przepisu oraz nazwę wariantu, gdy
  `active_variant_count >= 2`;
- nazwę sekcji, jeśli istnieje;
- numer `currentNumber / totalItems`;
- duży tekst bieżącego `item`;
- rozwijaną sekcję „Wskazówki”, tylko gdy `tips` nie jest puste, bez
  numerowania i bez wpływu na indeks;
- przyciski `Wstecz`, `Dalej` i `Wyjdź do przepisu`.

Użyć Angular Material (`MatButtonModule`, `MatIconModule`,
`MatProgressSpinnerModule`, opcjonalnie `MatExpansionModule`) oraz
`aria-live="polite"` dla zmiany kroku, `aria-current`, widocznych etykiet i
fokusu na tekście kroku po zmianie. CSS ustawia `position: fixed; inset: 0`,
`overflow: auto`, tokeny `--mat-sys-*`, bez półprzezroczystej białej nakładki.
Na 1280 px tekst pozostaje czytelny w wąskiej kolumnie; na 375 px przyciski
układają się w dwa pola z bezpiecznym odstępem od `env(safe-area-inset-*)`.
Nie renderować sidebaru, bottom bara, topbara, publicznego nagłówka, stopki,
FAB-a, drawera, CTA, oceny, notatki, flag ani akcji właściciela.

Po udanym pokazaniu trybu wywołać `gtag('event', 'recipe_cooking_mode_open',
{ recipe_id, variant_id })` wyłącznie przez sprawdzenie dostępności globalnej
funkcji. Brak zgody Clickio lub brak `gtag` nie może zmienić stanu trybu.
Event wysłać raz dla każdego udanego pokazania strony, również po odświeżeniu
i wejściu bezpośrednim; nie wysyłać go przy błędzie ani przy zmianie kroku.

## Pokrycie GWT i testy Vitest

Testy komponentu trybu oraz stron szczegółów, z `zone.js`, `NoopAnimationsModule`
i mockami serwisów/routera, obejmą:

- 1–3: przycisk „Gotuj”, oba adresy, bieżący `variant`, dobór endpointu i
  start od pierwszego `item` dla właściciela, gościa oraz ról zalogowanych;
- 4–6: pomijanie `header`, numerację i sekcję, granice przycisków, jeden krok,
  wskazówki zwinięte domyślnie oraz brak sekcji bez wskazówek;
- 7–8: brak elementów chrome oraz wyjście do dokładnej trasy szczegółów;
- 9: błędy dostępu i CTA gościa bez osobnego logowania;
- 10–11: event GA po sukcesie/bez zgody oraz `recordVisit: false`;
- 12–14: reset po odświeżeniu, brak numeru kroku w URL, popstate/back/forward,
  sentinel dla adresu bez wcześniejszych szczegółów i bezpośrednie wyjście;
- 15: disabled „Gotuj” na szczegółach, komunikat i brak pustego ekranu trybu.

Dodatkowo test `RecipeDetailViewComponent` sprawdza etykietę oraz disabled
przycisku przy pustych `item`. Uruchomić zmienione specy Vitest, `npm run
lint` i `npm run build`; bez implementowania testów Playwright.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1 | user | `@smoke`, `@mobile` | własny przepis z `item`; brak | — |
| 2 | gość | `@smoke`, `@mobile` | publiczny przepis; brak | — |
| 3 | user/premium/admin | `@mobile` | publiczny przepis; brak | — |
| 4 | user | `@mobile` | kroki z nagłówkami; brak | — |
| 5 | user | `@mobile` | jeden i wiele `item`; brak | — |
| 6 | user | `@mobile` | przepis z poradami i bez; brak | — |
| 7 | user | `@mobile` | przepis z chrome aplikacji; brak | — |
| 8 | user | — | przepis z wariantem; brak | — |
| 9 | gość/user | — | prywatny/usunięty przepis; brak | — |
| 10 | gość | — | publiczny przepis; GA/Clickio stub | — |
| 11 | user | — | przepis z dziennikiem wizyt; brak | krok ręczny: sprawdzenie wpisów |
| 12 | user | `@mobile` | bezpośredni adres i odświeżenie; brak | — |
| 13 | user | `@mobile` | kilka kroków; brak | — |
| 14 | gość | `@mobile` | bezpośredni adres trybu; brak | — |
| 15 | user | `@mobile` | przepis bez `item`; brak | — |

## Czynności ręczne

Wykonać czynności z planu API oraz przejście ekranu w przeglądarce przy
1280 px i 375 px: wejście z obu tras, role właściciela/gościa/zalogowanego,
warianty, nagłówki, porady, granice nawigacji, ukryty chrome, wyjście,
systemowy Wstecz/Dalej, odświeżenie, adres bezpośredni, brak dostępu, brak
`item` i brak zgody Clickio. Statusy oznaczyć jako `PASS`, `FAIL`,
`NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Sufiks `/cooking` jest czytelny i stabilny; numer kroku pozostaje wyłącznie
  w historii przeglądarki, zgodnie z wymaganiem.
- Jeden komponent obsługuje oba konteksty, a parametr `isExplore`/rodzaj
  trasy wybiera serwis API; nie dublować logiki kroków.
- „Gotuj” pozostaje widoczne na szczegółach bez `item`, lecz disabled z
  komunikatem; wariant bieżący pochodzi z aktualnego DTO.
- GA używa jednego eventu `recipe_cooking_mode_open`; identyfikatory są
  techniczne i nie zawierają treści przepisu ani danych osobowych.
- Brak zmian historyjki PS-171 i brak zmian API; dokładne napisy można
  dostosować do istniejącego słownika UI bez zmiany zachowania.

## Historia zmian wymagań

Brak zmian historyjki PS-171. Plan doprecyzowuje kształt adresu `/cooking`,
nazwę eventu GA i zachowanie historii przeglądarki.
