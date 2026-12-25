# PS-179 — plan implementacji widoków

## Zakres i istniejące elementy

Zmiana dotyczy istniejącego standalone `CookingModePageComponent`:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.html`
- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.scss`
- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts`
- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.spec.ts`
- `src/index.html` tylko jeśli implementacja ładowania fontu wymaga zmiany globalnego zasobu.

Routing pozostaje bez zmian: `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Nie dodawać serwisu API ani zmieniać wywołań `RecipesService`/`ExploreRecipesService`.

## Założenia

- Zachować `ingredientsHidden`, `ingredientsExpanded`, `localStorage`, zdarzenie `storage`, `matchMedia('(max-width: 768px)')` oraz metody `hideIngredients()`/`showIngredients()` z PS-178; zmienia się wyłącznie prezentacja i położenie sterowania.
- Używać jednego przycisku `mat-icon-button` z dynamicznym `aria-label` i `matTooltip`: „Ukryj składniki” dla panelu widocznego oraz „Pokaż składniki” dla schowanego. Nie renderować tekstu etykiety.
- Do glifów użyć Material Symbols (`left_panel_close`/`left_panel_open`) przez dedykowany font-set/klasę, bez zmiany istniejących klasycznych `mat-icon` w pozostałej aplikacji.
- Ładowanie arkusza Material Symbols ograniczyć do trybu gotowania: dodać idempotentne doładowanie potrzebnego fontu przy wejściu do komponentu (bez duplikowania linku); brak lub opóźnienie fontu nie może blokować kliknięcia ani zmienić stanu.
- Zachować fokus klawiatury, widoczny focus ring i tooltip Material; rozmiar przycisku ma pozostać wygodny do obsługi dotykiem, mimo że zawiera tylko ikonę.
- Przy zmianie szerokości nie wykonywać GET ani nie resetować flagi. Dla pustej listy składników sterowanie pozostaje identyczne jak dla pełnej listy.

## HTML i stan komponentu

1. Zastąpić obecne dwa warianty dużego `mat-stroked-button` jednym przyciskiem ikonowym, którego glif i etykieta wynikają z `ingredientsHidden()`.
2. Na szerokości mobilnej pozostawić `.ingredients-toggle` nad `.cooking-content`, niezależnie od stanu panelu.
3. Na szerokości desktopowej:
   - gdy panel jest widoczny, umieścić przycisk w nagłówku `aside` obok `h2` „Składniki”, po jego prawej stronie;
   - gdy panel jest schowany, renderować przycisk przy lewej/górnej krawędzi kroku, w miejscu początku dawnej kolumny;
   - nie renderować osobnego desktopowego rzędu `.ingredients-toggle`.
4. Zachować mobilny `details`/`summary` „Składniki”; przycisk nie zastępuje zwijania paska.
5. Zachować obecne warunki wyświetlania na udanym ekranie trybu, istniejące stany ładowania/błędu/braku kroków oraz obsługę tras prywatnej i explore.

## SCSS i responsywność

- Przebudować desktopową siatkę `.cooking-content`, aby nagłówek panelu zawierał wiersz tytułu i ikony przy styku kolumn, a schowany wariant pozycjonował przycisk przy krawędzi `.step` bez odzyskania ograniczenia `max-width: 46rem`.
- Usunąć desktopowe wymiary i odstępy właściwe dużemu przyciskowi; zachować czytelny odstęp ikony od tytułu i krawędzi kroku.
- Na `<769px` zachować obecny rząd nad treścią i pasek składników pod krokiem; nie zmieniać semantyki `details`.
- Zweryfikować granicę dokładnie 769 px oraz przejście obu kierunków. Nie używać CSS, który ukrywa sterowanie na czas zmiany breakpointu.
- Dodać styl klasy Material Symbols tak, aby glif był prawidłowo wyrównany i nie dziedziczył klasycznej typografii Material Icons.

## Testy Vitest

Rozszerzyć istniejący `describe('ukrywanie składników')` w `cooking-mode-page.component.spec.ts`. Każdy test zachowuje `NoopAnimationsModule`, helper `toggleButton` może nadal wyszukiwać po `aria-label`, a po kliknięciu należy wykonać `fixture.detectChanges()`.

- GWT 1: przy widocznym panelu desktopowym przycisk ma etykietę „Ukryj składniki”, glif `left_panel_close`, jest w nagłówku panelu, a osobny `.ingredients-toggle` nad treścią nie występuje.
- GWT 2: kliknięcie desktopowego `left_panel_close` ukrywa kolumnę, ustawia klasę `ingredients-hidden`, oddaje miejsce krokowi i przenosi `left_panel_open` przy krawędź kroku.
- GWT 3: ponowne kliknięcie pokazuje pełną listę z nagłówkami i przenosi `left_panel_close` do nagłówka.
- GWT 4: na telefonie przycisk pozostaje nad treścią w obu stanach, `details` znika przy schowaniu, a po pokazaniu wraca zamknięty.
- GWT 5: sprawdzić `aria-label`, tooltip oraz brak widocznego tekstu etykiety dla obu stanów.
- GWT 6: zmienić mock `matchMedia` w obie strony; sprawdzić położenie/glif, niezmienioną flagę i brak ponownego GET.
- GWT 7: wykonać oba przełączenia dla `ingredients: []` i sprawdzić „Brak elementów”; istniejące testy trwałości, wariantu, kroku, wskazówek i `storage` pozostawić oraz dostosować tylko do nowego glifu/położenia.
- GWT 8: sprawdzić klasy/atrybut font-setu Material Symbols dla obu glifów oraz że pozostałe ikony komponentu nadal używają klasycznego Material Icons.

Komendy:

```text
npm run test:run -- src/app/pages/recipes/cooking-mode/cooking-mode-page.component.spec.ts
npm run lint
npm run build
```

Weryfikacja przeglądarkowa po implementacji: 1280 px i 375 px, oba stany panelu, próg 769 px, pusty stan oraz publiczna trasa explore; status zgodnie z `ps-feature-conventions`.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–3 | user | — | istniejący przepis z pełną listą; brak usług zewnętrznych | — |
| 4 | user | `@mobile` | istniejący przepis; brak usług zewnętrznych | — |
| 5–6 | user | `@mobile` | istniejący przepis; brak usług zewnętrznych | — |
| 7 | user | — | przepis z pustą listą składników; brak usług zewnętrznych | — |
| 8 | user | — | istniejący przepis; brak usług zewnętrznych | — |

Gość na publicznym przepisie i pozostałe role są objęte tym samym widokiem; rozszerzyć dane/rolę w późniejszym `/ps-e2e PS-179`, jeśli rejestr pokrycia tego wymaga.
