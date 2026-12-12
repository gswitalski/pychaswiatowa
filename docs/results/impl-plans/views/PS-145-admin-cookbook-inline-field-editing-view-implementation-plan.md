# PS-145 — plan implementacji widoków

## Założenia

- Zachować istniejące trasy `/admin/cookbooks` i `/admin/cookbooks/:id`,
  guard administratora, stronę spisu, okładkę, próbnik koloru i akcje
  przepisów.
- Wszystkie operacje przechodzą przez `AdminApiService` i kontrakt z planu
  API; komponenty nie używają `supabase.from` ani `supabase.rpc`.
- Lista i szczegóły pozostają standalone z `OnPush`, sygnałami i prefiksem
  `pych`. Stan lokalny pola jest szkicem jednego pola, a odpowiedź serwera
  aktualizuje tylko zapisany rekord.
- Przy zmianie trasy lub akcji spisu komponent porzuca szkic bez pytania.
  Spóźniona odpowiedź może zakończyć żądanie, ale nie może przywrócić
  porzuconego szkicu ani nadpisać innego pola.

## Pliki

### Modyfikowane

- `src/app/core/services/admin-api.service.ts` — `createCookbook({title})`
  i `updateCookbookField(id, field, value)` według planu API.
- `shared/contracts/types.ts` — użycie uproszczonego commandu tworzenia oraz
  command/response zapisu pola.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.ts`,
  `.html`, `.scss` — małe okno tworzenia, nawigacja ołówkiem/tytułem,
  przełączniki flag i stany błędów.
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-dialog.component.ts`,
  `.html`, `.scss` — tryb tworzenia wyłącznie z tytułem, bez trybu edycji.
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.ts`,
  `.html`, `.scss` — edycja inline tytułu, podtytułu i opisu oraz flag.
- `src/app/pages/admin/admin-cookbooks/*.spec.ts` — aktualizacja i rozszerzenie
  testów Vitest.

### Bez zmian

- `src/app/pages/admin/admin.routes.ts` i guard administratora.
- Dialog dodawania przepisów, akcje spisu, usuwanie książki, okładka i próbnik
  koloru poza porzucaniem aktywnego szkicu.

## Lista i tworzenie

1. `AdminCookbookDialogComponent` ma tylko pole tytułu, przyciski „Anuluj” i
   „Utwórz”, walidację po trimie 1–100 oraz komunikaty z historyjki.
   Escape, anulowanie i klik poza dialogiem zamykają go bez API. W trakcie
   tworzenia blokują oba przyciski; po sukcesie strona listy nawiguje do
   `/admin/cookbooks/:id`, wykorzystując ID z odpowiedzi.
2. Ołówek i tytuł wiersza prowadzą do strony książki, a ołówek ma nazwę
   `Edytuj książkę, {tytuł}`. Nie renderować akcji w pustym, ładującym ani
   błędnym stanie. Kolumna podtytułu nie występuje, opis pozostaje tekstem.
3. Zastąpić checkboxy przełącznikami Angular Material; etykiety pozostają
   `Opublikowana, {tytuł}` i `Promowana, {tytuł}`. Każdy przełącznik wysyła
   tylko własną flagę, blokuje drugie kliknięcie tej samej flagi, optymistycznie
   wraca przy błędzie i zachowuje niezależność innych wierszy.
4. Obsłużyć `401` powrotem do logowania z `returnUrl`, `403` nawigacją do
   `/forbidden`, `404` odświeżeniem listy, a pozostały błąd komunikatem
   `Nie udało się zmienić flagi.`. Jeden alert listy zastępuje poprzedni.

## Strona książki i model stanu

- Dodać sygnały `editingField: 'title' | 'subtitle' | 'description' | null`,
  `draftValue`, `isSavingField` oraz wersję żądania. Używać jednej aktywnej
  edycji; otwarcie drugiego pola zapisuje szkic tylko lokalnie i porzuca
  poprzedni bez żądania.
- Nagłówek w stanie `ready` zawsze pokazuje tytuł, podtytuł i opis. Pusty
  podtytuł ma przycisk „Dodaj podtytuł”, pusty opis „Dodaj opis”. Tytuł ma
  przycisk treści, a pola tekstowe otwierają się po kliknięciu treści lub
  placeholdera. Flagi są przełącznikami, a nie elementami tylko do odczytu.
- W trybie edycji renderować jedno `input` dla tytułu/podtytułu oraz
  `textarea` dla opisu, z wartością ostatniego zapisu, przyciskiem ptaszka i
  krzyżyka. Enter zatwierdza tytuł i podtytuł, natomiast w opisie wstawia
  nową linię. Escape i klik poza aktywnym polem porzucają szkic.
- Ptaszek trimuje wartość i wywołuje `updateCookbookField`; tytuł wymaga
  1–100, podtytuł 0–150, opis 0–500 znaków. Błąd pozostawia pole otwarte,
  odblokowuje kontrolki i pokazuje komunikat; krzyżyk wraca do ostatniego
  zapisu. Na czas zapisu blokować ptaszek i krzyżyk tego pola.
- Po sukcesie podmienić wyłącznie zapisane pole w sygnale książki, zamknąć
  edycję i przywrócić fokus na treść pola. Okładka ma od razu użyć nowego
  tytułu/podtytułu, ale zachować dotychczasowy obraz i wygląd karty.
- Przełącznik flagi i próbnik koloru nie zamykają aktywnego pola ani nie
  czyszczą jego szkicu. Akcje spisu i powrót do listy czyszczą szkic.
  Spóźnione odpowiedzi pola, flagi i koloru rozstrzygać wersją operacji,
  tak aby nie nadpisały nowszej wartości.
- Stany loading/error/not-found nie zawierają pól edycji ani przełączników.
  Dla błędów użyć istniejącego wzorca logowania i `/forbidden`; komunikaty
  walidacji i zapisu mają `role="alert"` oraz `aria-live="assertive"`.

## Szablon, dostępność i responsywność

- Dodać dokładne nazwy czytnika: `Edytuj tytuł`, `Edytuj podtytuł`,
  `Edytuj opis`, `Zatwierdź {pole}`, `Anuluj edycję {pole}`. Dla pustych pól
  nazwa przycisku odpowiada placeholderowi.
- Po zapisie albo anulowaniu fokus wraca na treść tego pola. Przełączniki
  mają nazwy z tytułem książki, a alert nie przenosi fokusu bez potrzeby.
- Poniżej 960 px zachować tabelę listy, overflow-x i te same akcje; nagłówek
  szczegółów ma się układać bez utraty pól. Nie wprowadzać kart ani nowej
  trasy mobilnej.
- Utrzymać `aria-busy` dla zapisującego pola i flagi, widoczny focus oraz
  istniejące komunikaty ładowania, błędu i pustego spisu.

## Testy Vitest

- Scenariusze 1–2: dialog zawiera tylko tytuł, anulowanie/Escape/klik poza
  nie tworzą książki, poprawne utworzenie nawiguje na stronę, walidacja i
  blokada drugiego żądania działają.
- Scenariusz 3: tytuł/ołówek otwiera stronę, brak okna edycji, kolumny listy,
  przełączniki, stany puste/ładujące/błędne i niezależny zapis flag.
- Scenariusz 4: nagłówek bez okładki i bez przepisów pokazuje trzy pola,
  placeholdery, oba przełączniki oraz zapisany tekst na okładce.
- Scenariusze 5–6: każde pole otwiera się osobno, Enter/Escape, trim,
  limity, puste wartości, konflikt, błąd zapisu, krzyżyk, fokus i
  niezmienność pozostałych danych.
- Scenariusz 7: przy otwartym szkicu flaga i kolor zapisują się niezależnie,
  szkic pozostaje widoczny, a błąd flagi przywraca poprzedni stan.
- Scenariusz 8: akcje spisu wykonują dotychczasową operację i porzucają
  szkic; próbnik i dodawanie/usuwanie przepisów nie tracą istniejącego
  zachowania.
- Scenariusz 9: publiczne komponenty nie renderują edytorów, a po ponownym
  wejściu widzą zapisany tekst tylko przy dotychczasowych warunkach widoczności.
- Scenariusz 10: `401`, `403`, `404`, równoległe operacje, spóźnione
  odpowiedzi, nazwy ARIA, fokus i układ poniżej 960 px.
- Nie dodawać testów E2E; testy kontraktu, autoryzacji, unikalności i RLS są
  w planie API.

## Weryfikacja

```powershell
npx vitest run src/app/pages/admin/admin-cookbooks/
ng lint
ng build
```

Weryfikacja ekranu w przeglądarce obejmuje scenariusze 1–10 na szerokim
ekranie oraz poniżej 960 px; nie jest testem E2E.
