# PS-154 — plan implementacji API

Scenariusze: 2, 3, 5, 6, 9. Widoki pokrywają 1, 4, 7, 8 oraz prezentację 2–5.

## Decyzja

Odczyt w istniejącej funkcji `public`, klient `service_role`. Bez migracji i RPC:
tabela `cookbooks` już ma `is_published`, `is_promoted`, `created_at`, okładkę.
`anon` i `authenticated` nadal nie czytają tabeli.

## Endpointy

1. `GET /public/cookbooks` — gość i każdy JWT, pula taka sama. Odpowiedź
   `{ data: PublicCookbookCardDto[] }`. DTO: `id`, `title`, `subtitle`,
   `title_color`, `cover_image_path` (`string | null`). Bez `is_promoted`
   w JSON (kolejność ustala serwer). `Cache-Control` jak przy innych
   publicznych odczytach książek. Pusta lista to 200.
2. `GET /public/cookbooks/{id}` — ta sama rola co dziś. Przestaje wymagać
   promocji i niepustej okładki. Nadal 404, gdy brak albo `is_published = false`.
   `cover_image_path` w `PublicCookbookDetailDto` zostaje `string`; brak
   okładki to `""`.

Trasa listy w `public.handlers.ts` przed `/cookbooks/{id}` i obok
`/cookbooks/promoted` (dokładne `subPath === '/cookbooks'`). Inna metoda: 405
z `Allow: GET, OPTIONS`. `GET /public/cookbooks/promoted` bez zmian (scenariusz 9).

## Selekcja listy

Czysta funkcja w `public.service.ts`, testowana bez Supabase:

- Wejście: opublikowane wiersze (`is_published = true`), kolumny
  `id, title, subtitle, title_color, cover_image_path, created_at, is_promoted`.
- Okładka po `trim()`; pusta albo null → `cover_image_path: null`.
- Sortowanie: `is_promoted` najpierw, potem `created_at` malejąco, remis `id`
  malejąco. Bez losowania i bez limitu (katalog tworzy administrator).
- Błąd odczytu: 500, komunikat jak przy promowanych, bez częściowych danych.

## Szczegóły

`qualifyPublicCookbook` i zapytanie `getPublicCookbookById` zdejmują warunek
`is_promoted` oraz odrzucenie pustej okładki. Przepisy w książce bez zmian
(nadal tylko publiczne, nieusunięte). Brak JWT nie jest błędem.

Kody: 200, 404 (szczegóły), 405, 500. Bez 401 na tych odczytach.

## Testy (`deno test`)

- Lista: tylko opublikowane; z okładką i bez (trim); promowane przed resztą;
  `created_at` i remis `id`; brak losowania (scenariusze 2, 3, 5).
- Trasa `GET /cookbooks` nie zderza się z `/cookbooks/promoted` ani z id.
- Szczegóły: opublikowana niepromowana 200; bez okładki `""`; nieopublikowana
  i brak rekordu 404 (scenariusz 6). Istniejące testy promocji strony głównej
  zostają zielone (scenariusz 9).

## Weryfikacja

`deno test --allow-all --unstable --node-modules-dir=none supabase/functions/public`

## Czynności ręczne

brak
