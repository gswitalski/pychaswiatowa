# PS-144 — plan implementacji widoku

## Cel

Dodać publiczną stronę książki pod `/cookbooks/:id`, dostępną dla gościa,
Free, Premium i administratora. Gość ma `PublicLayout`, a konto pozostaje w
`MainLayout` z menu bocznym; trasa nie może wejść do dashboardu ani panelu.
Strona używa `GET /public/cookbooks/:id` i pokazuje nagłówek oraz karty
przepisów w kolejności z API.

## Zakres zmian

### Routing i stan strony

- Dodać trasę `cookbooks/:id` w obu publicznych gałęziach routingu albo
  wydzielić wspólny bezguardowy komponent tak, aby działał dla gościa i
  zalogowanego. Nie dodawać `authenticatedMatchGuard`.
- Dodać `PublicCookbookService` (lub metodę w istniejącym serwisie
  publicznym), wywołującą wyłącznie `supabase.functions.invoke` i mapującą
  błąd `404` do stanu `notFound`, a pozostałe błędy do stanu `error`.
- Strona ma osobne sygnały `loading`, `ready`, `notFound` i `error`; podczas
  ładowania nie renderować pustego nagłówka. Błąd pokazuje komunikat i
  przycisk ponowienia, a brak książki wyłącznie „Nie znaleziono książki”.
- Ustawić tytuł karty przeglądarki na tytuł książki po sukcesie, a wartość
  zastępczą podczas ładowania/błędu zgodnie z istniejącym serwisem tytułu.

### Link z homepage

- W `PromotedCookbooksSectionComponent` opakować każdą całą kartę
  `RouterLink` do `/cookbooks/{id}` z nazwą linku równą tytułowi. Fallback
  obrazu także pozostaje w linku.
- Nie zmieniać endpointu, puli, limitu ośmiu, losowania ani działania
  strzałek. Kliknięcie strzałki ma nadal obsługiwać wyłącznie scrollera i nie
  może uruchamiać linku karty.
- Zaktualizować testy komponentu o linki, ścieżkę i etykietę; zachować
  dostępność klawiaturową i brak linku na samych strzałkach.

### Nagłówek książki

- Dodać standalone `PublicCookbookDetailPageComponent` oraz lokalne
  template/Sass/spec w `src/app/pages/cookbooks/` (albo równoważnej stronie
  publicznej, bez mieszania z panelem administratora).
- Nagłówek ma wyśrodkowaną kolumnę treści o maksymalnej szerokości około
  1400 px. Od `600px` układ to okładka po lewej i tekst po prawej; poniżej
  `600px` okładka stoi nad tekstem.
- Okładka ma proporcję `3:4`, szerokość około 240 px, wyrównanie do góry oraz
  identyczne zachowanie jak homepage: ścieżka `http(s)` bez zmian, inna
  ścieżka przez `recipe-images`, błąd obrazu zamienia zdjęcie na ikonę
  sztućców, ale nie usuwa danych tekstowych.
- Na obrazie renderować tytuł wersalikami do trzech linii i podtytuł do dwóch
  w zwalidowanym `title_color`; tekst obrazu ma `aria-hidden`, ponieważ
  dostępny tytuł strony znajduje się po prawej.
- Po prawej wyświetlić pełny tytuł jako nagłówek oraz opcjonalny podtytuł i
  opis jako zwykły tekst w kolorach strony. Puste pola nie tworzą pustych
  linii. Nie używać koloru okładki ani wersalików dla tekstu po prawej.

### Lista przepisów

- Pod nagłówkiem dodać heading „Przepisy”. Dla pustej tablicy pokazać
  komunikat, że książka nie ma przepisów; nie renderować kart.
- Użyć istniejącego `RecipeCardComponent` w trybie `routeType="public"` albo
  wydzielić jego czyste mapowanie do `RecipeCardData`, bez kopiowania
  template. Przekazać zdjęcie, kategorię, sprzęty, `isFavorite`,
  `isOwnRecipe` i `inMyCollections`.
- Każdy element API renderować jako osobną kartę, także dwie wersje jednej
  potrawy. Dla rodziny z więcej niż jedną aktywną wersją przekazać
  `variantName` i metadane tak, by nazwa wersji pojawiła się na karcie;
  pojedyncza wersja nie dostaje dopisku.
- Link karty ma prowadzić do istniejącego publicznego URL
  `/explore/recipes/:id-:slug` z parametrem konkretnego wariantu, jeśli
  karta ma warianty. Nie dodawać menu usuwania ani ustawiania okładki.
- Dla gościa wszystkie osobiste oznaczenia pozostają niewidoczne; dla konta
  zachować istniejące znaczenie serca, „Mój przepis” oraz „W moich
  kolekcjach”. Błąd obrazu jednej karty obsługuje istniejąca karta i nie
  chowa nagłówka ani pozostałych kart.

### Pliki do zmiany lub dodania

- `src/app/app.routes.ts` — bezguardowe trasy `/cookbooks/:id` dla obu
  layoutów, z zachowaniem istniejących matcherów.
- `src/app/pages/landing/components/promoted-cookbooks-section/` — linkowanie
  całej karty oraz testy.
- `src/app/pages/cookbooks/` — strona, template, Sass i test jednostkowy.
- `src/app/core/services/public-cookbook.service.ts` i spec — wywołanie
  endpointu oraz mapowanie statusów.
- `shared/contracts/types.ts` — import DTO z planu API.

Nie zmieniać panelu administratora, komponentu `PublicRecipesSectionComponent`,
losowania homepage, RLS ani bezpośrednich odczytów tabel.

## Testy Vitest

Pokryć scenariusze GWT 1–13 oraz 15:

- wejście z każdej karty homepage, w tym fallbacku, właściwy URL, brak
  reakcji strzałek i dostępność dla gościa oraz wszystkich ról;
- routing w `PublicLayout` i `MainLayout`, brak dashboardu/panelu;
- stan ładowania bez migotania treści, sukces, 404 jako „Nie znaleziono”,
  błąd z ponowieniem oraz ustawienie tytułu karty;
- nagłówek, pola puste, okładka 3:4, kolor tylko na obrazie, limity linii,
  fallback obrazu i tekst alternatywny;
- breakpoint `600px`, kolejność okładka-nad-tekstem na wąskim ekranie oraz
  kolumna treści na szerokim;
- filtr kart po stronie API, pusta lista, zachowanie kolejności, dwie
  wersje jednej potrawy, dopisek wariantu i link do konkretnej wersji;
- zdjęcie, nazwa, kategoria, ikony sprzętu, serce, „Mój przepis”,
  „W moich kolekcjach”, brak oznaczeń u gościa oraz brak menu administracyjnego;
- niezależny fallback obrazu pojedynczej karty i brak drugiego sortowania,
  filtrowania lub paginacji w widoku.

Nie dodawać testów E2E/Playwright. Po implementacji uruchomić testy Vitest,
`ng lint` i `ng build`.

## Założenia i rekomendacje

1. Najmniejszy bezpieczny zakres routingu to dwa wpisy wskazujące ten sam
   komponent; dzięki temu istniejące layouty zachowują własne nagłówki,
   sidebar i zachowanie gościa.
2. Istniejąca karta przepisu jest źródłem wyglądu i oznaczeń, więc nie należy
   tworzyć drugiej karty tylko dla książki. Ewentualne rozszerzenie karty
   ograniczyć do danych już używanych przez publiczne listy.
3. Stan `404` jest osobny od błędu sieci/API; retry dotyczy tylko błędu,
   natomiast brak książki nie wykonuje automatycznych ponowień.
4. Widok ufa filtrowi i kolejności API; nie powtarza reguł promocji,
   okładki, publiczności wersji ani sortowania.
5. Okładka jest wizualnie powtórzona z homepage, ale dane tekstowe po prawej
   są niezależne i pełne, aby czytnik nie odczytywał napisu na obrazie.
6. Szerokość około 240 px jest limitem, nie wymuszoną wysokością; opis nie
   może rozciągać ani przycinać okładki.

## Czynności ręczne

Po implementacji uruchomić aplikację i sprawdzić jako gość oraz konto Free,
Premium i administrator: wejście z homepage, bezpośredni adres książki spoza
ósemki, kwalifikującą się książkę, szkic, książkę niepromowaną, brak okładki,
nieistniejący numer, pusty spis oraz błąd API z ponowieniem. Potwierdzić
właściwy layout dla `MainLayout` i `PublicLayout`, brak widoczności danych
niepublicznych oraz poprawne oznaczenia konta.

Przejść szerokość tuż poniżej 600 px i co najmniej 600 px: kolejność okładki,
tekstów, brak pustych linii, limit szerokości, fallback uszkodzonej okładki,
karty dwóch wersji i link do właściwego publicznego wariantu. Sprawdzić
klawiaturą linki homepage, kart i przyciski retry. Nie uruchamiać Playwright
ani testów E2E.
