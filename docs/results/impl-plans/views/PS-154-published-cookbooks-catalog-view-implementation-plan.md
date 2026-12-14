# PS-154 — plan implementacji widoków

Scenariusze: 1, 2, 4, 5, 7, 8 oraz pokazanie kolejności z 3. API: plan endpointów
(DTO `PublicCookbookCardDto`, pusta okładka na szczegółach).

## Routing

W obu drzewach `app.routes.ts` (układ zalogowany i publiczny), przed
`cookbooks/:id`:

- `path: 'cookbooks'` ładuje `PublishedCookbooksPageComponent`
  (`pych-published-cookbooks-page`), lazy.

## Menu (scenariusz 1)

- `MAIN_NAVIGATION_ITEMS`: po „Odkrywaj przepisy” pozycja „Książki kucharskie”,
  trasa `/cookbooks`, `ariaLabel`, `matchingRoutes: ['/cookbooks']`.
  Szczegóły `/cookbooks/:id` też podświetlają tę pozycję.
- Dolny pasek: nowy element `id: 'cookbooks'`, ta sama etykieta, ikona
  `menu_book`, `path: '/cookbooks'`, `isPrivate: false`, miejsce po „Odkrywaj”.

## Strona listy

Katalog `src/app/pages/cookbooks/`. Standalone, OnPush, sygnały.

- `PublicCookbookService.getPublishedCookbooks()` woła
  `GET public/cookbooks` i zwraca `PublicCookbookCardDto[]`.
- Stany: ładowanie (poprzednie karty zostają przy ponowieniu, opacity na
  kontenerze), błąd z „Spróbuj ponownie”, pusto: „Nie ma jeszcze opublikowanych
  książek.”, dane: siatka.
- Siatka responsywna (4 / 3 / 2 / 1). Nie karuzela.

## Karta (scenariusze 4 i 5)

Wydzielić `pych-public-cookbook-card` ze znacznika karty w
`promoted-cookbooks-section` (link `/cookbooks/:id`, tytuł, podtytuł, kolor,
zdjęcie albo zastępcze tło z ikoną). Sekcja strony głównej używa tego samego
komponentu i nadal dostaje tylko promowane z okładką (scenariusz 9, bez zmiany
zachowania karuzeli). Karta katalogu przyjmuje `cover_image_path: string | null`.

## Szczegóły

`public-cookbook-detail-page` już liczy URL okładki jako null przy pustej
ścieżce. Upewnić się, że pusty `cover_image_path` z API pokazuje to samo
zastępcze tło co karta, bez błędu. Logika przepisów bez zmian.

## Testy Vitest

- Menu i dolny pasek: pozycja i kolejność (1).
- Strona: kolejność z odpowiedzi API, karta bez okładki, pusto, błąd i
  ponowienie, link do szczegółów (2, 3, 4, 5, 7, 8).
- Serwis: wywołanie `public/cookbooks`.
- Istniejące testy sekcji promowanej i szczegółów zostają zielone; dopisać
  pustą okładkę na szczegółach, jeśli szablon jej nie pokrywa (5, 6, 9).

## Weryfikacja

`npm run lint`, `npm run test:run`, `npm run build`. Przeglądarka: gość na
`/cookbooks` (kolejność, karta bez okładki, szczegóły), ten sam widok po
zalogowaniu, menu 1280 i 375, strona główna bez zmiany sekcji promowanej.
