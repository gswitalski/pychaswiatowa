# PS-120 — plan implementacji widoków

## Cel i zakres

Dodać obsługę `is_air_fryer` do istniejących widoków i wspólnych komponentów,
bez nowej trasy i bez osobnego mechanizmu prezentacji. Wzorzec wizualny
`is_grill` zostaje zachowany, z ikoną `mode_fan`, napisem „Air fryer” oraz
podpowiedziami określonymi w historyjce.

## Pliki

- `src/app/pages/recipes/recipe-form/recipe-form-page.component.ts/.html`;
- `src/app/pages/recipes/recipe-form/components/recipe-basic-info-form/`
  (`.ts`, `.html`, `.scss`);
- `src/app/pages/recipes/recipe-form/components/recipe-variants-section/`
  (`.ts`, `.html` i spec);
- `src/app/shared/components/recipe-card/` (`recipe-card.ts`, `.html`,
  mapper i test);
- `src/app/pages/recipes/recipe-detail/components/recipe-header/`
  (`.html`, `.scss` i spec);
- `src/app/shared/components/recipe-detail-view/` oraz modele/mapery używane
  przez szczegół;
- `src/app/pages/explore/models/explore-filters.model.ts`;
- `src/app/pages/explore/components/explore-recipe-filters/` (`.ts`, `.html`,
  `.spec.ts`);
- `src/app/pages/explore/services/explore-filter-state.service.ts` i spec;
- `src/app/pages/explore/services/public-recipes.facade.ts`,
  `explore-page.component.ts` oraz spec, jeśli typ parametrów tego wymaga;
- `src/app/core/services/public-recipes.service.ts`;
- `src/app/pages/recipes/services/recipes.service.ts` i modele własnej listy,
  wyłącznie dla propagacji nowych DTO (bez nowego filtra);
- testy komponentów kart, kolekcji i szczegółu, gdy ich fixture wymaga pola.

Nie tworzyć nowego komponentu karty ani nowej strony katalogu.

## Formularz, warianty i AI

1. Rozszerzyć model formularza o `isAirFryer: FormControl<boolean>` z wartością
   `false`, getterem oraz mapowaniem odczytu/zapisu. Przełącznik umieścić pod
   grillem, z etykietą „Air fryer” i tekstem:
   „Przepis jest na frytkownicę beztłuszczową.”
2. Zachować niezależność trzech przełączników, stan dirty, guard
   niezapisanych zmian i zachowanie edycji częściowej. Nowy przepis oraz pusty
   wariant startują z `false`; kopia bierze wartość źródła.
3. Przy mapowaniu szkiców AI nie wyprowadzać flagi z treści ani z promptu.
   Zwykły szkic dostaje `false`, a szkic wariantu z instrukcji wartość źródła
   zgodnie z odpowiedzią API. Zapis wysyła aktualny stan formularza.
4. W sekcji wariantów dodać `is_air_fryer` do fixture/modelu chipów. Renderować
   „Air fryer” tylko przy wariancie z włączoną flagą, gdy backend zgłasza
   różnicę między wariantami. Przełącznik wariantów na szczegółach nadal
   pokazuje wyłącznie nazwę.

## Wspólna karta i nagłówek szczegółów

- Rozszerzyć wejściowy DTO/maper karty o `isAirFryer` i renderować ikonę
  `mode_fan` z tooltipem „Air fryer” tylko dla `true`. Nie zmieniać układu
  ani breakpointu istniejącej ikony grilla.
- W nagłówku szczegółów dodać nieklikalny chip „Air fryer” z
  `matChipAvatar` `mode_fan`, obok istniejących chipów i z analogiczną
  dostępnością/stylingiem. Chip nie pojawia się dla `false`.
- Ponieważ te komponenty są wspólne, ta sama implementacja obsłuży Odkrywaj,
  własną listę, kolekcje i prywatne szczegóły. Lista kolekcji musi jedynie
  zachować pole w mapowaniu odpowiedzi; nie dodawać tam filtra.

## Odkrywaj: filtr, URL i ładowanie

1. Dodać `airFryer: boolean` do `ExploreFilters` i domyślnie ustawić `false`.
   Rozszerzyć `ToggleFilter`, reset, `hasActiveFilters`, mapowanie z/do query
   params oraz parametry API.
2. Przełącznik umieścić obok termorobota i grilla: podpis „Air fryer”,
   tooltip „Pokaż przepisy na air fryer”, ikona `mode_fan`. Zachować istniejące
   zachowanie responsywne: poniżej 960 px ukrywa się podpis, zostaje ikona.
3. URL i request zawierają `air_fryer=true` tylko przy wartości `true`.
   `air_fryer` o innej wartości z adresu pozostaje wyłączony, a wyczyszczenie
   filtrów usuwa parametr. Nie zmieniać sortowania, paginacji, stanów
   loading/error/empty ani łączenia filtrów.
4. Facade i mapery przekazują `is_air_fryer` do wspólnej karty i szczegółu.
   Przy dopasowaniu niedomyślnego wariantu karta ma użyć już zwróconego
   reprezentanta, tak jak dla grilla.

## Testy Vitest

- formularz: kontrolka, teksty, wartości domyślne, odczyt edycji, zapis
  kombinacji i brak wyzerowania przy częściowym PUT — scenariusze 1–3;
- pusty wariant, kopia, szkic AI i zapis wartości przełącznika — scenariusze
  4–6;
- filtr: domyślność, kliknięcie, URL, request, reset, błędna wartość,
  breakpoint podpisu oraz koniunkcja z grillem i pozostałymi filtrami —
  scenariusze 7–9;
- karta i nagłówek: ikona/chip dla true, brak dla false, właściwy tooltip,
  szczegół niedomyślnego wariantu — scenariusz 10;
- własna lista, kolekcje i prywatne szczegóły: pole w mapowaniu, wspólna
  ikona/chip, brak nowego filtra — scenariusz 11;
- sekcja wariantów: chip tylko przy różnicy i wartości true oraz brak chipa
  na przełączniku szczegółów — scenariusz 12;
- regresja grilla, termorobota, ulubionych, „chcę wypróbować”, stanów pustych
  i istniejącego filtra trójstanowego — scenariusze 8, 11 i 14.

Uruchomić Vitest dla zmienionych plików, `ng lint` i `ng build`; bez E2E.

## Założenia planu

1. „Air fryer” jest trzecim niezależnym przełącznikiem w istniejącym
   `recipe-basic-info-form`, a nie nowym formularzem ani wspólnym enumem
   trybów gotowania.
2. Wspólna karta i wspólny widok szczegółu pozostają jedynymi miejscami
   rysowania ikony/chipa; kolekcje i Odkrywaj nie dostają kopii markup.
3. Parametr stanu UI nazywa się `airFryer`, a parametr URL/API
   `air_fryer`; mapowanie izoluje konwencję camelCase od kontraktu backendu.
4. Responsywność wykorzystuje istniejący breakpoint i style grilla. Nowy
   tooltip/etykieta nie zmienia wysokości ani kolejności pozostałych filtrów.
5. Fixture’y starszych testów mogą przyjmować brak pola jako `false`, ale
   testy nowej funkcji wymagają jawnego `is_air_fryer`, aby nie ukrywać
   brakującego mapowania.
6. Nie dodawać filtra trójstanowego na własnej liście, filtra administracyjnego
   ani chipa do przełącznika wariantów na szczegółach, zgodnie z zakresem.

## Zmiany w historyjce

Brak zmian wymaganych. Historyjka zawiera komplet napisów, ikonę, breakpoint,
ekrany docelowe, zachowanie AI, regułę chipów i zakres poza Odkrywaj. Plan
porządkuje tylko rozdzielenie stanu `airFryer` od kontraktu `air_fryer`.

## Czynności ręczne

1. Otworzyć tworzenie i edycję przepisu; sprawdzić kolejność przełączników,
   podpowiedź, stan początkowy, dirty state oraz zapis każdej kombinacji z
   grillem i termorobotem.
2. Dodać pusty wariant, skopiować wariant z flagą i otworzyć oba w edycji;
   potwierdzić odpowiednio `false` i dziedziczenie, a następnie niezależną
   zmianę kopii.
3. Otworzyć asystę AI dla zwykłego szkicu i wariantu z instrukcji; sprawdzić,
   że tekst nie włącza flagi, a zapis respektuje przełącznik formularza.
4. Na Odkrywaj przełączyć Air fryer, grill i wszystkie pozostałe filtry;
   sprawdzić podpis, tooltip, ikonę, URL `air_fryer=true`, reset oraz pusty
   wynik. Powtórzyć poniżej 960 px i z niedomyślnym wariantem.
5. Sprawdzić kartę oraz nagłówek szczegółów na Odkrywaj, własnej liście,
   kolekcji i prywatnym szczególe; potwierdzić ikonę/chip tylko dla true.
6. Sprawdzić listę wariantów przy jednakowych i różnych wartościach flagi;
   chip ma być wyłącznie przy włączonym wariancie i nie pojawiać się na
   przełączniku szczegółów. Status zapisać jako `PASS`, `FAIL`,
   `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`; nie wykonywać wdrożenia zdalnego.
