# PS-130 — plan implementacji widoków: pusta książka kucharska

## Założenia

- Dodać widok jako lazy standalone page w istniejącym `adminRoutes`; nadrzędna
  trasa już ma `usernameCompleteMatchGuard` i `adminRoleMatchGuard`.
- Użyć istniejącego układu panelu i komponentów Angular Material. Lista bez
  paginacji, filtrów, sortowania interaktywnego i akcji wiersza.
- Kontrakt i kody błędów są zdefiniowane w planie API; frontend nie odwołuje się
  bezpośrednio do tabel Supabase.
- Dialog będzie osobnym standalone komponentem z formularzem reaktywnym;
  komunikaty walidacji będą prezentowane przy polach po próbie zapisu.

## Pliki do zmiany/dodania

- `src/app/pages/admin/admin.routes.ts` — lazy route `cookbooks`.
- `src/app/pages/admin/admin-layout/admin-navigation.config.ts` — ostatnia
  pozycja „Książki kucharskie”, `/admin/cookbooks`, ikona `menu_book`.
- `src/app/core/services/admin-api.service.ts` — `getCookbooks()` i
  `createCookbook(command)` wywołujące funkcję `admin`.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.{ts,html,scss}`.
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-dialog.component.{ts,html,scss}`.
- Opcjonalnie `admin-cookbooks.models.ts` dla stanu tabeli i formularza.
- Testy Vitest komponentów, serwisu API, trasy i konfiguracji nawigacji.

## Routing i nawigacja

- `path: 'cookbooks'` ładuje `AdminCookbooksPageComponent`.
- Nie dodawać lokalnych guardów: dostęp dziedziczy po istniejącej trasie `/admin`.
- Pozycja nawigacji jest na końcu obecnej listy; zachować istniejące zachowanie
  układu: lewa kolumna powyżej 960 px, nawigacja nad treścią poniżej 960 px.
- Nagłówek strony ma po lewej `h1` „Książki kucharskie”, po prawej przycisk
  „Dodaj książkę”; poniżej 960 px nie przenosić przycisku pod tytuł.

## Strona i stan danych

- Komponent `pych-admin-cookbooks-page`, OnPush, sygnały i `inject`.
- Stan: `rows`, `isInitialLoading`, `isRefreshing` (jeśli odświeżanie z istniejącą
  listą), `errorMessage`, `isDialogSaving` pozostawione dialogowi.
- `ngOnInit` wywołuje `getCookbooks`; ładowanie nie renderuje wierszy zastępczych.
- Sukces renderuje pełną listę w kolejności API. Pusta lista pokazuje
  `Nie ma jeszcze książek kucharskich.` i zachowuje przycisk.
- Błąd pokazuje `Nie udało się wczytać książek.` oraz „Ponów”; ponowienie
  resetuje błąd i ponownie pobiera listę. Przy `401` przejść do `/login` z
  `returnUrl=/admin/cookbooks`, przy `403` do `/forbidden`, zgodnie z panelowym
  wzorcem.
- Po sukcesie utworzenia zamknąć dialog i ponownie pobrać listę (a nie dopisywać
  lokalnie), aby zachować sortowanie i obsłużyć przypadek opóźnionego odczytu.
  Jeśli ponowny odczyt się nie uda, dialog pozostaje zamknięty, a strona pokazuje
  błąd i „Ponów” (R10).

## Lista

- Wydzielić `pych-admin-cookbooks-table` lub prostą sekcję tabeli, zależnie od
  rozmiaru implementacji; prefiks selektora zawsze `pych`.
- Kolumny: tytuł, opis, `Opublikowana`, `Promowana`; flagi renderować jako
  `Tak`/`Nie`. Wiersz bez linku, kliknięcia i kontroli zmiany flag.
- Tabela Material z responsywnym wrapperem; nie dodawać kolumn czasu ani autora.
- Opis pusty renderować jako pustą komórkę lub `—`, bez tworzenia fałszywej treści.
- Dodać semantyczne caption/aria-label i komunikat dla czytnika dla stanów
  pustego, błędu i sukcesu zapisu. Nie używać E2E.

## Dialog i formularz

- `MatDialog` otwierany przyciskiem, tytuł „Nowa książka”, `ariaLabelledBy`;
  zwrócić fokus na element „Dodaj książkę” po `afterClosed`.
- Pola: `Tytuł` (required), `Opis (opcjonalny)`, checkboxy `Opublikowana` i
  `Promowana` (domyślnie wyłączone), akcje `Zapisz` i `Anuluj`.
- Walidować przed wywołaniem API: trim tytułu/opisu, długości 1–100/0–500,
  komunikaty dokładnie jak w R6. Wysyłać wartości po trim i zawsze jawne flagi.
- `Anuluj`, Escape i klik poza dialogiem zamykają bez wywołania API. Podczas
  zapisu `Zapisz` jest zablokowane, ma `aria-busy`, a drugie kliknięcie nie
  tworzy drugiego żądania.
- Błąd `409` pokazuje w dialogu `Książka o tym tytule już istnieje.`; pozostały
  błąd zapisu pokazuje `Nie udało się zapisać książki.`. Dialog pozostaje otwarty,
  przycisk wraca do działania, a wiersz nie jest dodawany.
- Użyć Angular Material form-field, input/textarea, checkbox i dialog; zapewnić
  fokus początkowy na tytule, zamknięcie Escape, fokus trap i powrót fokusu.
  Komunikaty walidacji/API przez `aria-live`/`role="alert"`.

## Testy Vitest

- Routing i nawigacja: pozycja na końcu, `/admin/cookbooks`, istniejące guardy
  oraz nagłówek (scen. 1, 10, 12).
- Strona: loading bez wierszy, pusta lista, błąd i „Ponów”, udany reload po
  ponowieniu, kolejność i pełna lista (scen. 2, 5, 9).
- Dialog: pola i domyślne flagi, fokus, zamknięcie Anuluj/Escape/backdrop,
  brak zapisu (scen. 3–4, 12).
- Walidacja i payload: trim, długości, komunikaty, flagi, blokada double submit
  (scen. 5–8).
- Sukces, konflikt, błąd zapisu i błąd odświeżenia po zapisie (scen. 5, 7–8).
- Wiersz tylko do odczytu, brak okładki/przepisów i brak wpływu na kolekcje
  (scen. 9, 11).
- Sprawdzić układ poniżej 960 px oraz ogłaszanie komunikatów w testach
  komponentów/stylów; nie planować E2E.

## Komendy weryfikacyjne

```text
npm run test -- --run
npx ng lint
npx ng build
```
