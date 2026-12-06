# PS-131 — plan implementacji widoków

## Założenia

- Dodać stronę pod `/admin/cookbooks/:id` jako lazy-loaded standalone component w istniejącej grupie tras z `usernameCompleteMatchGuard` i `adminRoleMatchGuard`; lista `/admin/cookbooks` pozostaje bez zmiany funkcjonalnej poza klikalnym wierszem.
- Użyć istniejącego `AdminApiService`, rozszerzając go o metody odpowiadające planowi API: szczegóły, wyszukiwanie, dodanie, usunięcie i pełne zapisanie kolejności.
- Stan strony trzymać w sygnałach: `cookbook`, `recipes`, `pageState` (`loading | ready | error | not-found`), `isReordering`, `deletingRecipeId`, `addDialogOpen`; zachować poprzednią listę przy ponownym ładowaniu.
- Identyfikator trasy jest poprawny wyłącznie jako dodatnia liczba całkowita. Błąd identyfikacji i `404` pokazują „Nie znaleziono książki.”, powrót i nie pokazują flag, spisu ani przycisku.
- DTO, statusy i reguły konfliktów są wyłącznie referencją do planu API; nie kopiować ich do warstwy widoku.

## Pliki

### Nowe

- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.ts`
- `admin-cookbook-detail-page.component.html`
- `admin-cookbook-detail-page.component.scss`
- `admin-cookbook-recipe-dialog.component.ts`
- `admin-cookbook-recipe-dialog.component.html`
- `admin-cookbook-recipe-dialog.component.scss`
- opcjonalnie `admin-cookbook.models.ts` dla modeli prezentacyjnych i funkcji budowania linków.

### Modyfikowane

- `src/app/pages/admin/admin.routes.ts` — ścieżka `cookbooks/:id` przed/obok `cookbooks`.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.html/.ts` — wiersz listy jako przycisk/link aktywowalny klawiaturą.
- `src/app/core/services/admin-api.service.ts` — metody API z planu endpointów.
- `shared/contracts/types.ts` — import nowych kontraktów, bez duplikowania DTO.
- testy istniejącej listy, tras oraz nowe testy komponentów.

## Routing i nawigacja

- Wiersz książki ma jednoznaczny link/button z `routerLink="/admin/cookbooks/{{ row.id }}"`, `aria-label="Otwórz książkę {title}"`; „Dodaj książkę” nadal otwiera wyłącznie dialog tworzenia.
- Szczegóły mają „Wróć do listy” prowadzące do `/admin/cookbooks`.
- Nadal używany jest ten sam guard grupy admina; komponent nie wykonuje własnego odczytu Supabase ani nie obchodzi guardów.
- Pozycja dostępnego wariantu otwiera `/explore/recipes/{id}-{slug}` w nowej karcie (`target="_blank"`, `rel="noopener"`). Slug budować istniejącym serwisem slugów; wariant przekazać query parametrem, jeśli wymaga tego aktualny publiczny URL.

## Strona szczegółów

Standalone `pych-admin-cookbook-detail-page`, `OnPush`, sygnały, `inject()`, `@if/@for`.

- Nagłówek: tytuł po lewej; po prawej `Dodaj przepisy`; pod nim opis tylko gdy niepusty oraz readonly `Opublikowana: Tak/Nie`, `Promowana: Tak/Nie`.
- Przycisk dodawania jest widoczny dla pustki, ładowania i błędu; aktywny tylko po udanym odczycie książki. Przy `not-found` nie występuje.
- Ładowanie: dokładnie „Ładowanie książki...”, bez wierszy i bez zmyślonych flag.
- Pusto: „Ta książka nie ma jeszcze przepisów.”; przycisk pozostaje aktywny.
- Błąd odczytu: „Nie udało się wczytać książki.” i „Ponów”; przycisk widoczny, nieaktywny.
- Wiersz spisu zawiera tytuł, nazwę wariantu (w tym „Podstawowa”), autora lub „Nieznany autor”, akcje `W górę`, `W dół`, `Usuń`.
- `is_public=false` pokazuje „Przepis nie jest już publiczny” bez linku. `is_deleted=true` pokazuje „Przepis został usunięty” bez linku i ma pierwszeństwo, jeśli oba stany występują. Wiersz pozostaje przesuwalny i usuwalny.
- Akcje i statusy mają `aria-live`/`role="status"` lub `role="alert"` zgodnie z charakterem komunikatu; aktywne żądanie ma `aria-busy`, blokadę przycisków i nie pozwala na drugi zapis.

## Dialog „Dodaj przepisy”

Standalone `pych-admin-cookbook-recipe-dialog`, Angular Material `MatDialog`, `MatFormField`, `MatInput`, `MatCheckbox`, `MatButton`, `ReactiveFormsModule`.

- Po otwarciu pusty input „Tytuł przepisu”, brak wyników i brak zaznaczeń; autofocus na polu, po zamknięciu fokus wraca do `Dodaj przepisy`.
- Trim wartości: poniżej 2 znaków nie wywołuje API i pokazuje „Wpisz co najmniej 2 znaki.”.
- Od 2 znaków wyszukiwanie po opóźnieniu/debounce; każda nowa treść czyści zaznaczenia. Wyniki pokazują tytuł, wariant i autora.
- Maksymalnie 25 wyników; `has_more=true` pokazuje „Doprecyzuj tytuł. Znaleziono więcej przepisów.”. Brak wyników: „Brak przepisów o tym tytule.”.
- `in_cookbook=true` pokazuje „Już w książce” i wyłączone zaznaczenie. Pozostałe wyniki są zaznaczalne. Niepubliczne/usunięte nie są renderowane.
- „Dodaj” jest nieaktywne bez nowych zaznaczeń; podczas żądania blokuje dialog. Sukces zamyka dialog i zgłasza rodzicowi sukces, który dopisuje wynik na końcu lub odświeża szczegóły.
- Konflikt zestawu: dialog pozostaje otwarty i pokazuje dokładnie dłuższy komunikat z R7; inny błąd pokazuje krótszy komunikat. `Anuluj`, Escape i klik poza dialogiem zamykają bez zmian, chyba że zapis trwa.
- Wyniki stale pokazują stan ostatniego zapytania; odpowiedź nieaktualna po zmianie pola jest ignorowana przez licznik żądania.

## Usunięcie i kolejność

- `Usuń` otwiera potwierdzenie Material Dialog, tytuł „Usuń z książki”, treść z tytułem i wariantem; przyciski „Usuń”/„Anuluj”. Escape i klik poza oknem anulują.
- Po potwierdzeniu tylko wskazany wiersz ma stan zajętości. Sukces usuwa go z sygnału i ogłasza „Przepis został usunięty z książki.”; fokus wraca do spisu. Błąd zostawia wiersz i pokazuje „Nie udało się usunąć przepisu z książki.”.
- Przeciąganie przez CDK oraz przyciski `W górę`/`W dół` tworzą kopię poprzedniego układu, aktualizują optymistycznie i wysyłają całą tablicę ID. Upuszczenie w tym samym miejscu nie wysyła żądania.
- Przy błędzie kolejności przywracana jest kopia sprzed gestu i komunikat „Nie udało się zapisać kolejności.”. Pierwszy wiersz ma nieaktywne `W górę`, ostatni `W dół`; przy jednym oba są nieaktywne.

## Responsywność i Material

- Użyć `CdkDropList`/`CdkDrag` z uchwytem i alternatywnymi przyciskami klawiaturowymi; nie opierać dostępności wyłącznie na przeciąganiu.
- Poniżej 960 px nawigacja pozostaje nad treścią, tytuł po lewej, akcje po prawej; lista przechodzi w układ wierszowy/kartowy bez poziomego przewijania. Dialog ma `width: min(720px, calc(100vw - 32px))`.
- Zachować istniejące zmienne Material, widoczny fokus, odpowiednie etykiety ARIA i komunikaty polskie. Linki niepubliczne nie mogą wyglądać jak aktywne.

## Testy Vitest

- routing/lista: scenariusz 1 — aktywacja wiersza, zachowanie „Dodaj książkę”, guard i link do szczegółów;
- szczegóły: 2–3 — metadane readonly, flagi bez zmian, loading/pusto/error/not-found i retry;
- dialog: 4–7 — pusty start, zamknięcie bez zmian, minimum 2 znaki, limit, kolejność, zaznaczenia, sukces i oba typy błędów;
- usunięcie: 8–9 i 11 — potwierdzenie, anulowanie, usunięcie tylko relacji, komunikaty, pozycje niepubliczne/usunięte;
- kolejność: 10 — drag/przyciski, skrajne blokady, brak zapisu przy tym samym miejscu, rollback po błędzie;
- dostęp i układ: 12–13 — brak wejścia/obsługa `401/403`, focus trap i powrót fokusu, `aria-label`, `aria-busy`, breakpoint poniżej 960 px;
- regresja: flagi publikacji/promocji pozostają readonly, inne strony admina i publiczny widok przepisu nie zmieniają zachowania.

Nie planować testów E2E; testy kontraktu endpointów i RLS są w planie API.
