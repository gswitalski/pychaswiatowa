# PS-119 — plan implementacji widoków

## Cel i routing

Rozszerzyć istniejący ekran `/recipes/:id/edit/assist` o źródło „Opis AI”,
domyślne dla asysty wariantu, oraz przekazać szkic do istniejącego przeglądu
wariantu. `/recipes/new/assist`, zapis `POST /recipes/{id}/variants/ai`,
„Dodaj pusty” i „Utwórz kopię” pozostają bez zmiany.

## Pliki

- `src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.ts`
  i `.html` — wspólna obsługa źródeł z warunkowym trybem wariantu;
- `src/app/pages/recipes/recipe-variant-ai-assist/` — dziedziczenie/konfiguracja
  komponentu i ewentualny spec;
- `src/app/pages/recipes/services/ai-recipe-draft.service.ts`;
- `src/app/pages/recipes/services/recipe-draft-state.service.ts`;
- `src/app/pages/recipes/recipe-form/recipe-form-page.component.ts/.html/.scss`;
- `src/app/pages/recipes/recipe-form/recipe-form-page.component.spec.ts`;
- `shared/contracts/types.ts`;
- testy asysty oraz serwisu draftu.

Nie tworzyć nowej trasy. Wspólną logikę kredytów, błędów, obrazu i URL
utrzymać w obecnym komponencie/serwisie, bez drugiej implementacji.

## Asysta wariantu

W trybie `isVariantAssist()` dodać typ źródła `variant_instruction` i pozycję
przełącznika:

1. „Opis AI” z ikoną `auto_awesome`,
2. „Tekst”,
3. „Obraz”,
4. „Link URL”.

Bez `?source=` wariant wybiera „Opis AI”. Istniejące wartości query
`text|image|url` nadal mają pierwszeństwo. Asysta nowego przepisu zawsze
renderuje trzy dotychczasowe opcje i domyślnie „Tekst”.

Dla „Opis AI” wyświetlić pole tekstowe z etykietą, przykładami instrukcji i
licznikiem `n/500` (liczyć wartość wpisaną, a do requestu wysyłać trim).
Walidacja UI blokuje „Dalej” dla pustej instrukcji, mniej niż 3 znaków po
trimie lub braku litery. Nie zastępuje walidacji backendu.

Wpis instrukcji przechowywać osobno od tekstu importowanego. Przełączanie
źródła nie czyści instrukcji; po powrocie w tej samej wizycie wartość i licznik
wracają. Podczas generowania blokować przełącznik i „Dalej”. Zachować obecną
blokadę przy nieznanej liczbie wariantów, limicie 10, braku kredytów i
ładowaniu obrazów.

`buildRequest()` dla nowego źródła wysyła wyłącznie:

```text
source: "variant_instruction"
recipe_id: id z trasy
instruction: instruction.trim()
output_format: "pycha_recipe_draft_v1"
language: "pl"
```

Nie dołączać treści formularza ani lokalnego przepisu. Po sukcesie odświeżyć
kredyty, zapisać szkic do `RecipeDraftStateService` i przejść do edycji
źródłowego wariantu. Błędy 400/403/404/402/422/sieci pozostawiają ekran i
instrukcję; 422 pokazuje powody modelu. Pusty input w pozostałych źródłach
zachowuje dotychczasową nawigację.

## Stan szkicu i baner zmian

Rozszerzyć `AiRecipeDraftMetaDto` o opcjonalne `changes_summary?: string[]`.
W kontekście szkicu wariantu przechowywać także źródło asysty, np.
`source: 'text' | 'image' | 'url' | 'variant_instruction'`, aby formularz
nie pokazywał banera przy starszych źródłach.

`RecipeFormPageComponent` po odebraniu szkicu:

- zachowuje nazwę przepisu i widoczność rodziny;
- ustawia nazwę wariantu z `draft.name`;
- mapuje pozostałe pola dokładnie jak w PS-118;
- nad formularzem pokazuje tylko dla `variant_instruction` zamykany baner
  „Co zmieniło AI”, z maksymalnie 5 punktami i tekstem „To pomoc AI, a nie
  gwarancja poprawności”;
- nie pokazuje banera przy braku listy, pustej liście ani po jego zamknięciu.

Zamknięcie jest lokalne dla bieżącego szkicu. Wyjście z przeglądu czy
wyczyszczenie stanu nie przywraca banera. Istniejące `meta.warnings`,
ostrzeżenia obrazów i ich dismiss pozostają niezależne.

## Formularz i zapis

Nie zmieniać kontraktu zapisu. Przepływ pozostaje: wygeneruj → przejrzyj/
popraw → `POST /recipes/{id}/variants/ai` → szczegóły nowego wariantu.
Lista wariantów nie może przyrosnąć po samym generowaniu ani po wyjściu bez
zapisu. Nazwa pusta/zajęta, limit, niezapisane zmiany i nawigacja zachowują
zachowanie PS-118.

## Responsywność i dostępność

- pole i licznik muszą mieścić się w jednokolumnowym układzie asysty na
  wąskim ekranie;
- przełącznik, pole, przycisk i baner mają dostępne etykiety, fokus i
  `aria-live` dla błędów/loadingu;
- tekst przykładowych instrukcji nie może zastępować etykiety pola;
- podczas generowania nie zmieniać źródła ani nie wysyłać drugiego żądania.

## Testy Vitest

- kolejność i domyślność opcji tylko dla wariantu, `?source=`, brak opcji
  w `/recipes/new/assist` — scenariusz 1;
- licznik, przykłady, walidacja minimum/litery, nieaktywne „Dalej”,
  zachowanie instrukcji po przełączeniu i blokada podczas generowania —
  scenariusz 3;
- request zawiera `recipe_id` i `instruction`, bez treści przepisu, a udany
  szkic trafia do przeglądu bez zwiększenia listy — scenariusz 2;
- komunikaty i pozostawienie instrukcji po 400/422, kredytach, limicie i
  błędzie sieci — scenariusze 4, 5, 10, 11, 12;
- mapowanie szkicu, nazwa wariantu, zachowanie rodziny, brak okładki i
  istniejący zapis — scenariusze 6, 7, 9;
- baner: obecny dla 1–5 punktów, zamykalny, nieobecny dla pustej/brakującej
  listy i innych źródeł — scenariusz 8;
- regresja źródeł `text`, `image`, `url` i `/recipes/new/assist` — scenariusz
  13.

Uruchomić Vitest dla zmienionych plików, `ng lint` i `ng build`; bez E2E.

## Założenia planu

1. „Opis AI” jest zmianą zachowania tylko istniejącego komponentu asysty
   wariantu; wspólny szablon pozostaje źródłem UI dla importu.
2. Do `variantContext` zostanie dodany typ źródła, ponieważ sam fakt
   przeglądu wariantu nie odróżnia instrukcji od tekstu/obrazu/URL.
3. Nazwa wygenerowana przez model jest proponowaną nazwą wariantu, ale
   użytkownik może ją poprawić przed zapisem.
4. Baner nie próbuje porównywać pól szkicu ze źródłem; ufa opcjonalnej,
   znormalizowanej liście API i jasno oznacza ją jako pomocniczą.
5. Nie planować E2E ani testów realnego modelu; jakość semantyczna wymaga
   ręcznych próbek opisanych niżej.

## Zmiany w historyjce

Brak zmian wymaganych. Historyjka jednoznacznie określa kolejność opcji,
walidację, utrzymanie instrukcji, baner, brak regresji i brak E2E. Plan
doprecyzowuje jedynie techniczne przechowanie źródła w kontekście szkicu.

## Czynności ręczne

1. Jako właściciel otworzyć asystę wariantu bez query i z każdym
   `?source=text|image|url`; sprawdzić kolejność, domyślność i zachowanie
   starego importu.
2. Sprawdzić instrukcję krótką, bez litery, 500/501 znaków, przełączanie
   źródeł, loading, brak kredytu, limit 10 i wąski ekran.
3. Wygenerować szkic z podsumowaniem, zamknąć baner, wyjść i wrócić; sprawdzić
   że baner nie wraca, lista wariantów nie rośnie przed zapisem, a zapis tworzy
   wariant dopiero na końcu.
4. Przejść poprawne i odrzucone instrukcje, poprawić formularz, sprawdzić
   błędną/zajętą nazwę oraz wyjście bez zapisu.
5. Sprawdzić dostęp gościa, cudzego przepisu, wyłączonej flagi oraz regresję
   `/recipes/new/assist`; status zapisać jako `PASS`, `FAIL`, `NIE_WYKONANO`
   albo `WYMAGA_WERYFIKACJI`.
