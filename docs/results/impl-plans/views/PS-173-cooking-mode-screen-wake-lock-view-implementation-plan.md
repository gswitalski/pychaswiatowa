# PS-173 — plan implementacji widoków

## Zakres

Rozszerzyć istniejący `CookingModePageComponent` z PS-171/PS-172. Nie tworzyć
nowego ekranu, routingu ani serwisu API. Wake Lock działa wyłącznie podczas
prezentowania kroków trybu „Gotuj” na obu istniejących trasach.

## Pliki

Modyfikowane:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts` —
  obsługa `WakeLockSentinel`, widoczności dokumentu i stan komunikatu.
- `cooking-mode-page.component.html` — nieblokująca, dostępna informacja
  o możliwym zgaśnięciu ekranu.
- `cooking-mode-page.component.scss` — styl komunikatu zgodny z pełnym ekranem.
- `cooking-mode-page.component.spec.ts` — testy Vitest.

Nie modyfikować routingu, serwisów API, kontraktów, layoutów ani szczegółów
przepisu.

## Stan i cykl życia

Dodać bezpieczną warstwę capability:

- `wakeLockSentinel: WakeLockSentinel | null` — prywatny uchwyt bieżącej
  instancji, bez współdzielenia między kartami.
- `wakeLockUnavailable` — sygnał sterujący komunikatem, początkowo `false`.
- `wakeLockRequestInFlight` — prywatna blokada równoległych żądań.

Po udanym odczycie przepisu, ustawieniu `isLoading(false)` i potwierdzeniu
`hasItems()` wywołać próbę `navigator.wakeLock.request('screen')`. Nie
wywoływać jej dla ładowania, błędu ani pustych kroków; przekierowanie gościa
nie może jej uruchomić. W razie braku `navigator.wakeLock`, odrzucenia,
wyjątku albo niedostępnego/zwolnionego sentinela ustawić komunikat i nie
blokować nawigacji. Po sukcesie wyzerować komunikat.

Zarejestrować `document.visibilitychange`. Po powrocie `document.visibilityState`
do `visible`, gdy ekran nadal pokazuje kroki, ponowić próbę. Nasłuch sprzątnąć
przy zniszczeniu komponentu. Podpiąć `sentinel.release`/obsługę `released`,
aby utrata blokady ustawiła komunikat i pozwoliła na retry. Kliknięcie w trybie
(`Wstecz`, `Dalej`, wyjście lub inny bezpieczny element interaktywny) może
ponowić próbę po wcześniejszej odmowie, bez opóźniania istniejącej akcji.

Przed `router.navigateByUrl` w `exit()`, przy braku kroków oraz w `DestroyRef`
zwolnić sentinel. Zwolnienie ma być idempotentne i obsługiwać błąd bez
zakłócenia wyjścia. Systemowy/przeglądarkowy Wstecz między krokami nie zwalnia
blokady; wyjście z trybu i zniszczenie widoku zwalniają ją.

## Komunikat, dostępność i responsywność

W stanie `wakeLockUnavailable` pokazać krótki tekst, np. „Ekran może zgasnąć
podczas gotowania.”, w obrębie widoku kroków, z `role="status"` i
`aria-live="polite"`. Nie pokazywać komunikatu przy aktywnym utrzymaniu.
Komunikat nie może zasłaniać kroków ani przejmować fokusu; pozostawić istniejące
przyciski i układ 375/1280 px bez zmiany kolejności.

## Routing i API

Zachować istniejące routy `/recipes/:id-:slug/cooking` i
`/explore/recipes/:id-:slug/cooking`, ich guardy i dostęp gościa. Użyć
istniejących wywołań `RecipesService`/`ExploreRecipesService` z
`record_visit=false`; szczegóły w planie API PS-173. Nie dodawać endpointu,
DTO ani zapisu lokalnego.

## Pokrycie testami Vitest

Rozszerzyć `cooking-mode-page.component.spec.ts` o:

- udaną próbę po pokazaniu kroków i brak komunikatu;
- brak próby podczas ładowania, po błędzie i przy pustych krokach;
- brak API, odrzucenie żądania i utratę sentinela — komunikat oraz działająca
  nawigacja;
- zwolnienie przy `exit()`, wyjściu po systemowym Wstecz z pierwszego kroku
  i zniszczeniu komponentu;
- zachowanie blokady przy zmianie kroków ekranowymi i historycznymi
  przyciskami;
- retry po `visibilitychange` na `visible`, z ukryciem komunikatu po sukcesie;
- oba konteksty routingu i brak dodatkowych wywołań API.

Mockować `navigator.wakeLock`, sentinel, `document.visibilityState`,
`visibilitychange` i `release`; testy nie mogą zależeć od realnego sprzętu.
Uruchomić specyfikację, `npm run lint` i `npm run build`. Nie pisać testów
Playwright w ramach tego planu.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1 | user | `@smoke` | istniejący przepis z co najmniej jednym krokiem | — |
| 2 | user | — | istniejący przepis, wyjście przy pierwszym kroku | — |
| 3 | gość | `@smoke` | publiczny przepis na trasie explore | — |
| 4 | user | — | szczegóły i inna strona poza trybem | — |
| 5 | user | `@mobile` | kilka kroków i dostępna historia przeglądarki | — |
| 6 | user | `@mobile` | odświeżenie lub bezpośredni adres trybu | — |
| 7 | user | `@mobile` | utrata widoczności karty i powrót | — |
| 8 | user | `@mobile` | przeglądarka bez Wake Lock albo odrzucone żądanie | sprawdzenie iPhone Safari/PWA; automatyzacja nie potwierdza faktycznego zgaśnięcia ekranu |

Testy Playwright są osobnym artefaktem `/ps-e2e`; wpisy nie są implementowane
w ramach planu widoków.

## Czynności ręczne

Po implementacji przejść oba adresy trybu przy szerokości 1280 px i 375 px:
wejście po załadowaniu kroków, Wstecz/Dalej, systemowy Wstecz z pierwszego
kroku, wyjście, odświeżenie, bezpośredni adres, powrót karty z tła i brak
utrzymania poza trybem. Sprawdzić gościa oraz zalogowanego użytkownika;
premium/admin są regresją dostępu. Sprawdzić brak API/odmowę i znikanie
komunikatu po udanym retry. Przed implementacją lub po niej sprawdzić iPhone
Safari oraz PWA; bez urządzenia zapisać `NIE_WYKONANO` z powodem.

## Założenia i rekomendacje

- Komunikat rekomendowany: „Ekran może zgasnąć podczas gotowania.”; umieścić
  go nad sekcją kroku jako status, bez snackbara i bez zgody użytkownika.
- `navigator.wakeLock` oraz `WakeLockSentinel` typować przez standardowe API;
  dostęp sprawdzać przez guard, aby SSR/testy bez API nie rzucały wyjątku.
- Retry po `visibilitychange` wykonywać tylko dla `visible`; kliknięcia mogą
  ponowić próbę, ale nie zatrzymują akcji użytkownika.
- Nie używać timerów, `localStorage`, Fullscreen API, osobnego komponentu,
  analityki ani nowych zdarzeń GA.
- Fizyczne zachowanie iPhone Safari/PWA jest weryfikacją ręczną; wynik może
  zmienić wyłącznie treść komunikatu, nie zakres historyjki.

## Historia zmian wymagań

Brak zmian historyjki PS-173.
