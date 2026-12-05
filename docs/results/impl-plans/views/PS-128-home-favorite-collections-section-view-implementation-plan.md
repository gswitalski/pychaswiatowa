# PS-128 — plan implementacji widoku

## Zakres

Implementacja dotyczy strony domowej `/` i tylko zalogowanych użytkowników.
Sekcja „Moje ulubione kolekcje” zostanie wstawiona w istniejącym kontenerze
przepisów bezpośrednio przed „Najnowsze przepisy”. Gość nie uruchamia
`getCollections()`, a dashboard i pozostałe sekcje pozostają bez zmian.

## Pliki do zmiany lub dodania

- `src/app/pages/landing/landing-page.component.ts/html/scss` — stan,
  warunkowe pobranie danych i miejsce sekcji.
- `src/app/pages/landing/components/favorite-collections-section/` —
  standalone komponent sekcji (`.ts`, `.html`, `.scss`, `.spec.ts`).
- `src/app/shared/components/collection-cover/` — wspólny prezentacyjny
  komponent okładki (`.ts`, `.html`, `.scss`, `.spec.ts`), wyodrębniony z
  istniejącego renderowania listy, aby zdjęcie, płótno i obsługa błędu były
  identyczne na liście oraz stronie domowej.
- `src/app/pages/collections/collections-list/components/collection-list/`
  — podłączenie wspólnego komponentu bez zmiany akcji serca, edycji i usuwania
  ani publicznego zachowania listy.

Nie zmieniać `CollectionsApiService`, kontraktów, routingu, guardów, sidebara,
szczegółów kolekcji ani komponentu najnowszych przepisów.

## Stan i przepływ danych

`LandingPageComponent` używa `AuthService.isAuthenticated()` i po
zainicjalizowaniu auth wywołuje `CollectionsApiService.getCollections()` tylko
dla sesji. Odczyt jest niezależny od sidebara i wykonywany przy każdym
utworzeniu strony. Stan sekcji powinien rozróżniać `not-started/loading`,
`ready`, `error`; podczas loadingu i błędu komponent nie renderuje niczego i
nie zajmuje miejsca. Po sukcesie filtruje wyłącznie `is_favorite`, zachowując
kolejność odpowiedzi. Pusta lista oznacza brak sekcji, bez pustego stanu.

Błąd kolekcji nie zmienia stanu „Najnowszych przepisów”, nie pokazuje
powiadomienia i nie dodaje retry. Błąd przepisów nie wpływa na sekcję kolekcji.

## Komponent sekcji i responsywność

Sekcja przyjmuje przefiltrowane `CollectionListItemDto[]` albo filtruje je w
komponencie nadrzędnym; preferowane jest filtrowanie w stanie strony, aby
warunek widoczności był jednoznaczny. Każda pozycja jest linkiem
`RouterLink` do `/collections/:id` z etykietą `Otwórz kolekcję {nazwa}`.
Nie renderować serca, edycji, usuwania ani innych akcji.

Od `600px` renderować jeden poziomy rząd kart z tą samą okładką co lista:
zdjęcie lub płótno, nazwa i opcjonalny opis. CSS ma zapewnić 2 pełne karty od
600px, 3 od 900px i 4 od 1200px. Przy nadmiarze kart rząd przewija się
poziomo, pasek pozostaje widoczny, a kolejna karta wystaje o około 25%;
strzałek nie ma. Gdy wszystkie karty się mieszczą, ukryć overflow i nie
pokazywać wystającej karty.

Poniżej `600px` użyć pionowej listy skrótów: wiersz około 72px, miniatura
48×64px, nazwa maksymalnie dwie linie i opis maksymalnie jedną linię.
Pusty opis nie tworzy pustej linii. Nie ograniczać listy wysokością.
Wspólny komponent okładki obsługuje brak ścieżki i błąd obrazu jako
deterministyczne kolorowe płótno, bez modyfikowania DTO.

## Testy Vitest

W `favorite-collections-section.component.spec.ts` oraz
`landing-page.component.spec.ts` pokryć scenariusze GWT 1–11:

- sekcja jest nad „Najnowszymi przepisami”, a hero, wyszukiwarka, Premium i
  dashboard nie dostają zmian;
- gość nie wywołuje API; Free, Premium i admin widzą tę samą sekcję;
- filtr obejmuje tylko własne ulubione i zachowuje sortowanie `name ASC`;
- brak ulubionych, loading przed odpowiedzią i błąd ukrywają całość bez
  komunikatu, retry i pustego stanu;
- odczyt wykonywany jest przy wejściu niezależnie od sidebara;
- progi 600/900/1200, liczba pełnych kart, overflow, widoczny pasek i brak
  wystającej karty przy pełnym dopasowaniu;
- poniżej 600px jest lista wszystkich pozycji z właściwą miniaturą i
  obcięciem tekstu;
- zdjęcie, płótno, uszkodzone zdjęcie oraz pusty opis zachowują się poprawnie;
- kliknięcie okładki/wiersza nawiguję do właściwego szczegółu i ma pełną
  etykietę dostępności, bez kontrolek serca;
- niezależność błędu kolekcji od błędu przepisów.

Wspólny komponent okładki powinien mieć osobne testy deterministycznego
koloru, fallbacku po `(error)` i budowania URL Storage. Nie dodawać testów
E2E. Weryfikacja końcowa: `npm run test:run`, `npm run lint`, `npm run build`.

## Założenia

1. `APP_INITIALIZER` kończy inicjalizację `AuthService` przed utworzeniem
   landing page, więc sygnał sesji nie powoduje pobrania dla gościa ani
   chwilowego błędnego żądania.
2. Wspólny komponent okładki zachowuje obecne tokeny Material, paletę,
   `object-fit: cover` i lokalny fallback; zmiana jego API nie rozszerza
   kontraktu backendowego.
3. Link korzysta z istniejącej trasy i jej guardów, dlatego brak uzupełnionej
   nazwy profilu nadal prowadzi do dokończenia profilu bez logiki w sekcji.
4. Widok używa CSS media queries, nie nasłuchuje ręcznie `window.resize`;
   szerokość poziomego telefonu od 600px jest układem szerokim.
5. „Pobranie przy wejściu” oznacza utworzenie komponentu strony; powrót na
   stronę tworzy nowy odczyt i nie używa cache listy kolekcji.

## Czynności ręczne

Po implementacji uruchomić aplikację i sprawdzić jako właściciel: zero,
jedną, dokładnie 2/3/4 oraz większą liczbę ulubionych, szerokości tuż poniżej
i od 600/900/1200px, brak okładki i uszkodzony obraz. Sprawdzić również gościa,
role Free/Premium/admin, błąd odczytu, zmianę serca po ponownym wejściu oraz
przekierowanie nieuzupełnionego profilu.
