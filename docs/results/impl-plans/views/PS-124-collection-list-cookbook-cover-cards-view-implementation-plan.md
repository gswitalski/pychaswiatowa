# PS-124 — plan implementacji widoku

## Zakres

Widok jest objęty implementacją (`viewSkipped: false`). Trasa pozostaje
`/collections`, z istniejącą trasą szczegółów `/collections/:id` i obecnymi
guardami. API i DTO są używane bez zmian zgodnie z planem API.

## Pliki do zmiany

- `src/app/pages/collections/collections-list/components/collection-list/collection-list.component.ts`
- `src/app/pages/collections/collections-list/components/collection-list/collection-list.component.html`
- `src/app/pages/collections/collections-list/components/collection-list/collection-list.component.scss`
- `src/app/pages/collections/collections-list/components/collection-list/collection-list.component.spec.ts`

`collections-list-page.component.ts/html/scss` pozostają bez zmian, poza
koniecznością sprawdzenia, że przekazują istniejące `collections`,
`savingFavoriteIds` oraz zdarzenia. Nie zmienia się routing, serwis API,
formularz, dialog usuwania, sidebar ani szczegóły kolekcji.

## Struktura komponentu i danych

Istniejący standalone `pych-collection-list` pozostaje komponentem karty/listy
i nadal używa `OnPush`, sygnałów, `input.required<CollectionListItemDto[]>()`,
`input<ReadonlySet<number>>()` oraz outputów `edit`, `delete` i
`toggleFavorite`. Nie tworzyć karty przepisu ani nie dodawać nowego DTO.

Szablon zastąpi `mat-list`/`mat-list-item` siatką kart. Każda karta:

1. ma link `RouterLink` do `/collections/:id` z etykietą dostępności zawierającą
   pełną nazwę;
2. przy działającej okładce pokazuje górne zdjęcie `object-fit: cover` oraz
   pełnej szerokości dolny pas na stałym tle powierzchni Material, z nazwą i
   opcjonalnym opisem;
3. przy braku okładki albo błędzie obrazu pokazuje całe płótno, duży
   wyśrodkowany tytuł i opcjonalny opis;
4. ogranicza tytuł do maksymalnie trzech linii, opis do dwóch, bez pustego
   wiersza dla `null`/pustego opisu;
5. ma w prawym górnym rogu, poza linkiem, przyciski serca, edycji i usuwania
   na półprzezroczystym tle. Handlery zachowują `preventDefault`,
   `stopPropagation`, istniejące etykiety, tooltipy, blokadę zapisu i outputy.

Stan nieudanej okładki pozostaje lokalnym sygnałem `failedCoverIds`; obsługa
`error` tylko przełącza prezentację na płótno i nie modyfikuje DTO.
Kolor płótna należy wyznaczać deterministycznie z nazwy, przez krótką paletę
par tokenów Material `*-container`/`on-*-container`, bez tokenu błędu.

## Responsywność i Material

Karta ma proporcję około 3:4, a kontener CSS Grid pozostaje w obecnym obszarze
treści (maksymalnie 1200 px). Breakpointy zapewniają: jedną kolumnę na
wąskim ekranie, dwie na tablecie oraz trzy lub cztery na desktopie zależnie od
dostępnej szerokości. Używać tokenów `--mat-sys-*`, istniejących
`MatIconModule`, `MatButtonModule` i `MatTooltipModule`; nie zmieniać
globalnego motywu. Zapewnić widoczny focus, kontrast tekstu płótna i
klikalność akcji nad zdjęciem.

## Stany strony

Strona zachowuje istniejące stany komponentu nadrzędnego: ładowanie z
„Ładowanie kolekcji...”, błąd z „Spróbuj ponownie”, pustą listę z „Utwórz
pierwszą kolekcję”, nagłówek „Moje kolekcje” i nieaktywny podczas ładowania
przycisk „Utwórz kolekcję”. Kolejność pozostaje alfabetyczna po nazwie,
również po utworzeniu, zmianie nazwy i usunięciu. Role i dostęp pozostają
niezmienione.

## Testy Vitest

Rozszerzyć istniejący `collection-list.component.spec.ts`, zachowując
inicjalizację Zone/TestBed i `NoopAnimationsModule`. Testy komponentu obejmą:

- scenariusz 1: siatka kart 3:4, brak pełnoszerokich wierszy i obecność
  odpowiednich breakpointowych klas/struktury;
- scenariusz 2: zdjęcie u góry, `object-fit: cover`, dolny pas powierzchni,
  tytuł i opis poza obrazem;
- scenariusz 3: płótno bez okładki oraz po błędzie obrazu, deterministyczny
  kolor dla tej samej nazwy, różne nazwy mogące otrzymać różne kolory,
  niezmieniony `cover`;
- scenariusz 4: skrót tytułu do trzech linii i opisu do dwóch, brak pustego
  opisu oraz pełna nazwa w `aria-label`;
- scenariusz 5: trzy akcje w prawym górnym rogu, tooltipy/ARIA, blokada serca,
  outputy i brak nawigacji po kliknięciu;
- scenariusz 6: kliknięcie obszaru karty prowadzi do `/collections/:id`;
- scenariusz 7: istniejące testy strony/komponentu potwierdzają zachowanie
  loading/error/empty i przycisku tworzenia;
- scenariusz 8: użycie wyłącznie istniejącego DTO i identyczny rendering
  niezależnie od roli (bez testowania guardów E2E);
- scenariusz 9: brak zmian w sidebarze, szczegółach, formularzu, wyszukiwaniu
  i karcie przepisu; weryfikacja statyczna zakresu zmian.

Przypadki brzegowe z historyjki: jedna karta, puste opisy, długie wartości,
brak obrazu przepisu, błąd obrazu, zmiana nazwy wpływająca na kolor oraz akcje
nad zdjęciem. Bez testów E2E.

## Założenia

1. Istniejący `CollectionListComponent` zostaje przekształcony w karty; nie
   powstaje osobny współdzielony komponent, ponieważ zakres dotyczy tylko listy
   „Moje kolekcje”.
2. Układ karty wykorzystuje wyłącznie `name`, `description`, `is_favorite`
   i `cover` z obecnego `CollectionListItemDto`; liczba przepisów nie jest
   pobierana ani wyświetlana.
3. Brak okładki i błąd ładowania obrazu mają identyczny wygląd płótna, a błąd
   nie czyści ani nie zapisuje ścieżki okładki.
4. Paleta płótna jest krótka, deterministyczna i oparta na parach tokenów
   Material kontenera oraz `on-*`; tokeny błędu są wykluczone.
5. Stabilność koloru dotyczy tej samej nazwy; zmiana nazwy może zmienić kolor.
6. Tekst zawsze leży na stałym tle: na płótnie albo w dolnym pasie zdjęcia,
   nigdy bezpośrednio na obrazie.
7. Akcje pozostają poza linkiem i zachowują dotychczasowe zachowanie
   optymistycznej ulubionej, blokady podczas zapisu i potwierdzenia usunięcia.
8. Istniejące stany strony, sortowanie, routing, guardy, role i komunikaty
   pozostają bez zmian.
9. Karta przepisu nie jest ponownie używana, a elementy poza zakresem nie
   otrzymują zmian.
10. Weryfikacja obejmuje Vitest, `ng lint` i `ng build`; nie obejmuje E2E.
