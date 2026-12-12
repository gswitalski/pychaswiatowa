# PS-143 — plan implementacji widoku

## Cel

Dodać na stronie domowej `/` sekcję „Książki kucharskie” między
„Moje ulubione kolekcje” a „Wypróbuj”. Sekcja korzysta z endpointu
`GET /public/cookbooks/promoted`, jest wspólna dla gościa, Free, Premium i
administratora, a pusty lub błędny odczyt nie blokuje pozostałych sekcji.
Dashboard, panel administratora, hero, wyszukiwarka i istniejące sekcje
przepisów pozostają bez zmian.

## Zakres zmian

### Stan strony i komunikacja

- Dodać `PromotedCookbooksService` albo metodę w istniejącym serwisie
  publicznym, wywołującą wyłącznie Edge Function przez
  `supabase.functions.invoke`, bez `supabase.from`.
- Dodać niezależny stan książek: `not-started/loading`, `ready` z tablicą albo
  `error`. Odczyt uruchomić przy utworzeniu landingu, równolegle z
  pozostałymi odczytami.
- Podczas ładowania nie tworzyć pustego miejsca ani placeholdera; po sukcesie
  z zerem i po błędzie ukryć całą sekcję. Błąd książek nie zmienia stanu
  kolekcji, „Wypróbuj” ani „Najnowszych”.
- Nie filtrować, sortować ani losować danych w przeglądarce. Renderować
  dokładnie listę zwróconą przez API, zachowując jej kolejność.

### Komponenty i karta

- Dodać standalone `PromotedCookbooksSectionComponent` w
  `src/app/pages/landing/components/promoted-cookbooks-section/` oraz test
  komponentu; podłączyć go w `landing-page.component.html` i stanie strony.
- Karta powinna być nieinteraktywnym elementem prezentacyjnym, bez `a`,
  `RouterLink`, `(click)`, kursora wskazującego i akcji. Ma zawierać zdjęcie
  lub fallback z ikoną `restaurant_menu`, tytuł wersalikami, jego kolor oraz
  opcjonalny podtytuł. Opisu i flag nie renderować.
- Dla ścieżki `http(s)` użyć jej bez zmian; dla pozostałej wywołać
  `SupabaseService.storage.from('recipe-images').getPublicUrl(path)`.
  Obciąć białe znaki przed rozpoznaniem ścieżki. Błąd jednego obrazu ustawia
  lokalny fallback tylko tej karty i nie usuwa jej ani sekcji.
- Tekst tytułu i podtytułu pozostawić w DOM dla czytnika ekranu; dekoracyjne
  zdjęcie może mieć pusty alt, a karta powinna mieć jedną sensowną etykietę
  tekstową bez sugerowania działania.

### Układ responsywny

- Poniżej `600px` użyć poziomego scrollera pełnych kart. Karta ma proporcję
  `3:4`, zajmuje pełną szerokość rzędu, pierwsza karta jest jedyną widoczną
  w pierwszym kadrze, a przewijanie zatrzymuje się na kolejnej karcie
  (`scroll-snap-type`/`scroll-snap-align`). Nie renderować strzałek.
- Od `600px` użyć tej samej geometrii co
  `FavoriteCollectionsSectionComponent`: poziomy rząd, przewijanie,
  strzałki `chevron_left`/`chevron_right` ukrywane, gdy nie ma kierunku
  przewijania, oraz fragment następnej karty przy nadmiarze.
- Zachować progi około 2 pełnych kart od 600px, 3 od 900px i 4 od 1200px;
  ponownie użyć wzorca `viewChild`, `canScrollLeft`, `canScrollRight`,
  `scrollBy` i aktualizacji po `scroll`/`resize`, ale nie kopiować wąskiego
  układu kolekcji.
- Jedna karta nie pokazuje strzałek ani fragmentu kolejnej; liczba kart równa
  pojemności kadru nie powoduje aktywnego overflow.

## Pliki do zmiany lub dodania

- `src/app/pages/landing/landing-page.component.ts/html` — odczyt, stan,
  warunek widoczności i miejsce sekcji.
- `src/app/pages/landing/components/promoted-cookbooks-section/` — komponent,
  szablon, Sass i test.
- `src/app/core/services/public-recipes.service.ts` lub nowy serwis
  `promoted-cookbooks.service.ts` oraz odpowiadający test — kontrakt wywołania
  funkcji i mapowanie błędu.
- `shared/contracts/types.ts` — import DTO używany przez widok (kontrakt
  opisany w planie API).
- Ewentualnie `src/app/shared/components/...` tylko jeśli istniejący
  komponent okładki można bezpiecznie uogólnić; preferowany jest lokalny
  fallback karty, aby nie zmienić zachowania kolekcji.

Nie zmieniać routingu, guardów, tabeli, RLS, panelu książek, komponentu
`PublicRecipesSectionComponent` ani istniejących kart przepisów.

## Testy Vitest

W testach landingu i nowego komponentu pokryć scenariusze GWT 1–11 oraz
13:

- miejsce sekcji, dokładny tytuł i widoczność dla gościa oraz wszystkich ról;
  brak sekcji na dashboardzie i panelu;
- wywołanie funkcji publicznej bez bezpośredniego odczytu tabeli, niezależność
  od ulubionych kolekcji i niezależność błędu książek od reszty landingu;
- loading bez pustego miejsca, pusta odpowiedź i błąd bez sekcji;
- renderowanie maksymalnie tego, co zwróci API, bez drugiego losowania i bez
  zmiany kolejności;
- filtr pól prezentacyjnych: tytuł, podtytuł, kolor, brak opisu/flagi oraz
  brak pustej linii dla pustego podtytułu;
- karta nie jest odnośnikiem i nie zmienia trasy;
- budowanie URL dla ścieżki bucketowej i `http(s)`, fallback po błędzie
  obrazu jednej karty z ikoną `restaurant_menu`, tytułem i podtytułem;
- progi `600/900/1200`, szeroki rząd, strzałki i ich ukrywanie, fragment
  następnej karty, przewijanie tylko po kliknięciu strzałki;
- poniżej 600px pełna szerokość karty, brak strzałek i zatrzymanie snap na
  kolejnej okładce;
- zero, jedna, dokładnie osiem i więcej niż osiem kart.

Nie dodawać testów E2E/Playwright. Po implementacji uruchomić testy Vitest,
`ng lint` i `ng build`.

## Założenia i rekomendacje

1. Sekcja ma własny komponent, ponieważ pełne okładki, fallback i brak wejścia
   różnią się semantycznie od linkowanych kart kolekcji i przepisów.
2. Współdzielony zostaje wzorzec szerokiego scrollera, ale nie komponent
   kolekcji; dzięki temu breakpointy i ukrywanie strzałek pozostają spójne bez
   dodawania niepasujących linków.
3. Stan początkowy jest niewidoczny, a nie szkieletem, zgodnie z wymaganiem
   braku pustego miejsca; odczyt może trwać równolegle z innymi sekcjami.
4. Widok ufa filtrowi, limitowi i losowaniu API; nie powtarza reguł puli ani
   nie używa `cover_recipe_id` do pobierania obrazu.
5. Kolor tytułu pochodzi z DTO i jest użyty jako bezpośrednia wartość stylu
   tylko po walidacji formatu HEX w komponencie lub przez bezpieczne
   przypisanie CSS; nie dodawać sanitizacji omijającej Angulara.
6. Obraz z uszkodzoną ścieżką pozostaje kartą, a fallback nie zależy od
   dostępności przepisu źródłowego.
7. Sekcja jest odświeżana przy każdym nowym utworzeniu landingu; plan nie
   dodaje globalnego cache ani mechanizmu ręcznego odświeżania.

## Czynności ręczne

Po implementacji uruchomić aplikację i sprawdzić jako gość oraz konto Free,
Premium i administrator: zero, jedną, dokładnie osiem i więcej niż osiem
kwalifikujących się książek, z zachowaniem miejsca między sekcjami. Sprawdzić
brak sekcji podczas ładowania, przy pustej odpowiedzi i po błędzie API, bez
wpływu na „Wypróbuj” i „Najnowsze”. Przygotować ścieżkę bucketową, adres
`http(s)`, pusty podtytuł oraz uszkodzony obraz i sprawdzić fallback.

Przejść szerokości tuż poniżej 600px oraz 600/900/1200px: snap na telefonie,
około 2/3/4 karty, fragment następnej, aktywne tylko właściwe strzałki i brak
strzałek przy braku overflow. Wskazać kartę klawiaturą/myszą i potwierdzić,
że trasa się nie zmienia i nie ma wskaźnika kliknięcia. Nie uruchamiać
Playwright ani testów E2E.
