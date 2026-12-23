# PS-177 — plan implementacji widoków

## Zakres i pliki

Rozszerzyć wspólny `RecipeDetailViewComponent`, używany przez prywatne i
publiczne szczegóły. Nie tworzyć nowej trasy, globalnego paska ani osobnego
stanu timerów.

Dodać dedykowany komponent prezentacyjny:

- `src/app/shared/components/recipe-detail-timer-bar/recipe-detail-timer-bar.component.ts`
- `src/app/shared/components/recipe-detail-timer-bar/recipe-detail-timer-bar.component.html`
- `src/app/shared/components/recipe-detail-timer-bar/recipe-detail-timer-bar.component.scss`
- `src/app/shared/components/recipe-detail-timer-bar/recipe-detail-timer-bar.component.spec.ts`

Komponent powinien przyjąć `recipeId`, informację o dostępności kroków
`item` oraz zdarzenie wejścia do gotowania. Ma czytać timery i pozostały czas
z singletonowego `CookingProgressService`, bez udostępniania akcji mutujących.

Zmodyfikować:

- `src/app/shared/components/recipe-detail-view/recipe-detail-view.component.ts`
  — import paska, obliczanie jego widoczności po udanym odczycie wariantu oraz
  przekazanie istniejącego zdarzenia `cook`;
- `recipe-detail-view.component.html` — render paska w treści szczegółów pod
  nagłówkiem strony/publicznym nagłówkiem i przed zasadniczą treścią;
- `recipe-detail-view.component.scss` — pozycjonowanie sticky i responsywność;
- `recipe-detail-view.component.spec.ts` — testy GWT PS-177 i regresja
  istniejącego przycisku „Gotuj”.

Strony `RecipeDetailPageComponent` i `ExploreRecipeDetailPageComponent` nie
potrzebują nowego API ani nowego handlera: istniejący output `cook` ma być
wykorzystany przez pasek, dzięki czemu zachowane zostaną kanoniczne ścieżki,
`?variant=`, `cookingOrigin` i blokada bez kroków `item`.

## Model odczytu i widoczność

Po stronie komponentu paska:

- odczytać rekord dla aktualnego `recipe.id`, nigdy dla identyfikatora z samego
  URL ani dla poprzedniego wariantu;
- renderować pasek tylko przy załadowanej treści i niepustej liście timerów;
- pokazać każdy timer rekordu, do limitu 5, w stabilnej kolejności zapisu;
- dla `running` użyć `progress.remaining(timer)`, aby czas zmniejszał się
  także po opuszczeniu trybu;
- dla `paused` pokazać zamrożony czas i jednoznaczne oznaczenie „Wstrzymany”;
- dla `finished` pokazać `00:00` i „Zakończony”;
- brak timerów, ładowanie, błąd, brak dostępu lub brak przepisu oznacza brak
  całego paska;
- uszkodzony zapis jest obsługiwany przez istniejący fallback serwisu i również
  oznacza brak timerów bez komunikatu technicznego.

Pasek nie może zawierać pauzy, wznowienia, zatrzymania, edycji czasu, startu
nowego timera, zamykania zakończonego timera ani resetu. Jedyną akcją jest
„Gotuj”, dostępny z paska i uruchamiający ten sam output co dotychczasowy
przycisk. Gdy przepis nie ma kroków `item`, przycisk pozostaje nieaktywny, a
timery nadal mogą być widoczne.

## Przyklejenie i układ

Umieścić pasek na początku `.recipe-content`, po opcjonalnym
`pych-page-header`, tak aby nie przenosić istniejącego przycisku „Gotuj”.
Użyć `position: sticky` oraz warstwy tła i z-index zgodnych z istniejącymi
nagłówkami:

- zalogowany: pod przyklejonym nagłówkiem strony;
- gość: pod przyklejonym nagłówkiem publicznym, ponieważ nie ma
  `pych-page-header`;
- nie zakrywać stale „Mój plan”, dolnego paska App Shell ani stopki;
- zapewnić własne tło, obramowanie i odstępy, żeby treść pod paskiem nie
  przebijała podczas przewijania;
- na 1280 px zachować czytelną prezentację w jednym wierszu, jeśli mieści się
  bez ścisku;
- na 375 px dopuścić zawijanie do kilku wierszy/pionowe karty, bez poziomego
  przewijania; nazwa i czas muszą pozostać widoczne;
- uwzględnić `env(safe-area-inset-*)` oraz istniejące odstępy mobilne.

Wysokość/offset nagłówka nie powinny być kopiowane w wielu miejscach. Jeśli
layout nie udostępnia gotowej zmiennej, zdefiniować lokalne zmienne CSS dla
wariantu zalogowanego i gościa oraz zweryfikować je wizualnie dla obu stanów.

## Nawigacja i warianty

Akcja paska używa istniejącego outputu `cook` z `RecipeDetailViewComponent`.
Handler strony zachowuje:

- `/recipes/{id}-{slug}/cooking` dla szczegółów prywatnych;
- `/explore/recipes/{id}-{slug}/cooking` dla szczegółów explore;
- bieżące `?variant=`;
- `state: { cookingOrigin: true }`;
- blokadę, gdy nie ma kroku typu `item`.

Po zmianie wariantu komponent otrzymuje nowy `recipe.id`, więc pasek
poprzedniego wariantu znika, a zapis poprzedniego nadal działa w serwisie.
Nawigacja po zmianie przepisu i powrót z trybu nie wymagają dodatkowego
odświeżenia ani API.

## Dostępność

- pasek oznaczyć semantyczną sekcją z nazwą, np. „Aktywne timery gotowania”;
- każdy timer ma dostępny tekst zawierający nazwę, czas i stan;
- czas i stan mogą używać `aria-live="polite"`, bez agresywnego ogłaszania
  każdego ticka;
- przycisk ma etykietę „Otwórz tryb Gotuj” i widoczny tekst lub tooltip;
- nie używać ikon jako jedynej informacji o wstrzymaniu lub zakończeniu;
- zachować widoczny fokus klawiatury i kolejność tabulatora;
- brak paska nie może zostawiać pustego sticky kontenera.

## Pokrycie testami Vitest

W `recipe-detail-timer-bar.component.spec.ts` pokryć:

- timer działający z malejącym czasem, wstrzymany z zamrożonym czasem i
  zakończony z oznaczeniem;
- wszystkie timery bieżącego wariantu oraz izolację wariantów i przepisów;
- brak paska bez timerów, przy pustym/uszkodzonym zapisie i podczas braku
  `recipeId`;
- pozostawanie paska dla samych wstrzymanych albo zakończonych timerów;
- brak kontrolek sterujących timerem;
- emitowanie wejścia do „Gotuj” oraz blokadę bez kroków `item`;
- aktualizację po sygnale serwisu, odświeżeniu i zdarzeniu `storage`;
- brak paska dla ładowania, błędu i braku dostępu przez test widoku.

W `recipe-detail-view.component.spec.ts` potwierdzić:

- pasek jest pod nagłówkiem i przed szczegółami;
- istniejący przycisk „Gotuj” nadal działa;
- pasek korzysta z tego samego outputu `cook`;
- zmiana wariantu nie pokazuje timera poprzedniego wariantu;
- brak zmian w notatkach, analityce, flagach i obsłudze dostępu.

Mockować `Date.now`, zegar/interwał serwisu, `localStorage`, zdarzenie
`storage`, `document.visibilityState` oraz istniejący serwis na wzór testów
PS-176. Po interakcjach wywoływać `fixture.detectChanges()`. Nie pisać testów
Playwright w ramach tego planu.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–5, 7–8 | user | `@smoke`, `@mobile` | wariant z timerami w localStorage | — |
| 6, 9, 13–14 | gość / user / premium / admin | `@mobile` | publiczny przepis i warianty | — |
| 10–12, 15–16 | user | `@mobile` | dwie karty, timer i notatka | timer audio/wibracja |

Testy Playwright są osobnym artefaktem `/ps-e2e`; nie powstają w ramach tego
planu.

## Czynności ręczne

Wykonać czynności z planu API oraz dodatkowo sprawdzić fokus przycisku,
czytelność nazw i stanów, brak poziomego przewijania przy pięciu timerach,
sticky pod nagłówkiem zalogowanego i gościa, brak zasłonięcia dolnej
nawigacji/stopki, powrót na zapamiętany krok oraz brak spóźnionego sygnału po
powrocie z tła. Statusy oznaczyć `PASS`, `FAIL`, `NIE_WYKONANO` albo
`WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Dedykowany mały komponent prezentacyjny jest rekomendowany, ponieważ
  izoluje układ sticky i testy paska od dużego wspólnego widoku szczegółów.
- Stan pozostaje w `CookingProgressService`; pasek nie kopiuje timerów do
  strony ani nie tworzy drugiego zegara.
- Pasek ma używać jednego istniejącego handlera `cook`, aby nie rozjechały się
  trasy prywatna/explore, query params i blokada bez kroków.
- Dokładny format czasu pozostaje zgodny z trybem (`mm:ss`), a kolejność jest
  kolejnością zapisu; nazwy stanów to „Działa”, „Wstrzymany”, „Zakończony”.
- Sygnały końca, login/logout, dwie karty i reset pozostają odpowiedzialnością
  istniejącego serwisu oraz trybu „Gotuj”; widok tylko reaguje na jego stan.
- Nie modyfikować routingu, layoutów App Shell, kontraktów ani komponentu
  trybu poza ewentualnym użyciem już istniejących publicznych API serwisu.

## Historia zmian wymagań

Brak zmian historyjki PS-177.
