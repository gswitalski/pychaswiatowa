# PS-180 — plan implementacji widoków

## Zakres i istniejące elementy

Zmiana dotyczy istniejącego standalone `CookingModePageComponent` używanego na
trasach `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`.

Modyfikować:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.html`
- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.scss`
- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts`
- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.spec.ts`

Nie zmieniać routingu, serwisów API, kontraktów, layoutów, timerów, historii
przeglądarki ani mechanizmu `CookingProgressService` poza koniecznym
przewinięciem po zmianie kroku.

## Układ i przewijanie

W udanym stanie ekranu wydzielić wewnątrz `main.cooking-mode` jeden obszar
treści, obejmujący nagłówek, komunikat Wake Lock, krok, składniki, propozycje
timerów, listę timerów i wskazówki. Nadać mu `min-height: 0`, `overflow: auto`
oraz `flex: 1`; `main` ma nie przewijać się jako całość. `nav.step-actions`
pozostawić poza tym obszarem jako element `flex: 0 0 auto` przy dolnej krawędzi.
Dzięki temu nagłówek i cała treść przewijają się razem, a przyciski pozostają
widoczne niezależnie od długości treści.

Pasek `step-actions` powinien mieć nieprzezroczyste tło zgodne z tłem trybu,
odstęp od treści, zachowany dolny `env(safe-area-inset-bottom)` oraz własną
szerokość wyrównaną do pozostałych sekcji. Przyciski pozostają w dwóch
kolumnach, również na telefonie. Nie stosować półprzezroczystej nakładki ani
przyklejania nagłówka, timerów lub wskazówek. Przy bardzo niskim oknie obszar
treści ma się kurczyć i przewijać, a pasek nadal ma być na dole.

## Powrót treści na górę

Dodać referencję do przewijanego obszaru i pomocniczą metodę przewijającą go
do `scrollTop = 0`. Wywoływać ją po zmianie kroku z bieżącej karty:

- po `Dalej`;
- po `Wstecz`, także po obsłudze `popstate` systemowego Wstecz;
- po przeglądarkowym Dalej odtwarzającym krok;
- po potwierdzonym „Zacznij od nowa”.

Przewinięcie wykonać po aktualizacji widoku, bez zmiany fokusu tekstu kroku.
Rekomendowane jest natychmiastowe `behavior: auto`, aby wymaganie „widać nowy
krok” było spełnione także przy `prefers-reduced-motion`. Nie wywoływać
przewinięcia przy nieaktywnych przyciskach, anulowanym resecie, otwarciu/
odświeżeniu po naturalnym starcie ani przy zmianie kroku otrzymanej przez
`storage` z innej karty. Timery mają pozostać aktywne i na stronie.

## Zachowanie i responsywność

Zachować istniejące warunki renderowania: pasek jest obecny wyłącznie w
udanym stanie z co najmniej jednym krokiem; nie pojawia się podczas ładowania,
błędu ani dla braku elementów `item`. Zachować przyklejenie przycisków przy
obu krańcach, ich disabled state oraz semantykę `aria-label="Nawigacja
kroków"`.

Nie zmieniać:

- przewijania i synchronizacji wskazówek, składników oraz `storage`;
- lokalnych timerów i ich odliczania;
- tras, ról, dostępu gościa, wariantów i obsługi błędów;
- komunikatu Wake Lock, dialogu resetu oraz paska timerów na szczegółach.

## Testy Vitest

Rozszerzyć istniejącą specyfikację komponentu, zachowując mocki serwisów,
`NoopAnimationsModule`, `matchMedia` i `localStorage`. Dodać testowalny
element przewijanego obszaru albo użyć `ElementRef` z aktualnego szablonu.

Pokryć scenariusze:

- `step-actions` jest poza obszarem treści, ma dwa przyciski i występuje przy
  długiej oraz krótkiej treści;
- stany ładowania, błędu i braku kroków nie renderują paska;
- `Dalej`, `Wstecz`, `popstate` między krokami i przeglądarkowy Dalej ustawiają
  przewinięcie obszaru na górę;
- potwierdzony reset ustawia krok pierwszy i przewija, a anulowanie resetu
  nie zmienia kroku, timerów ani `scrollTop`;
- nieaktywne przyciski na krańcach nie przewijają;
- zmiana kroku przez zdarzenie `storage` aktualizuje widok bez przewijania
  drugiej karty;
- timery pozostają w stanie i nie są resetowane po zmianie kroku;
- oba układy (desktop 1280 px i mobile 375 px) zachowują pasek oraz
  `safe-area` w kontrakcie CSS; pomiar pozycji pozostaje weryfikacją
  przeglądarkową.

Uruchomić zmienioną specyfikację, `npm run lint` i `npm run build`. Nie pisać
testów Playwright w ramach tego planu.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–3 | user | `@smoke`, `@mobile` | przepis z długą i krótką treścią, timerami i wskazówkami; brak usług zewnętrznych | — |
| 4–5 | user | `@mobile` | wieloetapowy przepis z aktywnym timerem; brak usług zewnętrznych | — |
| 6 | user | `@mobile` | sesja z historią kroków; brak usług zewnętrznych | — |
| 7–8 | user | `@mobile` | pierwszy i ostatni krok oraz dialog resetu; brak usług zewnętrznych | — |
| 9 | user | `@mobile` | telefon z polem timera i klawiaturą ekranową; brak usług zewnętrznych | sprawdzenie klawiatury, jeśli automatyzacja jej nie udostępnia |
| 10 | user | `@mobile` | dwie karty tego samego wariantu; brak usług zewnętrznych | — |
| 11–12 | gość / user / premium / admin | `@mobile` | publiczny przepis i dostępny wariant na obu trasach; brak usług zewnętrznych | — |

Testy Playwright są osobnym artefaktem `/ps-e2e`; nie implementować ich w tym
planie. Scenariusz 9 ma część ręczną, ponieważ automatyczna przeglądarka może
nie udostępnić klawiatury systemowej.

## Czynności ręczne

Po implementacji przejść tryb na 1280 px i 375 px na obu trasach: długą treść,
krótką treść, rozwinięte składniki, timery i wskazówki; sprawdzić, że ostatnia
treść jest w całości czytelna nad nieprzezroczystym paskiem. Sprawdzić
przewinięcie do góry po Dalej, Wstecz, systemowym Wstecz, przeglądarkowym
Dalej i „Zacznij od nowa”, brak przewijania po anulowaniu i na krańcach,
utrzymanie timerów, drugą kartę, gościa oraz role `user`, `premium`, `admin`.
Sprawdzić klawiaturę telefonu zgodnie z ograniczeniami środowiska. Oznaczyć
`PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Osobny scroll container i pasek poza nim są rekomendowane zamiast samego
  `position: sticky`, ponieważ gwarantują, że pasek nie zasłoni ostatniej
  treści i nie wymuszają przewijania całego `main`.
- Pasek ma nieprzezroczyste tło oraz odstęp/padding obszaru treści; dokładny
  cień lub obramowanie pozostaje decyzją implementera zgodną z motywem.
- Powrót na górę jest natychmiastowy (`auto`), także przy
  `prefers-reduced-motion`; nie zmienia fokusu i nie tworzy dodatkowej historii.
- Klawiatura ekranowa nie powoduje unoszenia ani chowania paska; użytkownik
  zamyka ją zgodnie z zakresem historyjki.

## Historia zmian wymagań

Brak zmian historyjki PS-180.
