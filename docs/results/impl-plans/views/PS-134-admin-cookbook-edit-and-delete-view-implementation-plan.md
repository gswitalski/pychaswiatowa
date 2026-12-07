# PS-134 — plan implementacji widoku

## Założenia

- Rozszerzyć `AdminCookbooksPageComponent` i istniejący `AdminCookbookDialogComponent`; tryb tworzenia pozostaje bez zmiany, a ten sam formularz otrzyma tryb edycji przez `MAT_DIALOG_DATA`.
- Dodać osobny mały dialog potwierdzenia usunięcia, bez usuwania przez stronę szczegółów i bez zmian routingu/guardów.
- Lista zachowuje sygnały, `OnPush`, kolejność od najnowszej i tabelę poniżej 960 px. Wszystkie operacje przechodzą przez `AdminApiService` i funkcję Edge `admin`.
- Odpowiedź edycji podmienia istniejący wiersz w jego miejscu. Odpowiedź delete usuwa go z listy. Żadne żądanie nie może dopisać wiersza po spóźnionej odpowiedzi.

## Pliki

### Modyfikowane

- `src/app/core/services/admin-api.service.ts` — `updateCookbook(id, command)` i `deleteCookbook(id)`.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.ts` — kolumny akcji, dialogi, blokady, focus, aktualizacja/usuwanie wiersza i błędy.
- `admin-cookbooks-page.component.html` — ikony, etykiety, kolumny oraz zachowanie pustego/ładującego/błędnego stanu.
- `admin-cookbooks-page.component.scss` — dwie kolumny akcji i cel kliknięcia bez zmiany responsywnej tabeli.
- `admin-cookbooks/admin-cookbook-dialog.component.ts/html` — dane wejściowe, tryb edycji i wywołanie PATCH.
- Nowy komponent dialogu potwierdzenia oraz testy Vitest komponentów.
- `shared/contracts/types.ts` — wspólny command/response DTO.

### Bez zmian

- `admin.routes.ts`, guard administratora, strona szczegółów i dialog dodawania przepisów. Checkboxy PS-132 nadal zapisują pojedynczą flagę również przy otwartym dialogu edycji.

## Serwis i model stanu

- `AdminApiService.updateCookbook(id, command)` wywołuje `PATCH admin/cookbooks/{id}` i wymaga `data`; `deleteCookbook(id)` wywołuje `DELETE` bez wymagania body. Mapowanie statusów pozostaje wspólne z `invokeAdmin`.
- Na stronie dodać `editingIds`/`deletingIds` lub pojedyncze blokady sesji UI: drugi ołówek przy otwartym dialogu i drugi kosz przy otwartym potwierdzeniu są ignorowane. Podczas żądania blokować odpowiednie akcje.
- `openEditDialog(row, trigger)` otwiera formularz z kopią DTO, nie referencją do sygnału. Po anulowaniu, Escape lub kliknięciu poza dialogiem nie wywołuje API i zwraca focus na ołówek.
- Po sukcesie edycji podmienić wyłącznie wiersz o tym samym ID, zamknąć dialog i zachować focus zgodnie z interakcją. Nie zmieniać kolejności ani komunikatu błędu usunięcia.
- Konflikt (`409`) pokazuje w dialogu „Książka o tym tytule już istnieje.”; błąd zapisu (`500`) „Nie udało się zapisać książki.”. Dialog zostaje otwarty i odblokowany. `404` najpierw zamyka dialog, pokazuje „Nie znaleziono książki.” i odświeża listę.
- `openDeleteDialog(row, trigger)` pokazuje dokładne pytanie z tytułem. Anuluj/Escape/klik poza dialogiem nie wysyła żądania i zwraca focus na kosz.
- Po udanym delete natychmiast usunąć wiersz, zamknąć potwierdzenie i zwrócić focus do listy/bezpiecznego elementu. Nie pokazywać komunikatu sukcesu. Przy `404` odświeżyć listę i pokazać „Nie znaleziono książki.”; przy innym błędzie zostawić wiersz i pokazać „Nie udało się usunąć książki.”.
- Dla `401` nawigować do `/login` z `returnUrl: '/admin/cookbooks'`, dla `403` do `/forbidden`. Jeden komunikat listy ma być `role="alert"`/`aria-live="assertive"` i nowy błąd zastępuje poprzedni.
- Odpowiedzi flagi, edycji i usunięcia mogą przyjść w innej kolejności. Stosować wersję/ID operacji oraz sprawdzenie, że wiersz nadal istnieje; spóźniona odpowiedź nie przywraca usuniętego wiersza ani nie nadpisuje drugiej flagi.

## Szablon, dostępność i responsywność

- Po Tytule, Opisie, Opublikowanej i Promowanej dodać nagłówki „Edytuj” i „Usuń”. Komórki zawierają wyłącznie `mat-icon-button` z ikoną ołówka/kosza.
- Ustawić `aria-label="Edytuj, {tytuł}"` i `aria-label="Usuń, {tytuł}"`, `matTooltip` opcjonalnie, `aria-hidden="true"` na ikonach. Tytuł pozostaje linkiem, checkboxy i ich nazwy PS-132 pozostają.
- Akcje renderować tylko dla listy z wierszami: nie renderować ich w stanie ładowania, błędu ani pustym. Przycisk „Dodaj książkę” zostaje.
- Dialog edycji ma tytuł „Edytuj książkę”, te same pola/komunikaty/walidację co tworzenie, wartości bieżącego wiersza i przyciski „Zapisz”/„Anuluj”. Na żądanie pokazywać „Zapisywanie...” i blokować oba przyciski.
- Dialog usunięcia ma tytuł „Usuń książkę”, pytanie: „Czy na pewno chcesz usunąć książkę „{tytuł}”? Zniknie ona i jej spis. Przepisy zostaną w aplikacji i w innych książkach.” oraz przyciski „Anuluj” i „Usuń”.
- Poniżej 960 px zachować tę samą tabelę, overflow-x i wszystkie kolumny; nie wprowadzać kart ani osobnego układu mobilnego. Zapewnić widoczny focus i ogłaszanie komunikatów.

## Testy Vitest

- Scenariusz 1: kolumny/ikony, etykiety ARIA, brak akcji w pustym, ładującym i błędnym stanie, zachowanie linku, checkboxów, kolejności i przycisku dodawania.
- Scenariusze 2–4: otwarcie z czterema wartościami, wspólny formularz, zapis w miejscu, trim, własny tytuł, brak zmiany kolejności/audytu oraz blokada drugiego zapisu.
- Scenariusz 3: Anuluj, Escape i klik poza dialogiem nie wysyłają żądania; focus wraca na ołówek.
- Scenariusze 5–7: walidacja, konflikt, błąd zapisu, `404`, odblokowanie oraz właściwe komunikaty.
- Scenariusze 8–10: potwierdzenie delete, anulowanie, brak drugiego żądania, usunięcie tylko właściwego wiersza, błąd, `404` i odświeżenie.
- Scenariusz 11: `401`, `403`, nieadmin, równoległa flaga, spóźnione odpowiedzi i brak przywrócenia usuniętego wiersza.
- Scenariusz 12: strona szczegółów bez nowych akcji, checkbox flagi nadal działa, nazwy czytnika, fokus i tabela poniżej 960 px.
- Nie dodawać E2E; testy kontraktu, kaskady i RLS są w planie API.

## Weryfikacja

```powershell
npx vitest run src/app/pages/admin/admin-cookbooks/
ng lint
ng build
```

Nie używać `supabase.from`, `supabase.rpc` ani bezpośredniego dostępu do tabeli w komponencie lub serwisie frontendowym.
