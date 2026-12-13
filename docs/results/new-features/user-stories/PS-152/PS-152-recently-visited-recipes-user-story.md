# PS-152: Ostatnio odwiedzane przepisy

Źródło: [PS-152 — „Ostatnio odwiedzane przepisy”](https://gswitalski.atlassian.net/browse/PS-152).

Slug: `recently-visited-recipes`.

## Cel

Jako zalogowany użytkownik chcę widzieć na stronie głównej portalu (`/`) sekcję z ośmioma przepisami: czterema, które ostatnio odwiedziłem, oraz czterema, które odwiedzam najczęściej, aby szybko wracać do przepisów, z których korzystam.

## Zakres

W zakresie:

- Nowa sekcja na stronie głównej portalu (`LandingPageComponent`, trasa `/`), widoczna tylko dla zalogowanych, w układzie głównym z paskiem bocznym (`MainLayoutComponent`).
- Dwie listy po maksymalnie 4 karty: „ostatnio odwiedzone” i „najczęściej odwiedzane”, bez powtórzeń między listami.
- Karta reprezentuje przepis jako grupę wariantów (nie osobny wariant).
- Nowy odczyt historii wejść zalogowanego użytkownika przez Edge Function (frontend nie czyta tabel ani RPC).
- Stany sekcji: dane, ładowanie, błąd z ponowieniem, brak historii (sekcja ukryta).
- Naprawa zgodności z PS-150: opcjonalny parametr zapytania `record_visit=false` pomija zapis wejścia dla edycji i normalizacji adresu (domyślnie zapis bez zmian).

Poza zakresem:

- Inna zmiana modelu zapisu wejść (PS-150), backfill wejść sprzed PS-150 (także nadmiarowych wpisów z edycji/normalizacji), wejścia gości.
- Osobny ekran historii, czyszczenie historii, ręczne przypinanie i ukrywanie pozycji.
- Zmiany na `/dashboard` (sekcja „Ostatnio dodane przepisy” zostaje bez zmian) oraz widok gościa strony głównej.
- Okno czasowe dla „najczęstszych” (liczy się cała historia).

## Zależności i stan obecny

Zweryfikowane w kodzie:

- Strona główna `/` to jeden komponent `LandingPageComponent`: dla zalogowanych w `MainLayoutComponent` (grupa tras z `authenticatedMatchGuard`), dla gości w `PublicLayoutComponent`. Kolejność dziś: hero, wyszukiwarka, ulubione kolekcje (`pych-favorite-collections-section`, tylko zalogowani, tylko gdy są ulubione), promowane książki kucharskie, „Wypróbuj”, „Najnowsze przepisy”, promo Premium (dla gościa i roli `user`).
- „Najnowsze przepisy” na stronie głównej to **lista publiczna** (`GET` publicznych przepisów, `created_at.desc`, 16 pozycji), dla wszystkich tak samo. To nie jest „Ostatnio dodane przepisy” z `/dashboard` (własne przepisy użytkownika, 8 pozycji, `recent-recipes-list`). Strona główna nie ma sekcji „ostatnio dodane”.
- Sekcje strony głównej ładują się osobno (osobne subskrypcje, bez `forkJoin`); błąd jednej nie blokuje pozostałych. Sekcja ulubionych kolekcji ładuje się tylko po sprawdzeniu `isAuthenticated()`.
- Tabela `recipe_detail_visits` (PS-150): `recipe_id` (wariant, który się wyświetlił), `visitor_user_id` (`uuid`, `on delete set null`), `visitor_kind` (`user` | `guest`), `visited_at`. Indeks `(visitor_user_id, visited_at desc)`. RLS włączone, `revoke` dla `anon`/`authenticated`, `select`/`insert` tylko dla `service_role`. Odczyt dziś tylko przez RPC `admin_get_recipe_detail_visits` (administrator, jedna grupa wariantów).
- Zapis wejść: `recordRecipeDetailVisit` (best-effort, klient `service_role`), wołany z `GET /recipes/{id}` i `GET /explore/recipes/{id}` po udanym odczycie; zapisuje `result.id` (wyświetlony wariant). Każde udane pokazanie = nowy wpis (PS-150, kryterium 2).
- Przepisy są grupowane w rodziny wariantów (`recipes.recipe_family_id`, `is_default`, `sort_order`, `variant_name`, soft delete `deleted_at`). RLS `recipes` (PS-116): `authenticated` czyta nieusunięty własny albo `PUBLIC`; widoczność `PRIVATE`/`SHARED` dotyczy dziś tylko właściciela.
- `pych-recipe-card`: `routeType="private"` → `/recipes/:id-:slug`, `"public"` → `/explore/recipes/:id-:slug`; przy `active_variant_count ≥ 2` link dodaje `?variant={id}`. DTO list przepisów mają `is_owner`, `variant_name`, `active_variant_count`.
- Brak jakiegokolwiek odczytu historii wejść dla zwykłego użytkownika — potrzebny nowy endpoint. Tabela jest niedostępna dla roli `authenticated`, więc odczyt wymaga klienta `service_role` i **ręcznego** filtrowania po `user.id` z JWT oraz po dostępie do przepisu (RLS nie zadziała).

## Kryteria akceptacji (Given–When–Then)

1. **Sekcja z dwoma listami.** *Given* zalogowany użytkownik ma w historii co najmniej 8 różnych przepisów, *When* otwiera stronę główną `/`, *Then* widzi sekcję z 8 kartami: 4 „ostatnio odwiedzone” (najnowsze wejście pierwsze), a po nich 4 „najczęściej odwiedzane”. Sekcja jest po wyszukiwarce i przed sekcją ulubionych kolekcji.
2. **Tylko dla zalogowanych.** *Given* gość otwiera `/`, *When* strona się wczytuje, *Then* sekcji nie ma, żądanie o historię nie jest wysyłane, a reszta strony wygląda jak dotąd. Zmiany dla gości nie ma.
3. **Karta = przepis, nie wariant.** *Given* użytkownik wchodził na kilka wariantów jednego przepisu, *When* sekcja się wyświetla, *Then* przepis ma jedną kartę w całej sekcji, a liczba jego wejść to suma wejść wszystkich wariantów. Karta otwiera ostatnio oglądany wariant tego przepisu. Gdy ten wariant został usunięty albo nie jest już dostępny, karta otwiera domyślny dostępny wariant przepisu.
4. **Bez duplikatów.** *Given* przepis jest w „ostatnich 4” i jednocześnie należy do najczęściej odwiedzanych, *When* sekcja się wyświetla, *Then* pojawia się tylko w „ostatnich”, a w „najczęstszych” wskakuje kolejny najczęściej odwiedzany przepis spoza „ostatnich”. Sekcja zawiera do 8 różnych kart, o ile historia na tyle pozwala.
5. **Kolejność.** *Given* wiele wejść, *When* ustalana jest kolejność, *Then* „ostatnie” są sortowane po dacie ostatniego wejścia malejąco (remis: większy identyfikator wejścia pierwszy). „Najczęstsze” są sortowane po liczbie wejść malejąco, remis rozstrzyga późniejsze ostatnie wejście, a potem identyfikator przepisu (stabilnie). Liczy się cała historia, bez okna czasowego.
6. **Mniej danych niż 8.** *Given* historia obejmuje mniej niż 8 różnych dostępnych przepisów, *When* otwiera `/`, *Then* widzi tyle kart, ile jest (np. 3 „ostatnie”, 0 „najczęstszych”). Pusta lista (np. brak „najczęstszych”) nie pokazuje własnego nagłówka ani pustej ramki.
7. **Brak historii.** *Given* użytkownik nie ma żadnego dostępnego wejścia (nowe konto, wejścia tylko na niedostępne przepisy), *When* otwiera `/`, *Then* sekcja nie jest pokazana w ogóle, bez pustego stanu i bez komunikatu; reszta strony bez zmian.
8. **Tylko dostępne przepisy.** *Given* przepis z historii został usunięty (soft delete), przestał być publiczny, a użytkownik nie jest jego właścicielem, *When* sekcja się wyświetla, *Then* przepis jest pominięty i nie zajmuje miejsca (zastępuje go kolejny z historii). Własny przepis użytkownika (także prywatny i udostępniony linkiem) jest widoczny, dopóki nie jest usunięty.
9. **Tylko własne wejścia.** *Given* inni użytkownicy i goście wchodzili na przepisy, *When* sekcja się wyświetla, *Then* uwzględnia wyłącznie wejścia tego użytkownika (`visitor_kind = user`, jego `id` z JWT). Użytkownik nie może odczytać cudzej historii (identyfikator użytkownika nie pochodzi z parametrów żądania).
10. **Przejście z karty.** *Given* sekcja jest widoczna, *When* użytkownik kliknie kartę własnego przepisu, *Then* otwiera się ekran szczegółów w książce (`/recipes/:id-:slug`); karta cudzego przepisu publicznego otwiera odkrywanie (`/explore/recipes/:id-:slug`). Przy przepisie z co najmniej 2 wariantami link niesie wybrany wariant (`?variant=`). Wejście z karty jest zwykłym udanym pokazaniem szczegółów (nowy wpis PS-150).
11. **Aktualność.** *Given* użytkownik obejrzał szczegóły przepisu, *When* wróci na `/`, *Then* ten przepis jest na pierwszym miejscu „ostatnich”, a liczniki wejść uwzględniają nowe wejście (odczyt bez pamięci podręcznej).
12. **Błąd sekcji.** *Given* odczyt historii się nie powiódł, *When* strona główna się wczytuje, *Then* w miejscu sekcji jest krótki komunikat z przyciskiem „Spróbuj ponownie” (wzorzec innych sekcji strony głównej), reszta strony działa normalnie. Ponowienie odświeża tylko tę sekcję; błąd nie wygląda jak brak historii.
13. **Ochrona endpointu.** *Given* żądanie bez ważnego JWT, *When* wywołuje odczyt historii, *Then* dostaje odmowę (401) i żadnych danych. Odpowiedź nie zawiera danych innych osób ani danych niedostępnych przepisów.
14. **Bez regresji.** *Given* zmiana jest wdrożona, *When* użytkownik korzysta z `/dashboard`, strony szczegółów i zapisu wejść, *Then* ich zachowanie jest takie jak przed zmianą (poza kryterium 15).
15. **Edycja i normalizacja nie zapisują wejścia.** *Given* użytkownik otwiera edycję przepisu albo stary adres `/recipes/:id` (`/explore/recipes/:id`), *When* ekran pobiera przepis, *Then* wywołanie niesie `record_visit=false` i nie powstaje wpis wejścia; ekran szczegółów (także po przekierowaniu) zapisuje jedno wejście jak dotąd, a żądanie bez parametru zapisuje wejście jak dotąd.

## Przypadki brzegowe

- Wejścia sprzed PS-150 nie istnieją (brak backfillu); nowy użytkownik widzi sekcję dopiero po pierwszych wejściach.
- Wpisy z `visitor_user_id = null` (konto usunięte) i wpisy gości nigdy nie trafiają do sekcji.
- Przepis, w którym użytkownik był tylko na usuniętym wariancie, a inne warianty są aktywne: karta zostaje, otwiera domyślny dostępny wariant. Cała grupa usunięta albo niedostępna: karta znika.
- Edycja i normalizacja adresu nie zapisują wejścia (kryterium 15); odświeżenie szczegółów liczy się jak w PS-150. Wpisy z edycji/normalizacji sprzed poprawki zostają w historii.
- Bardzo długa historia: agregacja całej historii nie może wydłużać strony głównej ponad inne sekcje; zapytanie ograniczone do jednego użytkownika (indeks `visitor_user_id, visited_at`). Szczegóły wydajności ustala plan.
- Zmiana nazwy lub zdjęcia przepisu: karta zawsze pokazuje aktualne dane, nie z chwili wejścia.
- Dwie karty o tej samej nazwie (różne przepisy) są dopuszczalne; rozróżnia je zdjęcie i identyfikator.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Jedna karta na przepis (grupę wariantów); wejścia wszystkich wariantów się sumują; karta otwiera ostatnio oglądany wariant.
2. Bez duplikatów między listami: przepis z „ostatnich 4” jest pomijany w „najczęstszych”, wskakuje kolejny najczęstszy.
3. „Najczęstsze” liczone z całej historii (bez okna czasowego).
4. Miejsce: strona główna portalu `/` (`LandingPageComponent`), nie `/dashboard`; tam nie ma sekcji „ostatnio dodane”.

Runda 2: nie przeprowadzono (zakres rozstrzygnięty).

Założenia analityka:

- Sekcja jest widoczna tylko dla zalogowanych (`authenticatedMatchGuard` / `isAuthenticated()`), umieszczona w `.container` po wyszukiwarce, nad `pych-favorite-collections-section`. Ładuje się niezależnie od pozostałych sekcji, na wzór ulubionych kolekcji.
- Liczą się wyłącznie wejścia zalogowanego (`visitor_kind = user`) z JWT; admin i premium jak zwykły użytkownik.
- Widoczne są tylko przepisy, do których użytkownik ma teraz dostęp: własne (każda widoczność) albo `PUBLIC`, nieusunięte. Dostęp sprawdza kod endpointu, bo odczyt idzie klientem `service_role` (RLS nie działa).
- Brak historii: sekcja ukryta (nie pusty stan), żeby nie zaśmiecać strony głównej. Podczas ładowania sekcja nie jest pokazywana (bez szkieletu); skutkiem jest przesunięcie treści poniżej w chwili, gdy dane dotrą. Błąd jest widoczny (komunikat + „Spróbuj ponownie”).
- UI: jedna sekcja z jednym nagłówkiem „Ostatnio odwiedzone”, bez podnagłówków. Karty ostatnich i najczęstszych są w jednej siatce (najpierw ostatnie, potem najczęstsze), jak „Najnowsze przepisy” (4 / 3 / 2 / 1 kolumna wg szerokości).
- Karta przez `pych-recipe-card`; `routeType` = `private` dla `is_owner = true`, inaczej `public`. Zasady wariantów jak w innych kartach (`activeVariantCount`, `?variant=`). Karta pokazuje aktualne dane wariantu, który otwiera.
- Kontrakt: nowy endpoint `GET` w istniejącej funkcji (nazwę i ścieżkę wybiera plan API; unikać kolizji z `GET /recipes/{id}`), zwraca dwie listy (`recent`, `frequent`) po maks. 4 pozycje, z danymi potrzebnymi do karty (id wariantu, nazwa, `image_path`, kategoria, flagi, `variant_name`, `active_variant_count`, `is_owner`, `visibility`); `Cache-Control: no-store`; rozmiar fixed 4+4, bez parametrów paginacji. Typy w `shared/contracts/types.ts`.
- Grupowanie po `recipes.recipe_family_id`; przepis bez rodziny (stare dane) traktowany jako własna grupa.
- Brak nowej tabeli; zapis wejść zmienia się tylko o opt-out z kryterium 15; ewentualna migracja tylko, jeśli plan uzna RPC lub indeks za konieczne (z regułami `security definer`: `revoke`/`grant` i kontrola `has_function_privilege`).

## Otwarte kwestie

- **Wejścia z edycji i normalizacji adresu — rozstrzygnięte w planach (etap `plany`).** `GET /recipes/{id}` (i `GET /explore/recipes/{id}`) zapisywał wejście także dla formularza edycji i normalizacji starego adresu, wbrew PS-150 (przepis wskakiwał na początek „ostatnich”, wejście starym adresem liczyło się podwójnie). Tania, bezpieczna poprawka: opt-out `record_visit=false` (kryterium 15). Wcześniejsze nadmiarowe wpisy zostają.
- Wydajność agregacji całej historii — do oceny w planie API (pomiar, bez nowego indeksu na starcie).

Brak innych otwartych kwestii produktowych.

## Definition of Done

- Kryteria 1–15 spełnione. Przejście w przeglądarce (`cursor-ide-browser`) na `/`: zwykły użytkownik z historią (8 kart, kolejność, brak duplikatów, wariant, przejście z karty), użytkownik bez historii (sekcja ukryta), błąd odczytu z ponowieniem, gość (brak sekcji i brak zmian), układ 1280 i 375 px.
- Testy Vitest: komponent sekcji (jedna siatka, ukrycie przy braku danych, błąd i ponowienie, `routeType` wg `is_owner`), `LandingPageComponent` (sekcja tylko dla zalogowanych, niezależne ładowanie), serwis wywołujący nowy endpoint.
- `deno test`: agregacja i kolejność (ostatnie, najczęstsze, remisy), sumowanie wariantów, deduplikacja, pomijanie niedostępnych/usuniętych, tylko własne wejścia użytkownika, odmowa bez JWT.
- `npm run lint`, `npm run build` oraz lint i sprawdzenie typów zmienionych funkcji Deno bez błędów. Bez testów Playwright.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| 2026-12-13 | plany | Dodano kryterium 15 i opt-out `record_visit=false` (edycja, normalizacja adresu); otwarta kwestia PS-150 rozstrzygnięta | Plan uznał poprawkę za tanią i bezpieczną; bez niej sekcja wypychałaby przepisy po samej edycji |
| 2026-12-13 | weryfikacja | Jeden nagłówek „Ostatnio odwiedzone”, bez podnagłówków; obie listy w jednej siatce | Użytkownik przy bramce: sekcja ma wyglądać jak jedna całość |
