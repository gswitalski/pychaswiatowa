# PS-174 — plan implementacji widoków

## Zakres i pliki

Rozszerzyć istniejący `CookingModePageComponent` z PS-171–PS-173 na obu
istniejących trasach trybu „Gotuj”. Nie tworzyć routingu, endpointu ani
osobnego ekranu.

Modyfikować:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts` —
  model timerów, zegar, sygnały, obsługa widoczności, wyjścia i sygnałów;
- `cooking-mode-page.component.html` i `.scss` — formularz, lista, stany,
  dialog potwierdzenia i responsywność;
- `cooking-mode-page.component.spec.ts` — testy Vitest.

Nie modyfikować kontraktów, serwisów API, routingu ani layoutów. Istniejące
wywołania szczegółów z `record_visit=false` pozostają bez zmian.

## Model stanu i czas

Dodać lokalny model `CookingTimer` z: stabilnym `id`, `name`,
`remainingMs`, `status` (`running`/`paused`/`finished`), `startedAt`,
`finishedSignalPlayed` oraz informacją, czy dźwięk lub wibracja zadziałały.
Przechowywać listę w sygnale i formularz dodawania w sygnałach lub kontrolkach
formularza.

- Limit 5 obejmuje wszystkie wpisy, także `finished`.
- Pusta lub biała nazwa otrzymuje `Krok {currentNumber()}` w chwili dodania.
- Czas musi być liczbowy i większy od zera; pusty, zero, ujemny lub
  niepoprawny zapis blokuje dodanie i pokazuje błąd inline.
- Dodanie atomowo tworzy timer i uruchamia go od razu.
- Działający timer wylicza pozostały czas jako
  `remainingMs - (Date.now() - startedAt)`; po dojściu do zera przechodzi
  dokładnie raz do `finished`.
- Pauza zapisuje wyliczony pozostały czas i zatrzymuje odliczanie. Wznowienie
  ustawia nowe `startedAt`; timer zakończony nie może być wznowiony.
- Interwał odświeża widok z krótkim krokiem, ale nie jest źródłem czasu.
  Zatrzymać go przy braku działających timerów oraz w `DestroyRef`.
- Przy `visibilitychange` na `visible` przeliczyć wszystkie działające timery
  według zegara. Przy powrocie z tła nie odtwarzać spóźnionego sygnału.
  Zgaszony ekran ma to samo zachowanie co karta w tle.

## Dźwięk, wibracja i lista

Po zakończeniu na widocznej karcie spróbować raz odtworzyć krótki dźwięk przez
bezpieczny mechanizm przeglądarkowy oraz raz `navigator.vibrate`. Każdą
operację wykonać niezależnie i przechwycić brak API, odmowę i wyjątek. Na
liście pokazać stan „Zakończony” oraz oznaczyć, gdy nie zadziałał dźwięk lub
wibracja; brak obu nie blokuje timera. Dla karty niewidocznej nie próbować
sygnału, także po powrocie.

Lista timerów ma nazwę, czytelny format pozostałego czasu, stan i akcje:
Pauza/Wznów oraz Zatrzymaj/Zamknij. Zatrzymanie lub zamknięcie usuwa wpis bez
potwierdzenia. Po usunięciu można natychmiast wykorzystać miejsce w limicie.
Kolejność listy pozostawić deterministyczną — rekomendowane dodawanie na
końcu.

## Wyjście i routing

Gdy lista nie jest pusta, kliknięcie „Wyjdź do przepisu” oraz systemowy
`popstate` z pierwszego kroku otwierają potwierdzenie. Anulowanie nie zmienia
indeksu kroku ani timerów; podczas dialogu timery nadal działają i mogą
zakończyć się na wierzchu. Potwierdzenie usuwa timery sesji i korzysta z
istniejącego `exit()` do szczegółów wariantu. Przy pustej liście zachować
natychmiastowe wyjście. Przycisk ekranowy „Wstecz” na pierwszym kroku nadal
nic nie robi i nie otwiera dialogu.

Nie ingerować w historię kroków między ekranowym/przeglądarkowym Wstecz i
Dalej. Timer pozostaje widoczny przy każdym kroku, wskazówkach, składnikach i
na ostatnim kroku. Ponowne utworzenie komponentu po wyjściu lub odświeżeniu
zaczyna z pustą listą i pierwszym krokiem.

## Widok, dostępność i responsywność

Umieścić panel dodawania i listę w istniejącym pełnoekranowym układzie:

- pola Material dla nazwy i czasu, etykiety, `aria-describedby` dla błędów;
- komunikat limitu i błędów walidacji inline, bez blokowania istniejącego
  ekranu kroków;
- lista z `role="list"`/semantycznymi elementami, statusy `aria-live="polite"`
  i przyciskami z pełnymi etykietami;
- dialog Material z jasnymi przyciskami „Anuluj” i potwierdzenia;
- na 1280 px panel nie zasłania tekstu kroku, a na 375 px pola i akcje
  układają się pionowo lub w bezpieczne dwie kolumny z
  `env(safe-area-inset-*)`;
- zachować istniejące `OnPush`, sygnały, brak chrome aplikacji, składniki,
  wskazówki i komunikat Wake Lock.

## Pokrycie testami Vitest

Rozszerzyć `cooking-mode-page.component.spec.ts`, mockując `Date.now`,
interwał, `document.visibilityState`, `Audio`/mechanizm dźwięku i
`navigator.vibrate`. Pokryć:

- 1: dodanie poprawnego timera, natychmiastowy start i format pozostałego
  czasu;
- 2: widoczność oraz dalsze odliczanie przy wszystkich sposobach zmiany kroku;
- 3: pauzę i wznowienie od zapisanego czasu;
- 4: zatrzymanie/znak zamknięcia dla każdego stanu;
- 5: limit 5, w tym zakończone, oraz zwolnienie miejsca;
- 6–8: przejście do końca, jednorazowe sygnały na wierzchu, brak sygnału
  w tle i przeliczenie po powrocie;
- 9–10: potwierdzenie/anulowanie wyjścia, systemowy Wstecz i pustą sesję po
  ponownym wejściu;
- 11: oba konteksty routingu i brak różnic ról;
- 12: nazwa zastępcza i blokady czasu niepoprawnego;
- 13: odświeżenie/reset komponentu bez dialogu i timerów;
- regresję istniejących stanów ładowania, błędu, braku kroków, Wake Lock,
  składników, wskazówek i historii przeglądarki.

Uruchomić zmienioną specyfikację, `npm run lint` i `npm run build`. Nie pisać
testów Playwright w tym planie.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–5 | user | `@smoke`, `@mobile` | przepis z krokami; brak | — |
| 6–8 | user | `@mobile` | przepis z timerem; brak | dźwięk, wibracja i zgaszony ekran mogą wymagać ręcznej weryfikacji |
| 9–10 | user | `@mobile` | przepis z timerem i wieloma krokami; brak | — |
| 11 | gość/user/premium/admin | — | publiczny przepis oraz dostępne konto; brak | — |
| 12–13 | user | `@mobile` | przepis z krokiem; brak | — |

Testy Playwright są osobnym artefaktem `/ps-e2e`; wpisy nie są implementowane
w ramach planu widoków.

## Czynności ręczne

Po implementacji przejść oba adresy trybu przy szerokości 1280 px i 375 px:
dodać pięć timerów, szósty odrzucić, zmienić krok, pauzować/wznawiać,
zatrzymać timer działający/wstrzymany/zakończony, sprawdzić koniec na
wierzchu i w tle, wyjście przyciskiem oraz systemowym Wstecz, anulowanie i
potwierdzenie, odświeżenie oraz ponowne „Gotuj”. Sprawdzić gościa i
zalogowane role; dźwięk, wibrację i zgaszony ekran oznaczyć
`NIE_WYKONANO`, jeśli automatyczna przeglądarka nie udostępnia wiarygodnej
weryfikacji.

## Założenia i rekomendacje

- Jednostką czasu wejściowego są minuty lub sekundy zgodnie z przyjętym
  formatem UI; rekomendowane pole liczbowe w sekundach z czytelnym
  formatowaniem `mm:ss`, bez parsera tekstu.
- Rekomendowany tekst braku miejsca: „Możesz mieć maksymalnie 5 timerów.”
  Dokładne napisy można dopasować do istniejącego słownika bez zmiany logiki.
- Dźwięk powinien korzystać z krótkiego, lokalnego sygnału uruchamianego po
  geście dodania; nie dodawać powiadomień systemowych ani zasobów backendowych.
- Dialog wyjścia używa istniejącego Angular Material i nie blokuje pracy
  timerów.
- Brak zmian historyjki PS-174; szczegóły formatu czasu, kolejności listy i
  komunikatów są rozstrzygnięte rekomendacją tego planu.

## Historia zmian wymagań

Brak zmian historyjki PS-174.
