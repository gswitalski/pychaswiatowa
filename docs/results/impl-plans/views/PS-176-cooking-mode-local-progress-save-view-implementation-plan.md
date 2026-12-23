# PS-176 — plan implementacji widoków

## Zakres i pliki

Rozszerzyć istniejący `CookingModePageComponent` używany na obu trasach trybu
„Gotuj”. Nie tworzyć nowego ekranu ani routingu.

Dodać:

- `src/app/core/services/cooking-progress.service.ts` — wspólny dla aplikacji
  lokalny magazyn postępu, synchronizacja kart, zegar timerów i sygnały końca;
- `src/app/core/services/cooking-progress.service.spec.ts` — testy magazynu,
  zegara, serializacji, resetu i synchronizacji.

Modyfikować:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts` —
  integracja z magazynem po wczytaniu wariantu, delegowanie timerów, reset,
  wyjście bez kasowania i przywracanie kroku;
- `cooking-mode-page.component.html` — przycisk „Zacznij od nowa”, komunikat
  potwierdzenia oraz istniejąca lista timerów;
- `cooking-mode-page.component.scss` — układ akcji resetu i komunikatów;
- `cooking-mode-page.component.spec.ts` — testy GWT PS-176 i regresja PS-171,
  PS-174 oraz PS-178.

Nie modyfikować routingu, serwisów API, kontraktów, layoutów ani flagi
ukrycia składników. Istniejące GET szczegółów pozostają z
`recordVisit: false`.

## Model lokalnego zapisu

Rekomendowany klucz `localStorage`:
`pycha:cooking-mode:progress:v1`.

Wartość jest mapą `recipe.id` wariantu na rekord zawierający:

- `item` — numer kroku na przefiltrowanej liście `steps` typu `item`,
  przechowywany jako indeks lub numer 1-based zgodnie z obecnym modelem, ale
  zawsze interpretowany przez jedną funkcję normalizującą;
- `timers` — stabilne `id`, `name`, `status`, `remainingMs`, `startedAt`,
  `finishedSignalPlayed`, `soundFailed` i `vibrationFailed`;
- opcjonalny `updatedAt` wyłącznie do diagnostyki/rozstrzygania zapisu.

Dla timera `running` `remainingMs` oznacza czas bazowy, a `startedAt` pozwala
wyliczyć aktualny czas z `Date.now()`. Dla `paused` i `finished` `startedAt`
jest `null`; timer wstrzymany nie traci czasu poza trybem. Limit 5 obejmuje
również timery zakończone i wstrzymane.

Serwis:

- bezpiecznie parsuje JSON i odrzuca tylko niepoprawny rekord wariantu;
- waliduje typy, statusy, nieujemny czas, maksymalnie 5 timerów i poprawny
  identyfikator wariantu;
- przy braku, uszkodzeniu lub niedostępności storage działa w pamięci bieżącej
  aplikacji, bez blokowania ekranu;
- zapisuje po każdej zmianie kroku, dodaniu, pauzie, wznowieniu, usunięciu,
  zakończeniu i resecie;
- nie wygasza samoczynnie wpisów i nie usuwa zapisu przy wyjściu, zniszczeniu
  komponentu, logowaniu, wylogowaniu ani zmianie trasy;
- nie przechowuje `ingredientsHidden` ani stanu rozwinięcia składników.

W razie błędu `setItem` aktualny stan pozostaje w pamięci. Nie pokazywać
użytkownikowi technicznego błędu storage; zapis lokalny jest funkcją
best-effort.

## Serwis wspólny dla aplikacji

`CookingProgressService` powinien być singletonem `providedIn: 'root'`, aby
timery działały również po wyjściu z trybu i na innej stronie.

Udostępnić operacje oparte o `recipeId`:

- `load(recipeId, itemCount)` — odczyt i normalizacja stanu, z powrotem do
  kroku 1, gdy zapisany krok nie istnieje; timery pozostają;
- `setItem(recipeId, item)` — zapis zmiany kroku;
- `addTimer`, `pauseTimer`, `resumeTimer`, `removeTimer` — zachowanie obecnego
  modelu PS-174;
- `reset(recipeId)` — krok 1 i pusta lista timerów tylko tego wariantu;
- `state(recipeId)`/sygnał stanu do renderowania;
- bezpieczny format czasu `mm:ss` pozostający po stronie komponentu albo
  wspólnego serwisu;
- `destroy`/automatyczne sprzątanie listenerów przy zamknięciu aplikacji.

Serwis utrzymuje jeden globalny interwał tylko wtedy, gdy istnieje działający
timer w dowolnym wariancie. Przy każdym ticku oraz `visibilitychange`
przelicza czasy z zegara. Po zmianie `visible` nie odtwarza spóźnionego
sygnału dla timerów, które zakończyły się w tle lub przy zamkniętej karcie.

Nasłuch `window.storage` odświeża mapę postępu oraz widok aktywnego wariantu.
Zmiana w tej samej karcie aktualizuje sygnał bez polegania na zdarzeniu
`storage`. Przy równoczesnej zmianie przyjmuje się ostatni odebrany zapis.
Nie próbować synchronizować przez API ani przez `BroadcastChannel`, aby
fallback `localStorage` pozostał prosty i testowalny.

## Przywracanie trybu i nawigacja

Po udanym GET, gdy znane jest finalne `recipe.id` wariantu, komponent pobiera
stan z serwisu i ustawia `currentItemIndex` przed wywołaniem
`initializeHistory()` oraz przed analityką. Jeśli zapisany indeks nie istnieje
po zmianie przepisu, użyć kroku 1; jeśli istnieje, przywrócić go nawet przy
zmienionej treści kroku. Adres nadal nie zawiera numeru kroku.

Zmienić istniejące zachowanie wyjścia:

- `requestExit()` i systemowy Wstecz z pierwszego kroku wychodzą natychmiast,
  niezależnie od liczby timerów;
- `exit()` nie wywołuje `clearTimers()` ani nie resetuje zapisu;
- timer globalny nadal odlicza po wyjściu i na innej stronie;
- systemowy Wstecz z kroku dalszego niż pierwszy nadal cofa o jeden krok;
- podczas zmiany kroku zapisać `item` dla aktualnego `recipe.id`.

Dodać akcję „Zacznij od nowa” dostępną zawsze, gdy istnieją kroki, również na
kroku 1 bez timerów. Akcja otwiera dialog Material:

- „Anuluj” zamyka dialog i nie zmienia stanu;
- potwierdzenie wywołuje `reset(recipeId)`, ustawia krok 1 i czyści timery
  tylko bieżącego wariantu;
- działające timery nadal liczą w czasie dialogu;
- po resecie druga karta otrzymuje wyczyszczony rekord.

Przy zmianie wariantu serwis używa jego `recipe.id`, więc zapis A nie jest
nadpisywany przez B. Trasy prywatna i explore tego samego wariantu korzystają
z jednego rekordu.

## Timery i sygnał końca

Przenieść obliczanie stanu z obecnego komponentu do serwisu bez zmiany
zachowania PS-174:

- dodanie uruchamia timer od razu;
- pauza zapisuje wyliczony czas i zatrzymuje zegar;
- wznowienie ustawia nowe `startedAt`;
- timer zakończony pozostaje na liście do „Zamknij” albo resetu;
- nazwa pusta nadal otrzymuje `Krok {currentNumber()}`;
- limit i walidacja czasu pozostają bez zmian.

Sygnał dźwiękowy/wibracja jest uruchamiany raz przez każdą widoczną kartę,
która sama wykryje przejście działającego timera do zera. Karta w tle nie
odtwarza sygnału po powrocie. Otwarta karta może sygnalizować zakończenie
timera poprzedniego wariantu; widok trybu renderuje tylko aktualny wariant.
Nie dodawać powiadomień systemowych.

## Widok, dostępność i responsywność

Zachować istniejące pełnoekranowe UI, składniki, wskazówki, Wake Lock oraz
przyciski timerów. Dodać:

- widoczny przycisk „Zacznij od nowa” z `aria-label` zgodnym z tekstem;
- dialog z jasnymi przyciskami „Anuluj” i „Zacznij od nowa”, `disableClose`
  lub jednoznacznym zamknięciem;
- komunikat dialogu wyjaśniający, że zostaną wyczyszczone krok i timery
  bieżącego wariantu;
- `aria-live="polite"` dla przywróconego kroku, stanów timerów i komunikatów;
- układ bez zasłaniania kroku na 1280 px i bez poziomego przewijania na
  375 px, z odstępem `env(safe-area-inset-*)`.

Dokładne napisy mogą zostać dopasowane do istniejącego słownika, ale semantyka
resetu i brak pytania przy wyjściu są obowiązkowe.

## Pokrycie testami Vitest

W `cooking-progress.service.spec.ts` pokryć:

- pusty, poprawny, uszkodzony i nieczytelny `localStorage`;
- izolację rekordów dwóch wariantów i wspólny zapis dla dwóch tras;
- walidację limitu 5, statusów oraz czasu;
- działanie `Date.now`, pauzę, wznowienie, zakończenie i brak spóźnionego
  sygnału po powrocie z tła;
- zapis po każdej mutacji, reset jednego wariantu i błędy storage;
- zdarzenie `storage`, ostatni zapis oraz sprzątanie listenera/interwału;
- sygnał dla timera poza aktywnym trybem, gdy dokument jest widoczny.

Rozszerzyć `cooking-mode-page.component.spec.ts` o:

- przywrócenie kroku i timerów po nowej instancji, odświeżeniu i ponownym
  „Gotuj”;
- działający timer liczony po wyjściu, zamknięciu karty i ponownym wejściu;
- wstrzymany timer zachowujący czas;
- natychmiastowe wyjście przyciskiem i systemowym Wstecz bez dialogu;
- krok dalszy niż pierwszy cofany przez systemowy Wstecz;
- zmianę wariantu, osobne rekordy i fallback po usuniętym kroku;
- reset z potwierdzeniem/anulowaniem, także na kroku 1 bez timerów;
- synchronizację dwóch instancji przez `storage`, w tym reset;
- brak wpływu login/logout, roli i flagi ukrycia składników;
- sygnał tylko na wierzchu, brak sygnału po tle oraz regresję ładowania,
  błędów, braku kroków, Wake Lock, sugestii timerów i historii kroków.

Mockować `Date.now`, `setInterval`, `clearInterval`, `localStorage`,
`document.visibilityState`, `storage`, `Audio` i `navigator.vibrate`.
Po interakcjach wywoływać `fixture.detectChanges()`. Uruchomić zmienione
specyfikacje, `npm run lint` i `npm run build`. Nie pisać testów Playwright
w ramach tego planu.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–5, 12 | user | `@smoke`, `@mobile` | przepis z kilkoma krokami i timerami; brak | — |
| 6, 13 | gość / user / premium / admin | `@mobile` | publiczny przepis i dostępne konto; brak | — |
| 7 | user | `@mobile` | dwa warianty tego samego przepisu; brak | — |
| 8 | user | `@mobile` | przepis z timerami; brak | — |
| 9–11 | user | `@mobile` | dwa konteksty/karty i timer; brak | dźwięk, wibracja, tło |
| 14 | user | — | przepis z otwarciem trybu; GA stub | sprawdzenie wpisu GA |

Testy Playwright są osobnym artefaktem `/ps-e2e`; wpisy nie są implementowane
w ramach planu widoków.

## Czynności ręczne

Wykonać czynności z planu API oraz dodatkowo sprawdzić, że po wyjściu do
szczegółów timer nadal odlicza, po otwarciu innego przepisu nie znika, a po
powrocie z tła nie pojawia się spóźniony sygnał. Zweryfikować komunikat i
fokus dialogu resetu, anulowanie, potwierdzenie, zapis osobno dla dwóch
wariantów, drugą kartę, oba prefiksy tras, szerokości 1280/375 oraz zachowanie
po zmianie roli przez login/logout. Statusy oznaczyć `PASS`, `FAIL`,
`NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- `localStorage` jest rekomendowany, bo spełnia trwałość po odświeżeniu,
  zamknięciu karty i wspólny stan kart bez zapisu na koncie.
- Singletonowy serwis jest rekomendowany zamiast trzymania timerów w stronie:
  tylko on może wiarygodnie kontynuować timery poza `/cooking` i obsłużyć
  zakończenie przy innym przepisie.
- Klucz mapy powinien używać `recipe.id` finalnie wczytanego wariantu, co
  zapewnia wspólny zapis dla `/recipes` i `/explore` oraz niezależność
  wariantów.
- Przy konflikcie kart wygrywa ostatni odebrany zapis; bardziej złożone
  blokady lub wersjonowanie nie są potrzebne w zakresie tej historyjki.
- Brak dostępu do storage nie blokuje bieżącej sesji, ale trwałość po
  odświeżeniu jest wtedy niemożliwa i nie wymaga osobnego komunikatu.
- Dokładny tekst dialogu i format wewnętrznego rekordu pozostają decyzją
  implementacyjną, pod warunkiem zachowania opisanych stanów i kompatybilnego
  fallbacku wersji `v1`.
- Brak zmian historyjki PS-176; plan doprecyzowuje technikę lokalnego zapisu
  i przeniesienie zegara do singletonowego serwisu.

## Historia zmian wymagań

Brak zmian historyjki PS-176.
