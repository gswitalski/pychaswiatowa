# PS-172 — plan implementacji widoków

## Zakres

Rozszerzyć istniejący `CookingModePageComponent` z PS-171. Nie tworzyć
osobnego ekranu, routingu ani serwisu API. Tryb nadal działa poza layoutami
aplikacji i pobiera jeden `RecipeDetailDto` dla faktycznie wybranego wariantu.

## Pliki

Modyfikowane:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts` —
  sygnał stanu panelu, reakcja na zmianę szerokości i zachowanie przy zmianie
  kroku.
- `cooking-mode-page.component.html` — panel składników między krokiem a
  wskazówkami na telefonie oraz kolumna obok kroku na szerokim ekranie.
- `cooking-mode-page.component.scss` — układ od progu `769px`, wygląd panelu
  i stan pusty.
- `cooking-mode-page.component.spec.ts` — testy Vitest istniejącego ekranu.

Nie modyfikować routingu, serwisów, kontraktów ani komponentu szczegółów.

## Stan i zachowanie komponentu

Dodać:

- `ingredientsExpanded` — stan rozwinięcia używany wyłącznie poniżej `769px`,
  początkowo `false`;
- `isMobileViewport` — sygnał aktualizowany przez `matchMedia('(max-width:
  768px)')`, z bezpiecznym sprzątaniem listenera;
- `ingredients` — `computed` zwracające `recipe()?.ingredients ?? []`;
- `hasIngredients` — `ingredients().length > 0`.

Na szerokości co najmniej `769px` panel jest zawsze widoczny i nie pokazuje
kontrolki zwijania. Na telefonie renderować sekcję pod bieżącym krokiem i nad
`Wskazówki`; domyślnie zwiniętą, z dostępną nazwą „Składniki” lub istniejącym
równoważnym słownictwem UI. Rozwinięcie pokazuje wszystkie elementy w
oryginalnej kolejności, w tym `header`.

Pustą tablicę pokazać jako „Brak elementów” zarówno w kolumnie, jak i w
rozwijanej sekcji. Sekcja mobilna pozostaje dostępna także dla pustego stanu.
Panel składników i wskazówki muszą być niezależne; otwarcie jednego nie zmienia
drugiego.

Przy `Wstecz`, `Dalej` i obsłudze `popstate` nie resetować
`ingredientsExpanded`; resetować nadal `tipsExpanded`, zgodnie z PS-171.
Po ponownym utworzeniu komponentu, odświeżeniu i nowym wejściu stan składników
ma wrócić do `false`. Przy przejściu szeroki ekran → telefon zachować ostatni
stan mobilny. Zmiana szerokości ma przełączyć prezentację bez ponownego GET.

## Układ i dostępność

Wprowadzić kontener treści, który od `769px` tworzy dwie kolumny:
składniki po lewej, bieżący krok po prawej. Nagłówek przepisu pozostaje nad
układem, a wskazówki i przyciski pozostają w kolejności wynikającej z projektu.
Na telefonie kolejność ma być: duży tekst kroku, panel składników,
`Wskazówki` (jeśli są), `Wstecz/Dalej`.

Panel mobilny używa natywnego `details/summary` albo równoważnego kontrolera
z `aria-expanded` i `aria-controls`; stan jest synchronizowany z sygnałem.
Elementy `header` otrzymują semantyczny nagłówek, a `item` listę pozycji.
Nie dodawać odznaczania, edycji ani przeliczania porcji. Długa lista może
wydłużać stronę i jest przewijana razem z trybem; przyciski nie są przyklejane.

## Pokrycie testami Vitest

Rozszerzyć spec komponentu o:

- pełną listę `ingredients` z nagłówkami i pozycjami aktywnego wariantu;
- widoczność obok kroku od `769px` i kolejność pod krokiem na telefonie;
- zwinięcie przy pierwszym wejściu poniżej `769px`, rozwinięcie listy i
  niezależność od wskazówek;
- komunikat „Brak elementów” dla pustej tablicy, także w sekcji mobilnej;
- zachowanie rozwinięcia przy przyciskach Wstecz/Dalej i `popstate`;
- reset po ponownym utworzeniu/odświeżeniu komponentu oraz zachowanie stanu
  przy zmianie szerokości;
- brak zmian wywołań API, wariantu, historii kroków i istniejącego zachowania
  wskazówek.

Mock `matchMedia` musi obsłużyć zmianę szerokości i usuwanie listenera.
Uruchomić zmienioną specyfikację, `npm run lint` i `npm run build`.
Nie implementować testów Playwright w tym planie.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1 | user | `@smoke`, `@mobile` | wariant z nagłówkami i pozycjami | — |
| 2 | gość | `@smoke`, `@mobile` | publiczny przepis | — |
| 3 | user | `@mobile` | pusty `ingredients` | — |
| 4 | user | `@mobile` | wskazówki i składniki | — |
| 5 | user | `@mobile` | kilka kroków | — |
| 6 | user | `@mobile` | zmiana szerokości okna | — |
| 7 | user | — | bez dostępu/usunięty wariant | — |

Testy Playwright są osobnym artefaktem `/ps-e2e`; wpisy nie są implementowane
w ramach planu widoków.

## Czynności ręczne

Po implementacji przejść ekran przy szerokości 1280 px i 375 px: obie trasy
trybu, wariant, role gościa i zalogowane, nagłówki, pusty stan, niezależne
wskazówki, utrzymanie rozwinięcia przy Wstecz/Dalej, zmianę szerokości,
ponowne wejście oraz brak dostępu. Oznaczyć `PASS`, `FAIL`, `NIE_WYKONANO`
albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Próg `769px` odpowiada istniejącemu układowi szczegółów; media query i
  `matchMedia` muszą używać tej samej granicy.
- Rekomendowany napis kontrolki mobilnej to „Składniki”; nie występuje ona na
  szerokim ekranie.
- Do zachowania stanu użyć wyłącznie sygnału komponentu, bez
  `localStorage`/`sessionStorage`.
- Nie zmieniać dużego tekstu kroku, historii przeglądarki, wyjścia, analityki
  ani stanów ładowania i błędu z PS-171.
- Przy zmianie szerokości układ przełącza się natychmiast, ale dane i aktywny
  krok pozostają bez zmian.

## Historia zmian wymagań

Brak zmian historyjki PS-172.
