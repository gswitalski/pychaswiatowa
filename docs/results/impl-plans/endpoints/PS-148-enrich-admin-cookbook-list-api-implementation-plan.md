# PS-148 — plan implementacji API

## Cel i decyzja architektoniczna

Rozszerzyć chroniony `GET /admin/cookbooks` o `cover_image_path`,
`recipes_count` oraz już istniejący w odpowiedzi `subtitle`, bez usuwania ani
zmiany znaczenia obecnych pól. Licznik oznacza liczbę wierszy
`cookbook_recipes` dla książki, a więc liczbę bieżących przypisań wariantów,
nie liczbę unikatowych przepisów ani pozycji publicznych.

Rekomendowane jest jedno zapytanie PostgREST do `cookbooks` z relacyjnym
agregatem `cookbook_recipes(count)`. Relacja wynika z klucza obcego
`cookbook_recipes.cookbook_id -> cookbooks.id`; odczyt wykonywany jest przez
istniejący klient `service_role`, więc w tej rzeczywistej konfiguracji agregat
nie jest ograniczany przez RLS. Rozwiązanie pobiera licznik dla całej
aktualnie zwracanej listy w jednym zapytaniu i eliminuje N+1. Nie dodawać
migracji, RPC ani zmian RLS.

## Pliki i obiekty

- `supabase/functions/admin/admin.service.ts` — rozszerzenie stałej SELECT,
  typów wiersza, mapowania i `getAdminCookbooks`; zachować sortowanie po
  `created_at desc`, następnie `id desc`.
- `supabase/functions/admin/admin.types.ts` i `shared/contracts/types.ts` —
  dodać typ wiersza listy rozszerzający `AdminCookbookDto` o
  `cover_image_path: string | null` i `recipes_count: number`, używany tylko
  przez `GetAdminCookbooksResponseDto`. Bazowy DTO współdzielą odpowiedzi
  tworzenia, edycji i szczegółów, które pozostają bez zmian.
- `supabase/functions/admin/admin-cookbooks.service.test.ts` — testy mapowania,
  agregatu i błędów.
- `supabase/functions/admin/admin-cookbooks.handlers.test.ts` — zachowanie
  routingu oraz istniejącej autoryzacji; rozszerzyć tylko, jeśli testy
  handlera obejmują odpowiedź listy.
- ewentualnie `supabase/functions/admin/admin.service.ts` — poszerzyć
  `AdminCookbookQuery` wyłącznie o typowanie potrzebne do relacyjnego wyniku;
  nie wprowadzać drugiego zapytania per książka.

## Endpoint i kontrakt

`GET /admin/cookbooks` zachowuje dotychczasowe `{ data: [...] }`, statusy,
autoryzację przez `requireAdminContext` i istniejące pola. Każdy element
otrzymuje:

```text
cover_image_path: string | null
recipes_count: number
```

`subtitle` pozostaje obecnym polem i nie zmienia swojej semantyki. Wartość
`cover_image_path` jest ścieżką Storage albo adresem HTTP(S), dokładnie jak
zapisano w `cookbooks`; API nie generuje URL-a i nie uzależnia okładki od
`cover_recipe_id`. `recipes_count` normalizować do całkowitej liczby
nieujemnej; brak agregatu dla pustej relacji mapować na `0`. Błąd zapytania
lub nieprawidłowa odpowiedź agregatu ma przerwać całą listę błędem
`INTERNAL_ERROR`, nie udawać pustego spisu.

SELECT powinien zawierać dotychczasowe kolumny oraz
`cover_image_path, cookbook_recipes(count)`. Supabase/PostgREST zwraca
agregat jako zagnieżdżone dane relacji; mapowanie ma obsłużyć jego rzeczywisty
kształt, wartość pustą i typ liczbowy zwrócony jako string. Nie pobierać
`cookbook_recipes` osobnym zapytaniem dla każdego wiersza. Jeśli lokalna
wersja klienta nie akceptuje relacyjnego SELECT-u, alternatywą jest najwyżej
jedno zbiorcze zapytanie `cookbook_recipes` dla wszystkich `cookbook_id` i
mapa liczników — nadal bez N+1 — ale implementacja powinna najpierw
zweryfikować wariant agregatu na lokalnym PostgREST.

## Kompatybilność i bezpieczeństwo

Nie zmieniać funkcji `admin`, ścieżki routera, guardów, RLS, uprawnień tabel
ani Storage. `service_role` nadal jest używany wyłącznie po wcześniejszej
weryfikacji sesji i roli administratora. Odpowiedzi publiczne
`/public/cookbooks` i `/public/cookbooks/promoted` pozostają bez zmian, podobnie
jak endpoint szczegółów admina. Dodatkowe pola są kompatybilne dla obecnego
klienta, a frontend zacznie ich używać dopiero po rozszerzeniu wspólnego DTO.
Zachować kolejność oraz brak paginacji, filtrowania i sortowania po nowych
polach.

## Testy Deno

Odwołać testy do GWT **1–7**:

- kompletna odpowiedź zawiera dotychczasowe pola, `subtitle`, ścieżkę okładki
  oraz dodatni `recipes_count`: 1, 5;
- pusty agregat daje `recipes_count = 0`, a brak okładki daje `null`: 2, 4;
- agregat obejmuje dwa warianty tego samego przepisu, pozycję niepubliczną
  i logicznie usuniętą; wynik to 4, po usunięciu przypisania 3: 2;
- typ string/liczbowy agregatu jest normalizowany, a wartości ujemne,
  nieoznaczone lub błędne nie są prezentowane jako poprawny pusty spis;
- błąd zapytania głównego lub agregatu kończy listę błędem, bez częściowej
  odpowiedzi: przypadek brzegowy;
- zapytanie używa agregatu relacji lub jednego zbiorczego odczytu, nigdy
  zapytań zależnych od liczby książek; zachowanie kolejności przy remisie
  `created_at` pozostaje: 6;
- 401/403 pozostają odmową i nie wykonują odczytu danych; publiczne kontrakty
  nie zmieniają się: 7.

Uruchomić `deno test`, `deno lint` i `deno check` dla funkcji `admin` oraz
odpowiednie testy serwisu. Bez Playwright i bez testów E2E.

## Czynności ręczne

1. Lokalnie uruchomić Supabase i funkcję `admin`, utworzyć dane testowe
   obejmujące pustą książkę, okładkę Storage, adres HTTP(S), dwa warianty,
   pozycję niepubliczną i logicznie usuniętą. Sprawdzić odpowiedź
   `GET /functions/v1/admin/cookbooks` jako administrator oraz wynik 0/4.
2. Potwierdzić w logach/zapytaniu, że listowanie korzysta z jednego
   relacyjnego SELECT-u (lub maksymalnie jednego dodatkowego zbiorczego
   SELECT-u), a nie z N+1. Zweryfikować kolejność przy jednakowym
   `created_at`.
3. Powtórzyć żądanie bez sesji oraz z rolą user/premium; oczekiwane są
   dotychczasowe 401/403 i brak danych. Nie wypisywać tokenów ani haseł.
4. Sprawdzić, że `GET /public/cookbooks/{id}` i
   `/public/cookbooks/promoted` zwracają dotychczasowy kontrakt i widoczność.
5. Status każdej ścieżki oznaczyć jako `PASS`, `FAIL`, `NIE_WYKONANO` albo
   `WYMAGA_WERYFIKACJI`; ręczny test wykonuje się po wdrożeniu API razem z
   planem widoku.

## Założenia i rekomendacje

- `recipes_count` jest rekomendowaną nazwą, bo odpowiada istniejącemu
  nazewnictwu liczników w obszarze admina; jego opis w kontrakcie wyjaśnia, że
  liczy przypisania, także niepubliczne i logicznie usunięte.
- `cover_image_path` jest opcjonalny i nie wymaga `cover_recipe_id`; HTTP(S)
  pozostaje bez zmian, a ścieżkę Storage rozwiązuje frontend przez bucket
  `recipe-images`.
- Relacyjny agregat PostgREST jest preferowany dla obecnego endpointu bez
  paginacji. Jeśli lokalny PostgREST ujawni brak relacji lub niezgodny kształt
  wyniku, użyć jednego zbiorczego odczytu relacji, bez migracji i bez zmiany
  kontraktu.
- Problemy agregatu są błędem listy, nie zerem, zgodnie z historyjką; tylko
  brak wierszy relacji oznacza zero.

## Historia zmian wymagań

Brak zmian historyjki PS-148. Plan rozstrzyga wyłącznie otwarte kwestie
techniczne: agregat bez N+1, nazwę `recipes_count` i mapowanie zapisanej
okładki.
