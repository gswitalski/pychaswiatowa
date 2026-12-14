# PS-154: Katalog opublikowanych książek kucharskich

Źródło: [PS-154 — „Strona Książki kucharskie”](https://gswitalski.atlassian.net/browse/PS-154).

Slug: `published-cookbooks-catalog`.

## Cel

Jako odwiedzający portal chcę z menu głównego otworzyć stronę ze wszystkimi opublikowanymi książkami kucharskimi przygotowanymi przez administratora, aby przeglądać je takimi samymi kartami jak na stronie głównej.

## Zakres

W zakresie:

- Nowa pozycja „Książki kucharskie” w menu głównym (`MAIN_NAVIGATION_ITEMS`) i w dolnym pasku nawigacji na wąskim ekranie, po „Odkrywaj przepisy”.
- Publiczna trasa `/cookbooks` (gość i zalogowany), lista kart wszystkich opublikowanych książek.
- Kolejność: najpierw promowane, potem pozostałe; w każdej grupie od najnowszej.
- Karta wizualnie taka jak karta książki na stronie głównej, także bez zdjęcia okładki (zastępcze tło).
- Wejście w kartę otwiera istniejący ekran `/cookbooks/:id` także dla książki opublikowanej, która nie jest promowana i nie ma okładki.
- Stany: lista, pusta, ładowanie, błąd z ponowieniem.

Poza zakresem:

- Wyszukiwanie, sortowanie wybierane przez użytkownika i paginacja.
- Zmiana sekcji promowanych książek na stronie głównej (nadal tylko promowane z okładką, limit i losowanie bez zmian).
- Tworzenie, edycja i publikacja książek (zostaje w panelu administratora).

## Zależności i stan obecny

Zweryfikowane w kodzie:

- Menu główne to `MAIN_NAVIGATION_ITEMS` w `src/app/shared/models/ui.models.ts`: „Odkrywaj przepisy” (`/explore`), „Moja Pycha”, „Zakupy”. Używa go nagłówek publiczny i pasek zalogowanego. Dolny pasek (`bottom-navigation-bar`) ma te same trzy cele na wąskim ekranie.
- Strona główna pokazuje promowane książki przez `GET /public/cookbooks/promoted`: tylko `is_published` i `is_promoted`, tylko z niepustą okładką, do 8 pozycji (przy większej liczbie losowo). Karta to link `/cookbooks/:id` z tytułem, podtytułem, kolorem tytułu i zdjęciem albo zastępczym tłem.
- `GET /public/cookbooks/{id}` zwraca szczegóły tylko gdy książka jest opublikowana, promowana i ma okładkę. Tabela `cookbooks` nie ma soft delete; nieopublikowana jest niewidoczna publicznie. RLS: `anon` i `authenticated` nie czytają tabeli; odczyt idzie przez Edge Function i `service_role`.
- Trasa `/cookbooks/:id` jest i w układzie publicznym, i w układzie zalogowanego. Listy wszystkich opublikowanych książek nie ma.

## Kryteria akceptacji (Given–When–Then)

1. **Pozycja menu.** *Given* gość albo zalogowany użytkownik, *When* patrzy na menu główne, *Then* widzi „Książki kucharskie” zaraz po „Odkrywaj przepisy”. Na wąskim ekranie ta sama pozycja jest w dolnym pasku. Pozostałe pozycje zostają.
2. **Lista dla każdego.** *Given* są opublikowane książki, *When* gość albo zalogowany otwiera `/cookbooks` bez logowania, *Then* widzi karty wszystkich opublikowanych książek. Nieopublikowane nie występują. Rola (gość, użytkownik, premium, administrator) nie zmienia listy.
3. **Kolejność.** *Given* są książki promowane i niepromowane, *When* lista się wyświetla, *Then* najpierw są promowane, potem reszta. W każdej grupie nowsza (`created_at`) jest przed starszą; przy tym samym czasie wyższy `id` jest pierwszy. Kolejność jest stabilna (bez losowania).
4. **Ta sama karta.** *Given* książka ma tytuł, podtytuł, kolor tytułu i okładkę, *When* widać ją na `/cookbooks`, *Then* karta wygląda jak karta książki na stronie głównej i prowadzi do `/cookbooks/{id}`.
5. **Bez okładki.** *Given* opublikowana książka nie ma zdjęcia okładki, *When* lista się wyświetla, *Then* karta jest na liście z zastępczym tłem (ikona), a wejście otwiera szczegóły tej książki.
6. **Szczegóły niepromowanej.** *Given* książka jest opublikowana i nie jest promowana, *When* użytkownik otwiera `/cookbooks/{id}` z karty albo adresu, *Then* widzi ten sam ekran szczegółów co dla promowanej. Nieopublikowana albo nieistniejąca dalej daje brak strony.
7. **Pusto.** *Given* nie ma żadnej opublikowanej książki, *When* otwiera `/cookbooks`, *Then* widzi krótki komunikat, że nie ma książek, bez kart-zaślepek.
8. **Błąd.** *Given* odczyt listy się nie powiódł, *When* strona się wczytuje, *Then* jest komunikat i „Spróbuj ponownie”. Ponowienie odświeża listę. Podczas ładowania widać, że trwa pobieranie, a poprzednia treść nie mruga na pusto po ponowieniu.
9. **Strona główna bez zmian.** *Given* zmiana jest wdrożona, *When* ktoś otwiera `/`, *Then* sekcja promowanych książek działa jak dotąd (tylko promowane z okładką, limit 8).

## Przypadki brzegowe

- Książka promowana bez okładki jest na `/cookbooks` (kryterium 5), ale nadal nie wchodzi do sekcji strony głównej.
- Pusta okładka (same białe znaki) jest traktowana jak brak okładki.
- Jedna odpowiedź zawiera wszystkie opublikowane książki; brak parametrów strony, sortowania i wyszukiwania.
- Wejście na `/cookbooks` nie wymaga JWT. Endpoint szczegółów po złagodzeniu warunku promocji nadal nie ujawnia nieopublikowanych książek ani przepisów, których dziś nie pokazuje.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Strona jest publiczna: widzi ją gość i każdy zalogowany.
2. Na liście są wszystkie opublikowane książki, także bez okładki; karta bez zdjęcia ma zastępcze tło.

Runda 2: nie przeprowadzono (odpowiedzi nie zostawiły sprzeczności).

Założenia analityka:

- Etykieta pozycji to „Książki kucharskie”, trasa listy to `/cookbooks`, miejsce w menu: zaraz po „Odkrywaj przepisy”, także w dolnym pasku.
- Układ listy to siatka kart (nie pozioma karuzela ze strony głównej), bo strona pokazuje cały katalog.
- Kolejność wewnątrz grupy: `created_at` malejąco, remis `id` malejąco.
- Nowy odczyt `GET /public/cookbooks` (ścieżka bez kolizji z `/cookbooks/promoted` i `/cookbooks/{id}`) zwraca `id`, `title`, `subtitle`, `title_color`, `cover_image_path` (puste, gdy brak okładki) oraz dane potrzebne do kolejności. Typy w `shared/contracts/types.ts`. Frontend nie czyta tabeli.
- `GET /public/cookbooks/{id}` przestaje wymagać `is_promoted` i niepustej okładki; nadal wymaga `is_published`. Ekran szczegółów pokazuje zastępczą okładkę, gdy zdjęcia nie ma.
- Sekcja promowana na `/` i jej endpoint zostają bez zmian.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Ewentualny górny limit liczby książek w jednej odpowiedzi (gdy katalog urośnie) rozstrzyga plan API; paginacji w tej historyjce nie ma.

## Definition of Done

- Kryteria 1–9 spełnione. Przejście w przeglądarce: gość na `/cookbooks` (kolejność, karta bez okładki, wejście w szczegóły, puste i błąd), ta sama lista po zalogowaniu, menu na 1280 i 375 px, strona główna bez zmian w sekcji promowanej.
- Testy Vitest: pozycja menu, strona listy (kolejność grup, zastępcza okładka, pusto, błąd i ponowienie), serwis wołający nowy endpoint.
- `deno test`: kwalifikacja opublikowanych (z okładką i bez, bez nieopublikowanych), kolejność, brak kolizji tras, szczegóły książki opublikowanej niepromowanej i odmowa dla nieopublikowanej.
- `npm run lint`, `npm run build` oraz sprawdzenie typów i testy Deno zmienionych funkcji bez błędów. Bez testów Playwright.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| 2026-12-14 | historyjka | Utworzenie historyjki | Wejście z Jiry PS-154 |
