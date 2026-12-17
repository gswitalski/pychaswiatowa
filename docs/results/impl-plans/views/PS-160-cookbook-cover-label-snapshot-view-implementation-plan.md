# PS-160 — plan implementacji widoków

## Decyzja architektoniczna

Ponownie użyć istniejącego `RecipeImageAiLabelComponent` z PS-159 i
rozszerzyć go tylko o dane okładki. Komponent ma pokazywać pełne zdanie oraz
dekoracyjną oficjalną ikonę UE wyłącznie dla `significant_modification` i
`full_visualization`. Nie używać tooltipa ani samej ikony jako informacji,
nie zmieniać URL-a i nie umieszczać tekstu w pikselach obrazu.

Teksty pozostają wspólne:

- `significant_modification` — „Zdjęcie zmodyfikowane z wykorzystaniem AI”;
- `full_visualization` — „Wizualizacja potrawy wygenerowana przez AI”.

## Kontrakty i współdzielony komponent

- Dostosować typy frontendowe w `shared/contracts/types.ts` do nowych pól
  `cover_image_origin` (oraz administracyjnego locka, jeśli jest używany w
  stanie) i zmapować je w serwisach `PublicCookbookService` oraz
  `AdminApiService`.
- Rozszerzyć `PublicCookbookCardInput` o `coverImageOrigin` i przekazywać
  origin z listy opublikowanych książek oraz promocji na stronie głównej.
- Wykorzystać istniejący `RecipeImageAiLabelComponent`; nie tworzyć drugiego
  komponentu o tej samej odpowiedzialności. Ikona pozostaje
  `aria-hidden="true"`, a pełne zdanie jest widoczne dla wszystkich.
- Każdy stan błędu obrazu musi wyłączyć etykietę razem z obrazem. Po zmianie
  danych wejściowych wyzerować stan błędu, aby etykieta nie zniknęła po
  udanym ponownym załadowaniu.

## Powierzchnie publiczne

- `src/app/shared/components/public-cookbook-card/`:
  - renderować etykietę pod/obok działającego obrazu okładki, bez nakładania
    jej na fotografię,
  - gdy obraz jest dostępny, `aria-label` linku ma zawierać tytuł oraz pełne
    zdanie; przy fotografii, pustym origin, pustej ścieżce albo błędzie
    ładowania ma pozostać sam tytuł,
  - przy błędzie ukryć etykietę razem z fallbackiem i zachować obecny znak
    braku okładki.
- `src/app/pages/cookbooks/published-cookbooks-page.component.*` oraz
  `src/app/pages/landing/components/promoted-cookbooks-section/*`: przekazać
  origin do wspólnej karty, bez duplikowania logiki tekstu. Dotyczy to listy
  opublikowanych książek i promocji na stronie głównej.
- `src/app/pages/cookbooks/public-cookbook-detail-page.component.*`:
  pokazać etykietę przy działającym obrazie okładki szczegółu publicznej
  książki. Przy fallbacku po błędzie etykieta znika; tytuł namalowany na
  okładce pozostaje ukryty przed czytnikiem tak jak obecnie. Nie dodawać
  etykiety do zdjęć przepisów poza już istniejącym użyciem karty PS-159.

## Powierzchnie administracyjne

- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.*`:
  rozszerzyć model wiersza o origin, pokazać pełne zdanie przy działającej
  miniaturze i ukryć je przy braku pliku lub błędzie. Nie używać origin
  okładki w tabeli przepisów.
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.*`:
  pokazać origin przy działającej okładce szczegółu, znikający po błędzie,
  oraz zachować istniejącą etykietę miniatur przepisów jako niezależną
  etykietę zdjęcia przepisu. Nie dodawać przełącznika ani akcji poprawy samej
  etykiety; zmiana klasyfikacji wymaga istniejącej akcji ustawienia okładki
  albo generatora.
- Podgląd w
  `admin-cookbook-ai-cover-dialog.component.*` nie dostaje oficjalnej
  etykiety przed zapisem. Po zapisie szczegół pobiera nowe dane z API i
  pokazuje etykietę; anulowanie nie zmienia widoku okładki.
- Akcja „Ustaw jako okładkę” i „Odśwież okładkę” pozostaje jedynym sposobem
  ustawienia snapshotu ze zdjęcia. Nie pokazywać etykiety dla fotografii,
  pustego originu, braku pliku ani placeholdera.

## Układ, responsywność i dostępność

- Etykieta jest sąsiadem obrazu, nie warstwą przykrywającą plik. Zachować
  pełne zdanie, zawijanie `overflow-wrap`, czytelny `line-height` i odstęp.
- Na szerokości 1280 sprawdzić, że etykieta nie koliduje z tytułem książki.
  Na szerokości 375 dobrać szerokość kontenera tak, aby pełne zdanie łamało
  się zarówno na karcie, jak i przy miniaturze tabeli admina.
- Obraz okładki ma pozostać dekoracyjny, gdy tak jest obecnie; tekst etykiety
  jest zwykłym widocznym tekstem. Ikona UE ma `aria-hidden="true"`. Nazwa
  dostępna publicznej karty zawiera zdanie tylko wtedy, gdy obraz i etykieta
  są faktycznie wyświetlane.
- Nie zmieniać zachowania lazy loadingu, placeholderów, tytułu namalowanego
  na okładce, routingu ani linków.

## Testy Vitest

- `RecipeImageAiLabelComponent`: oba zdania, wspólna ikona, dekoracyjność
  ikony, brak etykiety dla fotografii, pustego originu i `null`.
- `PublicCookbookCardComponent`: przekazanie originu, pełne `aria-label`
  linku przy działającym obrazie, sam tytuł dla fotografii/pustego originu,
  reset po zmianie danych oraz zniknięcie etykiety i zdania po błędzie obrazu.
- Lista opublikowanych książek i sekcja promocji: mapowanie pola okładki.
- `PublicCookbookDetailPageComponent`: etykieta działającej okładki,
  fallback bez etykiety po błędzie i reset po ponownym wczytaniu.
- `AdminCookbooksPageComponent`: origin miniatury, label przy działającym
  obrazie i brak labela po błędzie/braku pliku.
- `AdminCookbookDetailPageComponent`: origin okładki, błąd okładki bez
  labela, niezależna etykieta miniatur przepisu, brak etykiety w dialogu
  podglądu generatora oraz zachowanie akcji ustawienia/odświeżenia.
- Testy serwisów/maperów dla listy, promocji, szczegółu publicznego i listy
  oraz szczegółu admina: poprawne przeniesienie originu i brak originu przy
  pustej ścieżce.
- Nie planować testów Playwright/E2E.

## Weryfikacja przeglądarkowa po implementacji

Sprawdzić jako gość publiczną listę książek, szczegół opublikowanej książki
i promocję na stronie głównej; jako administrator listę oraz szczegół panelu,
w tym książkę nieopublikowaną i niepromowaną. Dla każdej powierzchni
sprawdzić modyfikację, wizualizację, fotografię, pusty origin, brak pliku i
błąd ładowania. Powtórzyć przy szerokości 1280 i 375 px, zwłaszcza zawijanie
pełnego zdania na karcie i przy miniaturze tabeli.

## Założenia planu widoków

1. PS-159 dostarczył legalny lokalny asset ikony UE i komponent etykiety;
   implementacja rozszerzy istniejące użycie zamiast dodawać drugi asset lub
   zastępować ikonę ikoną Material.
2. `cover_image_origin` jest jedynym polem potrzebnym do rysowania tekstu;
   `cover_image_origin_locked` pozostaje danymi administracyjnymi i nie
   steruje treścią etykiety.
3. Etykieta pojawia się od razu z odpowiedzią API, bez osobnego przełącznika,
   odczytu tabeli ani zużycia kredytów.
4. Publiczna karta jest wspólnym komponentem dla katalogu i promocji, więc
   reguła `aria-label` oraz obsługa błędu obowiązuje oba miejsca.
5. Okładka publiczna i admina ma etykietę tylko przy faktycznie działającym
   obrazie; historyczne pochodzenie bez pliku jest ignorowane.
