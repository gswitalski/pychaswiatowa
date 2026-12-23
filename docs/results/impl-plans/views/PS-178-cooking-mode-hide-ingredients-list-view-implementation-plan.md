# PS-178 — plan implementacji widoków

## Zakres

Rozszerzyć istniejący `CookingModePageComponent` używany na obu trasach trybu
„Gotuj”. Nie tworzyć osobnego ekranu, routingu, serwisu API ani komponentu
wariantu. Panel nadal renderuje `ingredients` aktywnego `RecipeDetailDto`.

## Pliki

Modyfikować:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts` —
  trwała flaga schowania, bezpieczny odczyt/zapis przeglądarkowy, synchronizacja
  kart i akcje pokazywania panelu;
- `cooking-mode-page.component.html` — sterowanie ukryciem/pokazaniem oraz
  dostępny przycisk ujawnienia poza ukrytym panelem;
- `cooking-mode-page.component.scss` — układ pełnej szerokości kroku po
  ukryciu i responsywność sterowania;
- `cooking-mode-page.component.spec.ts` — testy Vitest komponentu.

Nie modyfikować routingu, serwisów API, kontraktów, layoutów, wskazówek,
timerów, utrzymania ekranu ani historii kroków poza koniecznym zachowaniem
flagą panelu.

## Stan i trwałość

Dodać sygnał `ingredientsHidden`, początkowo ustawiony przez bezpieczny odczyt
`localStorage`. Rekomendowany klucz stały:
`pycha:cooking-mode:ingredients-hidden`.

- Wartość `true` oznacza schowany panel; brak klucza, wartość inna niż dokładne
  `true` albo niedostępny/uszkodzony storage oznacza układ domyślny.
- Akcja „Ukryj składniki” ustawia `ingredientsHidden=true`.
- Akcja „Pokaż składniki” ustawia `ingredientsHidden=false` i zapisuje wartość
  tak, aby kolejne wejście na telefonie zaczęło od zwiniętego paska.
- Odczyt i zapis muszą być w `try/catch`; wyjątek storage nie może zepsuć
  ładowania ani nawigacji.
- Flaga nie jest resetowana przy zmianie kroku, wariantu, przepisu, trasie
  prywatnej/explore, logowaniu, wylogowaniu, odświeżeniu ani wyjściu z trybu.
- Nie zapisywać `ingredientsExpanded`. Na telefonie stan rozwinięcia pozostaje
  sesyjny; po nowym komponencie i po pokazaniu panelu ma być zwinięty.
- Nasłuch `window.storage` na tym samym kluczu powinien aktualizować otwartą
  kartę; sprzątnięcie listenera wykonać przez `DestroyRef`. Zmiana w tej samej
  karcie aktualizuje sygnał bez polegania na zdarzeniu `storage`.

## Widok, układ i dostępność

Gdy `ingredientsHidden` jest fałszywe, zachować dokładnie zachowanie PS-172:
od `769px` pełna lista w lewej kolumnie, poniżej `769px` zwinięty
`details` „Składniki”, którego użytkownik może osobno rozwinąć.

Gdy flaga jest prawdziwa:

- od `769px` nie renderować kolumny ani listy; krok ma zająć zwolnioną
  przestrzeń, bez ograniczenia `max-width: 46rem` niweczącego efekt;
- poniżej `769px` nie renderować ani listy, ani zwiniętego paska;
- w obu układach pozostawić widoczne, klikalne sterowanie „Pokaż składniki”
  poza ukrywanym panelem, także przy pustej liście;
- sterowanie powinno mieć pełną nazwę dostępną dla czytnika ekranu i widoczny
  focus. Dokładna ikona i położenie mogą zostać dopasowane do istniejącego UI;
- po pokazaniu na desktopie wraca pełna lista bieżącego wariantu; po pokazaniu
  na telefonie wraca zwinięty pasek, a rozwinięcie listy jest osobną akcją;
- zmiana szerokości nie zmienia flagi. Przy ukryciu krok pozostaje ukryty po
  przejściu między szerokim i wąskim ekranem; przy pokazaniu układ przełącza
  się jak w PS-172.

Zachować niezależność od `tipsExpanded`: ukrycie/pokazanie składników nie
otwiera ani nie zamyka wskazówek. Zmiana kroku nadal zwija wskazówki, ale nie
zmienia `ingredientsHidden`. Stany ładowania, błędu, braku kroków, wyjścia,
Wake Lock i timerów pozostają bez zmian.

## Pokrycie testami Vitest

Rozszerzyć `cooking-mode-page.component.spec.ts` o:

- domyślny układ przy braku klucza na `1280px` i `375px`;
- ukrycie i pokazanie na szerokim ekranie, w tym zajęcie zwolnionego miejsca
  przez krok i obecność sterowania;
- ukrycie zarówno zwiniętego, jak i rozwiniętego panelu na telefonie oraz
  pokazanie zwiniętego paska;
- trwałość po ponownym utworzeniu komponentu, zmianie przepisu, zmianie trasy,
  odświeżeniu symulowanym przez nową instancję i przełączeniu szerokości;
- niezależność flagi od wariantu, kroku, wskazówek, roli i kontekstu explore;
- pusty stan, uszkodzony/niedostępny `localStorage` i bezpieczny fallback;
- zapis dokładnej wartości, usunięcie/wyzerowanie flagi po pokazaniu oraz
  synchronizację zdarzenia `storage` między kartami;
- brak nowych wywołań API i zachowanie `record_visit=false`.

Mock storage i `matchMedia` powinny umożliwiać zmianę szerokości oraz wyjątki
`getItem`/`setItem`. Po interakcjach wywoływać `fixture.detectChanges()`.
Uruchomić zmienioną specyfikację, `npm run lint` i `npm run build`.
Nie implementować testów Playwright w tym planie.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–2, 4, 6 | user | `@smoke`, `@mobile` | wariant z pełną listą | — |
| 3, 5 | user | `@mobile` | lista pełna i pusty stan | — |
| 7 | gość / user / premium / admin | `@mobile` | publiczny i dostępny przepis | — |
| 8 | user | `@mobile` | wiele kroków, wskazówki | — |

Testy Playwright są osobnym artefaktem `/ps-e2e`; wpisy nie są implementowane
w ramach tego planu.

## Czynności ręczne

Po implementacji przejść obie trasy trybu na `1280px` i `375px`: układ
domyślny, ukrycie i pokazanie, zysk miejsca, pusty stan, rozwijanie listy po
pokazaniu na telefonie, odświeżenie, wyjście i ponowne „Gotuj” z innym
przepisem, zmianę szerokości, zmianę kroku, wskazówki oraz drugą kartę.
Sprawdzić gościa na publicznym przepisie i dostępne role zalogowane, a także
utrzymanie flagi po logowaniu/wylogowaniu. Oznaczyć `PASS`, `FAIL`,
`NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Rekomendowany jest `localStorage`, bo historyjka wymaga trwałości po
  odświeżeniu i wspólnego stanu dla przepisów, ale wyklucza zapis na koncie.
- Rekomendowany jest natychmiastowy nasłuch `storage`; dzięki temu dwie karty
  tej samej przeglądarki pokazują ten sam stan bez ręcznego odświeżenia.
- Dokładny tekst przycisków i ikona pozostają zgodne z istniejącym językiem
  aplikacji; semantyka i widoczność sterowania są obowiązkowe.
- Po pokazaniu panelu na telefonie rozwinięcie nie jest przywracane z poprzedniej
  sesji ani z poprzedniego stanu.
- Brak lub błąd `localStorage` jest traktowany jak brak zapisu; funkcja nadal
  działa w pamięci do końca bieżącej instancji.

## Historia zmian wymagań

Brak zmian historyjki PS-178.
