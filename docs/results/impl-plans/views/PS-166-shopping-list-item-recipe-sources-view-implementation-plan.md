# PS-166 — plan implementacji widoków

## Zakres

Zmiana dotyczy istniejącego `/shopping`, bez nowej trasy i bez osobnego
żądania. Dane i flaga `recipe_available` pochodzą z planu API
`PS-166-shopping-list-item-recipe-sources-api-implementation-plan.md`.

## Serwis i ViewModel

Rozszerzyć `ShoppingListGroupedRecipeItemVm` o listę źródeł, np.:

- `recipeSources: ShoppingListRecipeSourceVm[]`;
- `recipeSources` powstaje z wierszy należących do grupy;
- źródło jest unikalne po `recipe_id`, więc dwa wiersze tego samego przepisu
  są jedną potrawą;
- dla każdego źródła sumować ilości tylko wtedy, gdy wszystkie jego wiersze
  mają ilość i jednostkę; w przeciwnym razie ilość źródła jest `null`;
- etykieta źródła przez `formatRecipeVariantLabel(recipe_name, variant_name,
  active_variant_count)`;
- kolejność przez `localeCompare(..., 'pl')` po gotowej etykiecie;
- źródło dostaje link tylko przy `recipe_available === true`;
- link budować przez `SlugService` jako
  `/explore/recipes/{recipe_id}-{slug(recipe_name)}`, zgodnie z zachowaniem
  „Mój plan”.

Nie zmieniać istniejącego scalania, sumy pod składnikiem, `is_owned`,
`rowIds`, usuwania ani optymistycznego toggle. Pozycje MANUAL pozostają bez
`recipeSources`.

## Komponenty i interakcja

### `pych-shopping-list-item`

Rozszerzyć istniejący standalone component oraz jego szablon i Sass:

- nazwa składnika i `secondaryText` tworzą obszar źródła;
- obszar ma dyskretny sygnał interaktywności przez styl/focus, bez nowej
  ikony w wierszu;
- checkbox i kosz pozostają poza obszarem otwierania;
- źródła renderować jako dostępny panel/listę, nie `matTooltip`, aby linki były
  klikalne;
- przy źródle wyświetlać `Etykieta — ilość jednostka`, ale tylko przy parze
  ilość + jednostka;
- dostępne źródło renderować jako zwykły `<a>` z `routerLink`, niedostępne jako
  tekst bez linku;
- lista ma ograniczoną wysokość i `overflow-y: auto` dla długich list;
- dodać właściwe `aria-expanded`, `aria-controls`, nazwę obszaru i focus
  styling; Escape zamyka panel;
- użyć `@if`/`@for`, `OnPush`, sygnału lokalnego lub `signal()` dla stanu
  otwarcia.

### Zachowanie wskaźnika

- Dla `pointerType === 'mouse'` najechanie na obszar nazwy otwiera listę;
  opuszczenie obszaru nazwy i listy zamyka ją, o ile nie została przypięta
  kliknięciem.
- Kliknięcie obszaru nazwy przełącza stan przypięcia i zostawia listę otwartą
  do kliknięcia poza nią.
- Dla `pointerType === 'touch'` stuknięcie nazwy lub ilości otwiera listę;
  kliknięcie poza panelem zamyka ją.
- Na urządzeniu hybrydowym obsłużyć oba typy wskaźnika niezależnie od progu
  960 px; nie używać szerokości viewportu do wyboru mechanizmu.
- Zablokować obsługę otwierania podczas `isToggling()` lub `isDeleting()`.
- Dodać obsługę dokumentowego kliknięcia poza panelem przez istniejący wzorzec
  CDK/Angular, z bezpiecznym sprzątaniem listenera.

### Komunikacja i routing

Komponent nie wysyła żądań. Link korzysta z istniejącego routera i
`SlugService`; kliknięcie linku nie może wywołać toggle ani zamknięcia przed
nawigacją. Zachować ścieżkę `/explore/recipes/{id}-{slug}` i dotychczasowe
zasady dostępu ekranu szczegółów.

## Responsywność i Material

- Zachować `mat-list`, `mat-checkbox`, `mat-icon-button` i obecny układ akcji.
- Panel nie może wychodzić poza viewport; na małych ekranach użyć
  `max-width: min(...)`, przewijania i zawijania długich nazw.
- Na szerokości 1280 sprawdzić hover i kliknięcie.
- Na szerokości 375 sprawdzić stuknięcie, zamykanie poza panelem i link.
- Nie zmieniać wyglądu istniejącej ilości poza dodaniem obszaru aktywacji.

## Testy Vitest

Rozszerzyć testy serwisu i komponentu:

- scenariusze 1, 2, 11: jedna potrawa, wiele potraw, deduplikacja oraz
  niezależne sumowanie ilości źródła;
- scenariusze 1, 2, 3: format ilości, etykieta wariantu, polskie sortowanie
  i poprawny `routerLink`;
- scenariusz 10: zapisany tekst bez linku dla `recipe_available: false`;
- scenariusz 8: pozycja posiadana działa, MANUAL nie ma panelu;
- scenariusze 4, 5 i 7: hover, kliknięcie i oba typy wskaźnika;
- scenariusz 6: touch otwiera panel, kliknięcie poza nim zamyka, link nawiguje;
- scenariusz 9: focus otwiera, Escape zamyka, linki są tabowalne, długa lista
  ma przewijanie;
- scenariusz 12: toggle, usuwanie, czyszczenie, loading/error/empty i gość
  zachowują dotychczasowe zachowanie; otwarcie panelu nie wywołuje API.

Nie planować testów Playwright ani `e2e/**`. Po implementacji uruchomić
`npm run lint`, `npm run build` i odpowiedni zestaw Vitest.

