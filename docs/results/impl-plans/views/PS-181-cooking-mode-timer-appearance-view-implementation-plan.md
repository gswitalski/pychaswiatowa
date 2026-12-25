# PS-181 — plan implementacji widoków

## Zakres i pliki

Zmiana dotyczy istniejącego trybu „Gotuj” na trasach
`/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`.
Nie tworzyć routingu, serwisu API ani nowego ekranu poza nakładką timera.

Modyfikować:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts|html|scss|spec.ts`
- `src/app/core/services/cooking-progress.service.ts` i `.spec.ts` — zapis
  pozostałego czasu istniejącego timera i ponowny start zakończonego

Dodać standalone `pych-cooking-timer-setup` w
`src/app/pages/recipes/cooking-mode/` (osobne `.ts/.html/.scss/.spec.ts`):
pełne okno ustawiania. `input()` czasu startowego i trybu (nowy / istniejący),
`output()` play i zamknięcia. Stan szkicu w sygnałach, `OnPush`.

Nie zmieniać parsera PS-175, paska PS-177 (tylko odczyt), routingu, GET,
kontraktów, Wake Lock, składników, wskazówek ani klucza
`pycha:cooking-mode:progress:v1`. Plan API: brak zmian.

## Układ pod krokiem

Usunąć formularz „Nazwa timera” / „Czas w sekundach” oraz pola nazwy i sekund
na karcie propozycji. Pod `.cooking-content`, przed propozycjami:

- brak timerów: sam `mat-icon-button` z ikoną `timer`, `aria-label="Dodaj timer"`;
- są timery: lista małych prostokątów w kolejności zapisu, potem ta sama ikona.

Prostokąt: pozostały `MM:SS` (minuty mogą przekroczyć 59), pauza albo
wznowienie, reset. Pauza na działającym staje się wznowieniem. Przy więcej
niż jednym timerze pokazać nazwę. Zakończony zostaje z `00:00`, bez Pauzy
i bez Zamknij; reset go zdejmuje. Klik w czas (także zakończonego) otwiera
pełne okno. Reset = dotychczasowe `removeTimer`. Komunikat limitu bez zmian:
„Możesz mieć maksymalnie 5 timerów.” Ikona przy limicie zostaje widoczna
i nie otwiera okna.

Karta propozycji: fragment i czas, przycisk „Ustaw timer”. Zatwierdzenie
otwiera pełne okno z czasem z kroku (godziny jako minuty, np. `90:00`).
Karta zostaje po starcie. Limit 5 blokuje otwarcie tak jak ikona.

## Pełne okno

Nakładka `position: fixed; inset: 0` na całe `main.cooking-mode`, łącznie
z przyklejonymi Wstecz/Dalej. Tło i tekst z jasnego motywu
(`--mat-sys-background`, `--mat-sys-on-background`, `--mat-sys-primary`);
ciemnego tła ze wzorca nie stosować. Układ jak na wzorcu: duży czas u góry
z podkreśleniem, rząd `+0:30` / `+1:00` / `+5:00`, na dole szeroki play.
Przycisk zamknięcia w rogu, `aria-label="Zamknij okno timera"`. Na 375 px
zachować ten sam pionowy układ i `env(safe-area-inset-*)`.

Nowe okno z ikony: `5:00`. Przyciski dokładają czas, także powyżej godziny;
minusa nie ma. Stuknięcie w duży czas pokazuje dwa pola liczbowe: minuty
i sekundy. Play przy czasie > 0 zamyka okno i startuje albo nadpisuje timer.
Pusty, zerowy, niecałkowity wpis albo sekundy poza `0–59` nie startują;
okno zostaje, błąd inline. Nazwa nowego z ikony: `Krok N` z chwili play.
Z propozycji: fragment albo `Krok N`. Pola nazwy w oknie nie ma.

Jedno okno naraz. Otwarcie nie pauzuje działających timerów. Gdy w trakcie
okna czas dojdzie do zera: zwykły koniec i sygnał na wierzchu (GWT 11).
Okno istniejącego timera wtedy pokazuje `00:00`; play wymaga czasu > 0
i uruchamia ten sam wpis bez nowego miejsca w limicie.

Dla działającego timera duży czas odlicza na żywo, dopóki użytkownik nie
zmieni szkicu przyciskiem albo wpisem. Play zapisuje czas z okna jako
pozostały i uruchamia ten sam timer (także po pauzie). Play bez zmiany
szkicu na działającym zostawia bieżący pozostały i nie cofa odliczania.
Zamknięcie bez play nie startuje nowego i nie zmienia biegu ani pauzy.

## Historia, serwis, pasek

Przy otwarciu okna `history.pushState` z flagą nakładki i tym samym
`cookingIndex`. `onPopState`: gdy okno jest otwarte albo zamykane z UI,
tylko zamknąć okno — bez zmiany kroku i bez wyjścia. Zamknięcie przyciskiem,
Escape albo play woła `history.back()`, żeby zdjąć wpis nakładki. Kolejne
Wstecz działa jak dziś. Wyjście z trybu bez pytania.

`CookingProgressService`: dodać ustawienie pozostałego czasu istniejącego
`id` (running/paused/finished) z `remainingMs > 0`, statusem `running`
i nowym `startedAt`. Zakończony restart czyści flagi sygnału, żeby koniec
mógł zagrać ponownie. `addTimer` zostaje dla nowego wpisu po play.
Walidacja `validTimer` bez zmiany kształtu zapisu.

Pasek na szczegółach nadal tylko pokazuje timery i wejście do Gotuj.
GA: tylko istniejące `recipe_cooking_mode_open`. Uszkodzony zapis: pod
krokiem sama ikona.

## Testy Vitest

Rozszerzyć specyfikację strony, dodać specyfikację okna i serwisu.
Numery GWT:

- 1: sama ikona, brak formularza nazwy i sekund;
- 2: okno z `5:00`, trzema przyrostami i play, timer jeszcze nie liczy;
- 3: dokładanie, wpis minut i sekund, play, prostokąt, ikona zostaje;
- 4: pauza, wznowienie, reset; przy braku innych wraca sama ikona;
- 5: klik w czas, nadpisanie pozostałego, zamknięcie bez play;
- 6: zakończony bez Zamknij, play z czasem > 0, reset;
- 7: karta bez pól i bez auto-startu, okno z czasem kroku, play;
- 8: limit 5 z zakończonymi, komunikat, reset zwalnia miejsce;
- 9: play zablokowany przy pustym, zerze, złym wpisie i sekundach poza `0–59`;
- 10: Wstecz / Escape / zamknięcie zdejmują okno bez startu i bez wyjścia;
- 11: otwarte okno nie pauzuje; dojście do zera kończy timer;
- 12: prostokąty po zmianie kroku, odświeżeniu i ponownym Gotuj; reset wariantu czyści;
- 13: pasek bez sterowania (regresja istniejącej specyfikacji paska);
- 14: obie trasy, bez nowego GET;
- 15: GA bez nowego zdarzenia timerów.

Zachować regresję składników, Wake Lock, wskazówek i historii kroków.
Uruchomić zmienione specyfikacje, `npm run lint` i `npm run build`.
Nie pisać testów Playwright.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–4 | user | `@smoke`, `@mobile` | przepis z krokami; brak usług zewnętrznych | — |
| 5–6, 9–11 | user | `@mobile` | przepis z timerem; brak | — |
| 7–8 | user | `@mobile` | krok z czasem i limit 5; brak | — |
| 12–13 | user | `@mobile` | wielokrokowy przepis z timerem; brak | — |
| 14 | gość / user / premium / admin | `@mobile` | publiczny przepis i dostępny wariant na obu trasach; brak | — |
| 15 | user | — | zgoda na pomiar; brak | — |
| dźwięk / wibracja | user | — | timer dochodzący do zera; brak | ręcznie, gdy przeglądarka nie oddaje sygnału |

Testy Playwright są osobnym artefaktem `/ps-e2e`; nie implementować ich tutaj.

## Czynności ręczne

Po implementacji przejść obie trasy przy 1280 px i 375 px: samą ikonę;
okno `5:00` i play; prostokąt; drugi timer; pauzę, wznowienie i reset;
klik w czas i zmianę; zamknięcie bez play; kartę bez startu przed play;
limit 5; zły czas; Wstecz przy oknie; zakończony bez Zamknij; zmianę kroku,
odświeżenie i ponowne Gotuj; pasek bez sterowania. Gość i zalogowany.
Dźwięk, wibracja i zgaszony ekran: `NIE_WYKONANO`, gdy środowisko ich nie
oddaje. Oznaczyć `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Ikona `timer`, napisy `+0:30` / `+1:00` / `+5:00`, „Pauza”, „Wznów”,
  „Reset”, „Ustaw timer”; play jako ikona na szerokim przycisku jak na wzorcu.
- Wpis czasu: dwa pola minuty i sekundy po stuknięciu w duży czas.
- Zamknięcie: przycisk w rogu, Escape, systemowy Wstecz; klik w tło nakładki
  też zamyka bez play.
- Kolejność prostokątów = kolejność zapisu; nowy timer na końcu.
- Żywe odliczanie w oknie działającego timera do pierwszej edycji szkicu,
  żeby play bez zmiany nie cofał czasu.
- Jedno okno; klik w czas innego timera przy otwartym oknie jest ignorowany.
- Brak dodatkowego limitu długości poza bezpieczną liczbą całkowitą ms.
- Historyjka bez zmian: luki układu rozstrzyga ten plan.

## Historia zmian wymagań

Brak zmian historyjki PS-181.
