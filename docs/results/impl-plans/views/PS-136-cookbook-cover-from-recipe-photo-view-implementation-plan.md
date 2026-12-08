# PS-136 — plan implementacji widoków

## Zakres

Zmiana wyłącznie strony `AdminCookbookDetailPageComponent` na
`/admin/cookbooks/:id`. Endpoint i DTO opisuje plan API; komponent nie używa
Supabase Storage bezpośrednio poza istniejącym wyliczaniem publicznego URL
miniatury.

## Pliki

- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.ts`
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.html`
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.scss`
- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.spec.ts`
- `src/app/core/services/admin-api.service.ts`
- `shared/contracts/types.ts`

## Stan i komunikacja

Dodać w `AdminApiService` `setCookbookCover(cookbookId, recipeId)`, wywołujące
`POST /admin/cookbooks/{id}/cover`, oraz w komponencie:

- `coverImageUrl`/`coverImageLoadError` z sygnałem błędu obrazu,
- `savingCoverRecipeId: signal<number | null>(null)` blokujący wszystkie akcje
  okładki na stronie podczas zapisu,
- zachowanie poprzedniego `cookbook()` aż do sukcesu; po sukcesie podmiana
  szczegółów z odpowiedzi albo ponowne `load('Ustawiono okładkę książki.')`.

Błąd 401 kieruje do `/login` z powrotem na tę książkę, 403 do `/forbidden`,
a pozostałe błędy zapisu pokazują `Nie udało się zapisać okładki.` bez
czyszczenia poprzedniej okładki. W trakcie zapisu drugie kliknięcie jest
ignorowane. Komunikat sukcesu jest pokazywany również przy odświeżeniu tego
samego wariantu.

## Nagłówek

Rozszerzyć istniejący `.page-header` o obrazek tylko, gdy
`cover_image_path` jest niepuste. Obrazek:

- ma 64×64 px, `object-fit: cover`, środkowe przycięcie, kwadrat i dekoracyjny
  `aria-hidden="true"`/pusty `alt`;
- stoi po lewej stronie tytułu przy szerokości powyżej 960 px;
- przy `max-width: 960px` stoi nad tytułem;
- po błędzie ładowania pokazuje w tym kwadracie ikonę `restaurant_menu`;
- bez okładki nie renderuje pustej ramki.

Flagi, opis i przycisk „Dodaj przepisy do książki” pozostają. Lista książek,
dialog dodawania i strony czytelnika nie otrzymują żadnego obrazu ani akcji.

## Akcja wiersza

W `.row-actions` dodać akcję obok przesuwania i usuwania. Dla każdego
`AdminCookbookRecipeDto` wyliczyć:

1. `isCoverSource = recipe.recipe_id === cookbook()?.cover_recipe_id`;
2. `canSetCover = !is_deleted && is_public && !!image_path?.trim()`;
3. tekst: dla źródła spełniającego warunki „Odśwież okładkę”, dla pozostałych
   dopuszczalnych „Ustaw jako okładkę”;
4. dla niedopuszczalnego zawsze widoczne „Ustaw jako okładkę”, disabled, z
   jednym komunikatem w kolejności: usunięty, niepubliczny, bez zdjęcia.

Akcja może być przyciskiem tekstowym lub ikonowym z krótkim widocznym napisem;
`aria-label` zawiera tytuł i wariant. `disabled` obejmuje także
`savingCoverRecipeId() !== null`. Nie wywołuje API, gdy `canSetCover` jest
fałszywe. Tooltip nie jest jedynym miejscem wyjaśnienia. Poniżej 960 px
akcje nadal zawijają się pod wiersz jak w PS-133.

Po usunięciu źródła z książki lokalna lista nie ma już „Odśwież okładkę”,
ale nagłówek zachowuje okładkę z `cookbook`. Ponowne wczytanie danych
przywraca etykietę, jeśli wariant spełnia reguły.

## Pozostałe stany i responsywność

Istniejące loading/error/not-found/empty zostają bez akcji okładki.
Pusty spis nie renderuje wierszy, ale nagłówek nadal renderuje kopię. Akcja
nie pojawia się w dialogu dodawania ani na liście książek. Po błędzie obrazu
źródłowego miniatura wiersza nadal pokazuje dotychczasowy placeholder, a po
błędzie kopii nagłówka tylko `restaurant_menu`.

## Testy Vitest

Rozszerzyć istniejący spec komponentu i test serwisu:

- Scenariusz 1: aktywna akcja, brak potwierdzenia, POST, sukces, nowy nagłówek
  i etykieta „Odśwież okładkę”; metadane książki i kolejność bez zmian.
- Scenariusz 2: render 64×64, kolejność CSS powyżej/poniżej 960 px, fallback
  ikony oraz brak ramki bez okładki.
- Scenariusz 3: trzy warianty powodów, priorytet „usunięty”, disabled i brak
  wywołania API.
- Scenariusz 4: zmiana źródła aktualizuje nagłówek, a stare źródło dostaje
  „Ustaw jako okładkę”.
- Scenariusz 5: zmiana/utrata zdjęcia, publiczności lub przepisu nie usuwa
  kopii w modelu strony; miniatura wiersza pokazuje aktualny stan.
- Scenariusz 6: odświeżenie daje sukces także dla tego samego obrazu, a
  druga książka nie jest modyfikowana.
- Scenariusz 7: po usunięciu źródła brak „Odśwież okładkę”, okładka zostaje,
  dialog usuwania nie wspomina o niej; po ponownym dodaniu etykieta wraca.
- Scenariusz 8: pusty spis, nagłówek z kopią, brak akcji w dialogu i na liście.
- Scenariusz 9: loading blokuje akcje, drugie kliknięcie nie wysyła requestu,
  błąd zachowuje poprzednią kopię, sukces i 401 mają właściwe komunikaty/
  nawigację.
- Scenariusz 10: brak akcji i szczegółów dla odmowy; 404 pozostaje
  „Nie znaleziono książki.”, adres kopii nie pojawia się poza szczegółem.
- Scenariusz 11: po utworzeniu/odczycie nowej książki brak okładki i akcji
  czyszczenia.

Uruchomienie: `npm test -- --run src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.spec.ts`
oraz test `AdminApiService`; kontrolnie `ng lint` i `ng build`.

## Założenia

- URL okładki jest wyliczany z `cover_image_path` przez ten sam publiczny
  bucket i serwis Supabase co istniejące miniatury; nie dodajemy proxy.
- Odpowiedź POST zawiera świeży szczegół książki, więc nie ma osobnego
  zapytania potrzebnego do pokazania kopii.
- Etykieta i wyjaśnienie są widoczne bez hovera; ikona może być dodatkiem, ale
  nie zastępuje krótkiego napisu.
- Walidacja serwera jest źródłem prawdy przy wyścigu; UI jedynie odzwierciedla
  ostatni załadowany spis i stan zapisu.
