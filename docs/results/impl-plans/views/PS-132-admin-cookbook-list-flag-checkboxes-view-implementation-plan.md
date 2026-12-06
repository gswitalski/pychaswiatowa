# PS-132 — plan implementacji widoku

## Założenia

- Rozszerzyć istniejącą stronę `AdminCookbooksPageComponent`; nie zmieniać routingu, guardów, strony szczegółów ani dialogu tworzenia.
- Użyć `MatCheckboxModule`, sygnałów i `OnPush`. Lista pozostaje widoczna podczas odświeżenia, a zmiana wiersza nie zmienia jego kolejności.
- Stan zapisu identyfikować kluczem `${cookbookId}:${flag}`. Blokuje on wyłącznie ponowne przełączenie tego samego checkboxa; druga flaga i inne wiersze działają niezależnie.
- Aktualizacja jest optymistyczna. Odpowiedź stosować tylko, gdy wiersz nadal istnieje i nadal dotyczy tej samej flagi oraz najnowszej lokalnej operacji tej komórki; nie dopisywać wiersza i nie nadpisywać drugiej flagi.

## Pliki

### Modyfikowane

- `src/app/core/services/admin-api.service.ts` — `updateCookbookFlag(id, command)` wywołujące `PATCH admin/cookbooks/{id}/flags`.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.ts` — stan zapisu, optymistyczne przełączenie, rollback, statusy i obsługa nawigacji.
- `admin-cookbooks-page.component.html` — checkboxy, etykiety ARIA i komunikat błędu zapisu.
- `admin-cookbooks-page.component.scss` — szerokość/układ checkboxów bez zmiany tabeli poniżej 960 px.
- `admin-cookbooks-page.component.spec.ts` — testy Vitest listy, współbieżności i błędów.
- `shared/contracts/types.ts` — import/współdzielenie kontraktu API, bez lokalnych duplikatów DTO.

## Serwis i model stanu

- Dodać `updateCookbookFlag(id, { flag, value }): Observable<{ data: { id, flag, value } }>` z tym samym mapowaniem statusu błędu co `invokeAdmin`.
- W komponencie trzymać `savingFlags: Set<string>`, `flagRequestVersions: Map<string, number>` oraz jeden `saveErrorMessage` ogłaszany przez `role="alert"`/`aria-live="assertive"`.
- `toggleFlag(row, flag)` ma wcześnie zwrócić, gdy ta komórka jest zapisywana. Zapisać poprzedni stan, lokalnie odwrócić wyłącznie wskazane pole, zwiększyć wersję i wywołać API.
- Po sukcesie zastosować `response.data.value` tylko do wiersza o `response.data.id`, jeśli wersja odpowiedzi nadal jest aktualna. Usunąć klucz z `savingFlags`; nie czyścić wcześniejszego komunikatu sukcesem.
- Po błędzie usunąć klucz, cofnąć tylko wskazaną flagę do wartości sprzed kliknięcia, o ile wiersz i wersja nadal istnieją, oraz ustawić „Nie udało się zmienić flagi.”.
- Dla `401` nawigować do `/login` z `returnUrl: '/admin/cookbooks'`; dla `403` do `/forbidden`. Dla `404` ustawić „Nie znaleziono książki.” i wywołać `loadCookbooks()` bez utraty komunikatu. Pozostałe błędy wykonują rollback i pokazują komunikat.
- `loadCookbooks()` zachować z PS-130: identyfikator żądania chroni przed starszym odświeżeniem, a odpowiedź listy może zmienić tylko listę; nie zerować mapy aktywnych zapisów ani ich wersji.

## Szablon i dostępność

- Zachować nagłówki „Opublikowana” i „Promowana”, tekst „Tak”/„Nie” zastąpić checkboxem związanym z odpowiednią flagą.
- Checkbox ma `aria-label="Opublikowana, {tytuł}"` albo `aria-label="Promowana, {tytuł}"`, stan zaznaczenia wynika wyłącznie z DTO, a `disabled` tylko z aktywnego zapisu tej komórki.
- Obsłużyć `(change)`/interakcję Material bez ręcznego odwracania drugi raz; klawiatura korzysta z tego samego handlera, a focus pozostaje na checkboxie podczas zapisu.
- Komunikat zapisu umieścić przy tabeli, niezależnie od błędu początkowego ładowania. Pusta lista, ładowanie i błąd listy nie renderują checkboxów.
- Tytuł nadal pozostaje linkiem do `/admin/cookbooks/:id`, opis i kolejność bez zmian; strona szczegółów zachowuje readonly flagi.

## Responsywność

- Poniżej 960 px pozostawić tę samą tabelę i te same kolumny/checkboxy; nie wprowadzać kart ani osobnego modelu mobilnego.
- Zachować istniejące `overflow-x: auto`, minimalną szerokość tabeli i widoczny fokus Material. Dodać tylko minimalne style komórek/checkboxów potrzebne do czytelnego celu kliknięcia.

## Testy Vitest

- Scenariusz 1: nagłówki, checkboxy zgodne z flagami, brak „Tak”/„Nie” w komórkach, link tytułu, opis i kolejność.
- Scenariusz 2: optymistyczna zmiana, dokładnie jedno żądanie, brak drugiego żądania przy kliknięciu/klawiaturze w trakcie zapisu, fokus oraz niezależność drugiej flagi i innych wierszy.
- Scenariusz 3: aktualizacja jednej flagi zachowuje drugą lokalnie i w danych odpowiedzi.
- Scenariusz 4: rollback i pojedynczy komunikat błędu; sukces nie czyści wcześniejszego błędu.
- Scenariusz 5: `401` prowadzi do logowania z powrotem na listę, `403` do `/forbidden`.
- Scenariusz 6: `404` pokazuje „Nie znaleziono książki.” i ponownie pobiera listę bez dopisywania usuniętego wiersza.
- Scenariusz 7: odświeżenie po dodaniu książki nie cofa zmiany ani stanu zapisu; spóźniona odpowiedź aktualizuje tylko istniejący wiersz i właściwą flagę.
- Scenariusze 8–10: dostęp bez admina pozostaje zablokowany, checkboxy mają nazwy ARIA, działają z klawiatury, tabela pozostaje poniżej 960 px, szczegóły i dialog tworzenia nie dostają edycji flag.
- Nie dodawać testów E2E; testy kontraktu, autoryzacji i RLS są w planie API.

## Weryfikacja

```powershell
npx vitest run src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.spec.ts
ng lint
ng build
```

Po stronie frontendowej nie używać `supabase.from`, `supabase.rpc` ani bezpośredniego dostępu do tabeli; wszystkie zapisy przechodzą przez `AdminApiService` i Edge Function `admin`.
