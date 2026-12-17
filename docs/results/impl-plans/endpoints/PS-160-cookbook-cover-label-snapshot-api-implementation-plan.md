# PS-160 — plan implementacji API

## Zakres i decyzja architektoniczna

Rozszerzyć istniejące operacje okładki o snapshot `cover_image_origin` i
`cover_image_origin_locked`, bez nowego endpointu, tabeli ani mechanizmu
uprawnień. Okładka ze zdjęcia zachowuje w momencie udanego ustawienia plik,
pochodzenie i blokadę źródłowego zdjęcia; generator zapisuje
`full_visualization` z blokadą i czyści `cover_recipe_id`. Odczyty przenoszą
pochodzenie tylko razem z istniejącą ścieżką okładki.

## Migracja i atomowość zapisu

- Dodać migrację `supabase/migrations/{timestamp}_ps160_cookbook_cover_label_snapshot.sql`.
- Przebudować `admin_set_cookbook_cover` bez zmiany nazwy ani uprawnień:
  walidacja książki, relacji i kwalifikacji przepisu pozostaje obecna, a
  aktualizacja w tej samej transakcji pobiera z `recipes.image_origin` oraz
  `recipes.image_origin_locked` i zapisuje je do pól okładki. Każde wywołanie,
  także tego samego przepisu, nadpisuje oba pola bieżącym snapshotem.
- Przebudować `admin_set_cookbook_ai_cover`: przy zapisie ustawić
  `cover_image_origin = 'full_visualization'`,
  `cover_image_origin_locked = true` i `cover_recipe_id = null`.
  Podgląd nie wywołuje tej funkcji.
- Zachować `revoke` dla `public`, `anon`, `authenticated`, `grant` wyłącznie
  dla `service_role` oraz test sprawdzający przywileje obu RPC.
- Nie zmieniać `cover_image_path` w przypadku błędu RPC. Serwis po błędzie RPC
  usuwa nowo skopiowany/wgrany plik Storage, tak jak obecnie; po udanym RPC
  usuwa poprzedni plik. Błąd usuwania porządkowego tylko logować.
- W tej samej migracji uzupełnić wyłącznie wiersze z niepustym
  `cover_image_path` i `cover_image_origin is null`:
  - przy niepustym `cover_recipe_id` odczytać bieżące
    `recipes.image_origin` i `recipes.image_origin_locked`; brak wiersza lub
    pusty plik źródła oznacza `significant_modification` i `false`,
  - przy pustym `cover_recipe_id` zapisać `full_visualization` i `true`,
  - przy braku pliku nie zapisywać etykiety,
  - nie nadpisywać wartości już uzupełnionych przez PS-156.
  Migracja ma działać także dla prywatnego, miękko usuniętego lub usuniętego
  ze spisu źródła, o ile rekord i plik zdjęcia nadal istnieją.

## DTO, typy i odczyty

- `shared/contracts/types.ts`: dodać nullable
  `cover_image_origin` oraz `cover_image_origin_locked` do DTO niosących
  okładkę (lock tylko tam, gdzie jest potrzebny administracyjnie), w tym
  publicznej listy książek, promocji, szczegółu publicznego i listy/szczegółu
  admina. Dodać odpowiednie pola do komend/odpowiedzi tylko, jeśli typ
  istniejącej operacji je ujawnia; nie tworzyć osobnego endpointu etykiety.
- `shared/types/database.types.ts` i
  `supabase/functions/_shared/database.types.ts`: odświeżyć typy kolumn
  istniejących tabel po migracji.
- `supabase/functions/public/public.service.ts`: rozszerzyć selekcje,
  wiersze i mapowania dla `/public/cookbooks`,
  `/public/cookbooks/promoted` i `/public/cookbooks/{id}` o pochodzenie
  okładki. Normalizować pustą ścieżkę do `null` i wtedy zwracać
  `cover_image_origin: null`; nie ujawniać blokady w publicznym DTO.
- `supabase/functions/admin/admin.service.ts` i `admin.types.ts`: rozszerzyć
  listę oraz szczegół książki o pochodzenie i blokadę okładki. RPC
  `admin_get_cookbook_with_recipes` ma zwracać `to_jsonb(c)`, więc po migracji
  nowe pola przechodzą bez osobnego selectu; mapper ma je jawnie walidować i
  normalizować. Nie zmieniać `image_origin` miniatur przepisów z PS-159.
- `supabase/functions/admin/admin-cookbook-ai-cover.service.ts`: pozostawić
  istniejący upload/podgląd, a po udanym RPC zwracać dane z nowymi polami.
  Nie pytać o pochodzenie i nie naliczać kredytów.
- `setAdminCookbookCover` ma nadal kopiować lub pobierać zdalny plik przed
  RPC, lecz źródłową klasyfikację ustalać w RPC w chwili blokady wiersza.
  Dzięki temu nie dodaje się drugiego, niespójnego odczytu pochodzenia w
  Edge Function.
- Nie rozszerzać odpowiedzi, które rysują wyłącznie zdjęcia przepisów,
  spisu przepisów ani kolekcji. Tabela `cookbooks` nadal nie jest dostępna
  bezpośrednio dla `anon`/`authenticated`.

## Testy `deno test`

- Migracja/RPC: fotografia, modyfikacja, wizualizacja z blokadą,
  niezablokowana klasyfikacja, puste pochodzenie, ponowne ustawienie tego
  samego przepisu oraz zmiana źródła po wcześniejszym ustawieniu.
- `admin`: udane ustawienie ze zdjęcia zapisuje oba pola, generator zapisuje
  wizualizację z blokadą i czyści źródło, a błąd RPC pozostawia poprzedni plik
  i etykietę; błędny zapis usuwa nowy plik Storage.
- Backfill: tylko niepuste okładki z pustym pochodzeniem, zachowanie danych
  PS-156, źródło prywatne/soft-delete/poza spisem, brak pliku źródła,
  brak `cover_recipe_id`, brak pliku okładki i ponowne uruchomienie.
- `public`: wszystkie trzy odczyty okładek zwracają origin przy obrazie,
  `null` przy pustej ścieżce i nie ujawniają blokady.
- `admin`: lista i szczegół zwracają origin okładki oraz zachowują origin
  miniatur przepisów, w tym dla niepublicznych i usuniętych.
- Nie dodawać testów Playwright/E2E.

## Weryfikacja

`deno test --allow-env --allow-net supabase/functions/admin`

`deno test --allow-env --allow-net supabase/functions/public`

`deno lint supabase/functions`

`deno check supabase/functions/admin/index.ts supabase/functions/public/index.ts`

`npm run lint` oraz `npm run build`.

## Czynności ręczne

- Uruchomić lokalne migracje, API i frontend. Jako administrator ustawić
  okładkę ze zdjęcia fotografii, modyfikacji, wizualizacji z blokadą,
  wizualizacji bez blokady i pustego pochodzenia; sprawdzić w odpowiedzi
  szczegółu admina plik, origin i lock.
- Ustawić ponownie tę samą książkę z tym samym przepisem po zmianie
  klasyfikacji źródła; potwierdzić nowy plik i nową etykietę. Następnie zmienić
  plik lub origin przepisu i potwierdzić, że snapshot okładki się nie zmienia.
- Otworzyć generator, sprawdzić podgląd bez oficjalnej etykiety, anulować i
  potwierdzić niezmienioną okładkę. Zapisać wynik i potwierdzić
  `full_visualization`, blokadę oraz puste `cover_recipe_id`.
- Wymusić błąd zapisu okładki ze zdjęcia i generatora; potwierdzić, że
  poprzedni plik i etykieta pozostają, a tymczasowy plik Storage jest usunięty.
- Uruchomić backfill na danych obejmujących puste pochodzenie, źródło
  prywatne/soft-delete/poza spisem, brak pliku i brak `cover_recipe_id`;
  potwierdzić brak nadpisania origin z PS-156 oraz bezpieczne ponowne
  uruchomienie migracji.
- Jako gość sprawdzić odpowiedzi publicznej listy książek, promocji i
  szczegółu: origin występuje tylko przy niepustym pliku i nie ma pola
  blokady. Jako użytkownik niebędący administratorem potwierdzić brak operacji
  ustawiania i brak bezpośredniego odczytu tabeli.
- Jako administrator sprawdzić listę i szczegół książek, także książkę
  nieopublikowaną i niepromowaną, oraz potwierdzić, że origin miniatur
  przepisów nadal jest niezależny od origin okładki.
- Porównać stan pul kredytów oraz ścieżki plików przed i po odczytach i
  zapisie etykiety; odczyt etykiety nie zużywa kredytów, a tekst nie jest
  dopisywany do pikseli obrazu.
