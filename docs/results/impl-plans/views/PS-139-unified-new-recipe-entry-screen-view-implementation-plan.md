# PS-139 — plan implementacji widoków

## Decyzja architektoniczna

Przekształcić istniejący `RecipeNewAssistPageComponent` w kanoniczny,
zunifikowany ekran `/recipes/new/assist`, zamiast tworzyć drugi formularz.
Asysta wariantu `/recipes/:id/edit/assist` zachowuje obecny przełącznik i
tryb `variant_instruction`, bez przycisku wyszukiwania.

## Routing i wejścia

- `/recipes/new/assist` pozostaje trasą ekranu tworzenia.
- `/recipes/new/start` przestaje renderować karty i przekierowuje do
  `/recipes/new/assist` (stare linki pozostają kompatybilne).
- wszystkie wejścia „Dodaj przepis” (sidebar, lista, dashboard, topbar,
  checkout success) kierują bezpośrednio do `/recipes/new/assist`;
  usunąć mobilny query `source=image` — parametr nie wybiera trybu.
- `onBack` z tworzenia wraca do poprzedniego widoku albo bezpiecznej ścieżki
  listy; nie wraca do kart. Guardy logowania i kompletności profilu pozostają.

## Komponenty i stan

Zmienić istniejący standalone `pych-recipe-new-assist-page` (OnPush,
Angular Material), pozostawiając współdzielone komponenty zdjęć, kamery,
kredytów i `RecipeDraftStateService`.

- sygnały `text`, `images`, `imageMessages`, `isLoading`, `errorMessage`,
  `unprocessableReasons` pozostają źródłem stanu;
- w trybie tworzenia nie używać `source` do przełączania; edytor tekstu i
  strefa zdjęć są renderowane równocześnie;
- `canUseWebSearch` nadal zależy od `admin` i braku asysty wariantu;
- dodać computed dla `trimmedText`, poprawnego samodzielnego URL-a,
  `hasInput`, disabled `Dalej` i disabled wyszukiwania;
- `Pusty formularz` czyści draft, tekst, zdjęcia i błędy, po czym nawiguje do
  `/recipes/new`; działa również przy wyczerpanych kredytach.

## Reguły akcji

`Dalej`:

1. podczas ładowania/przetwarzania zdjęć nic nie robi;
2. przy gotowych zdjęciach buduje `source: image`, wszystkie zdjęcia oraz
   opcjonalne `text` jako wskazówkę — zawsze jedno wywołanie;
3. bez zdjęć i gdy cały tekst po `trim` jest poprawnym URL-em buduje
   `source: url`;
4. bez zdjęć i z innym niepustym tekstem buduje `source: text`;
5. bez tekstu i zdjęć nie wysyła requestu i pozostaje na stronie.

Po sukcesie użyć dotychczasowego `RecipeDraftStateService` i otworzyć
`/recipes/new` jako prywatny draft. Zachować odświeżanie kredytów, obsługę
422/402/413/401 oraz blokadę przy wyczerpanej puli.

`Wyszukaj w internecie`:

- osobny przycisk obok edytora, widoczny wyłącznie adminowi;
- pobiera ten sam tekst, wymaga 3–500 znaków po `trim` i litery;
- jest nieaktywny przy zdjęciach, przetwarzaniu i ładowaniu;
- woła istniejący `searchWebRecipe`, zachowuje publiczny draft, notatkę URL i
  obraz źródłowy;
- dla innych ról nie renderuje się i nie może zostać uruchomiony metodą
  komponentu.

## Szablon i responsywność

- tytuł: `Dodaj przepis`;
- jednocześnie widoczne textarea tekstu, pełna strefa zdjęć (wklejanie,
  pliki, aparat, drag-and-drop, 1–5 zdjęć) oraz `Pusty formularz`;
- przy zdjęciach tekst jest opisany jako wskazówka analizy obrazu;
- usunąć wybór źródła, osobne pola URL i tryb web-search z głównego ekranu;
  nie usuwać przełącznika wariantu;
- układ desktopowy obok siebie zgodnie z istniejącym SCSS, na szerokości
  mobilnej jedna kolumna; zachować aria-labels, statusy live, limity i
  focus po operacjach zdjęciowych;
- zachować banner kredytów, spinner, komunikaty błędów i tooltipy.

## Serwisy i kontrakty

`AiRecipeDraftService.generateDraft` przekazuje DTO z planu API; metoda
`searchWebRecipe` pozostaje bez zmian. `RecipeDraftStateService` i formularz
przepisu pozostają bez zmian poza ewentualnym zachowaniem istniejącego
kontekstu publicznego wyszukiwania.

## Testy Vitest

Rozszerzyć testy komponentu i routingu o scen. 1–12:

- scen. 1–2: wspólne wejścia, trzy kontrolki, usunięcie kart, pusty formularz
  przy danych i wyczerpanych kredytach;
- scen. 3–6: puste `Dalej`, wybór text/url/image, kolejność zdjęć i wskazówka
  tekstowa w jednym requestcie;
- scen. 7–10: przycisk wyszukiwania tylko dla admina, walidacja 3–500,
  wynik publiczny, `Dalej` admina nigdy nie wywołuje wyszukiwania, brak
  przycisku w asyście wariantu;
- scen. 11–12: blokada kredytów, zachowanie pustego formularza i komunikat
  treści niebędącej pojedynczym przepisem;
- przypadki brzegowe: limity/formaty zdjęć, limit 50 000 znaków, podwójne
  kliknięcie, URL z dodatkowymi słowami, loading i wygaśnięta sesja.

Nie planować testów `e2e/**`.

## Założenia

1. Istniejący komponent asysty jest wystarczającą bazą dla ekranu; jego tryb
   wariantu zostaje rozdzielony warunkiem trasy.
2. `/recipes/new/start` pozostaje jako kompatybilny redirect, a nie usuwana
   trasa, aby stare zakładki i linki nie kończyły się 404.
3. URL rozpoznaje się wyłącznie z całego, obciętego tekstu; tekst z dodatkami
   pozostaje źródłem `text`.
4. Dotychczasowe limity, komunikaty, preview, kompresja i obsługa błędów
   zdjęć są ponownie użyte bez zmiany semantyki.

## Weryfikacja

`ng test`/Vitest dla zmienionych speców, `ng lint` i `ng build`. Po
implementacji osobna weryfikacja przeglądarkowa scenariuszy wskazanych w
Definition of Done na szerokości 1280 i 375 px.
