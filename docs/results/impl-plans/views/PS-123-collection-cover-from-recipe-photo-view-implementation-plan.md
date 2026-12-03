# PS-123 — Plan implementacji widoków: okładka kolekcji ze zdjęcia przepisu

## Zakres

Rozszerzyć istniejące widoki kolekcji i drzewa bocznego o dane `cover` z planu
API. Nie dodawać zdjęcia do wyszukiwarki ani okna „Dodaj do kolekcji”.

## Pliki i komponenty

- `shared/contracts/types.ts` — wspólny typ `cover`.
- `src/app/core/services/collections-api.service.ts` — `setCollectionCover`
  dla `PUT /collections/{id}/cover`, z zachowaniem statusu HTTP błędu.
- `src/app/pages/collections/collection-details/models/collection-details.model.ts`
  — stan i model okładki.
- `collection-details-page.component.ts/html/scss` — odczyt, zapis,
  komunikaty i przekazanie danych.
- `collection-header.component.ts/html/scss` — zdjęcie w istniejącym kwadracie
  80×80, na ekranie <600 px 64×64 nad tytułem.
- `shared/components/recipe-list` oraz karta/menu przepisu używane na
  szczegółach — pozycja „Ustaw jako okładkę kolekcji” wyłącznie w tym użyciu.
- `collections-list-page.component.ts/html` i `collection-list.component.*` —
  miniatura 40×40 przed nazwą.
- `layout/main-layout/components/sidebar/sidebar-collections-tree.component.*`
  i model — miniatura 32×32 przy nazwie kolekcji; odświeżenie po zapisie.
- odpowiadające specy Vitest.

## Routing i komunikacja

Nie zmieniać routingu: `/collections` i `/collections/:id` już obsługują zakres.
Serwis wywołuje Edge Function `collections/{id}/cover`; DTO i błędy są
referencją do planu API, bez kopiowania kontraktu w warstwie widoku.

URL zdjęcia tworzyć z `image_path` przez istniejący mechanizm Supabase Storage,
bucket `recipe-images`; pełny `http(s)` pozostawić bez zmian. Błąd `img`
traktować jak brak możliwości pokazania zdjęcia, zachowując wskazanie i
pozycję menu „Okładka kolekcji”.

## Stan i interakcje

1. Dodać do stanu kolekcji `cover: { recipe_id, image_path } | null` oraz
   computed `coverImageUrl`/status obrazu. Przy `null` renderować ikonę
   `folder_special`; przy błędzie ładowania obrazu przełączyć tylko prezentację
   na ikonę, bez czyszczenia danych.
2. W menu karty na szczegółach dodać po „Usuń z kolekcji”:
   - aktywne „Ustaw jako okładkę kolekcji” dla karty z własnym
     `image_path`;
   - nieaktywne „Okładka kolekcji” dla aktualnego `cover.recipe_id`;
   - nieaktywne „Ustaw jako okładkę kolekcji” oraz tekst „Przepis nie ma
     zdjęcia” dla pustej/białej ścieżki.
   Nie pokazywać tej pozycji na „Moje przepisy” ani w katalogu.
3. Dodać sygnał `savingCover` i guard przed drugim kliknięciem. Po zapisie
   optymistycznie nie zmieniać okładki; po sukcesie ustawić odpowiedź API,
   odświeżyć nagłówek, listę oraz dane sidebara i pokazać
   „Ustawiono okładkę kolekcji.”. Przy błędzie zachować poprzednią wartość i
   pokazać „Nie udało się zapisać. Spróbuj ponownie.”.
4. Przy statusie 401 zachować poprzednią okładkę, pokazać
   „Sesja wygasła. Zaloguj się ponownie.” i przejść do `/login` z
   `returnUrl` bieżącego adresu. Dwa urządzenia nie są synchronizowane
   lokalnie; następny odczyt pokazuje ostatni udany zapis.
5. Odczyt szczegółów ustawia `cover` niezależnie od `recipes.data`, więc
   limit 500 i grupowanie nie usuwają okładki. Po zmianie reprezentanta karta
   ma własny stan menu, lecz nagłówek pozostaje przy zapisanym ID.

## Lista kolekcji i pasek boczny

- Lista renderuje miniaturę tylko dla kolekcji z `cover`; `alt=""`,
  `object-fit: cover`, rozmiar 40×40 px. Przy braku lub błędzie obrazu
  pozostaje sama nazwa.
- Sidebar rozszerza `CollectionListItemDto` o `cover`, renderuje dekoracyjną
  miniaturę 32×32 px w przycisku nazwy kolekcji. Zachować istniejące
  miniatury przepisów po rozwinięciu.
- Po udanym zapisie aktualizować kolekcję w stanie sidebara przez współdzielony
  mechanizm odświeżenia albo komunikat lokalny; nie wymagać ponownego wejścia.
  Początkowe jednorazowe ładowanie kolekcji zostaje.
- Szuflada poniżej 960 px używa tego samego komponentu i zachowuje zachowanie.
- Nie zmieniać wyszukiwarki ani okna dodawania do kolekcji.

## Angular Material, responsywność i dostępność

Użyć istniejących `MatIcon`, menu i stanów disabled. Dla zdjęć dekoracyjnych
ustawić pusty `alt`; przy ikonie zapewnić `aria-hidden`. Etykieta menu i
wyjaśnienie braku zdjęcia muszą być dostępne bez hovera. Zachować kwadrat,
zaokrąglenie 16 px i centralne przycięcie; poniżej 600 px układ nagłówka ma
stawiać kwadrat nad tytułem. Miniatura listy jest przed nazwą, a sidebara w
przycisku nazwy.

## Stany loading/error/empty

- Odczyt kolekcji, błąd ładowania, pusta lista i ostrzeżenie truncacji
  pozostają jak dziś.
- Podczas zapisu nie zerować danych ani zdjęcia; blokować tylko akcję okładki.
- Błąd pliku obrazu nie jest błędem całej strony.
- Kolekcja bez okładki i pusta kolekcja pokazują ikonę folderu na szczegółach
  oraz samą nazwę na liście i w pasku.

## Testy Vitest

Rozszerzyć istniejące testy komponentów/serwisu o:

- 1, 4, 5, 6 — menu aktywne/nieaktywne, brak zdjęcia, wskazanie wariantu,
  zamiana, idempotentne kliknięcie i komunikat sukcesu.
- 2, 7, 8 — nagłówek, rozmiary responsywne, centralne przycięcie, aktualny
  plik, błąd `img`, brak zdjęcia i okładka poza limitem 500.
- 3 — miniatura jednej kolekcji na liście i w sidebarze, brak miniatury drugiej,
  aktualizacja w tej samej sesji oraz zachowanie szuflady.
- 9 — poprzedni stan po błędzie, blokada drugiego kliknięcia i przekierowanie
  401 z `returnUrl`.
- 10, 11 — widoki właściciela, brak akcji w innych kontekstach, nowe/stare
  kolekcje bez okładki, niezależność nazwy/opisu/serca i usunięcia.

Nie planować testów E2E.

## Założenia

- `cover` jest jedynym źródłem danych okładki dla nagłówka, listy i sidebara;
  karty służą wyłącznie do wyboru ID.
- Publiczny URL jest wyliczany po stronie Angulara z `image_path`, zgodnie z
  istniejącym wzorcem kart i sidebara.
- Synchronizacja sidebara po zapisie zostanie rozwiązana przez aktualizację
  jego lokalnego sygnału lub jawne odświeżenie usługi, bez globalnego store.
- Awaria ładowania obrazu nie zmienia DTO ani wskazania.
