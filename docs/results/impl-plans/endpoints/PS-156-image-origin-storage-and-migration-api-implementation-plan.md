# PS-156 — plan implementacji API

Scenariusze: 1–10. Historyjka nie dodaje endpointu ani nie zmienia odpowiedzi
REST; jest to zmiana schematu, danych istniejących i danych demo.

## Decyzja techniczna

Wprowadzić migrację PostgreSQL uruchamianą po obecnych migracjach książek i
wariantów. Dodać do `public.recipes`:

- `image_origin text null` — `photography`, `significant_modification` albo
  `full_visualization`;
- `image_origin_locked boolean not null default false`;
- `text_origin text null` — obecnie migracja zapisuje `human`, pole pozostaje
  tekstowe, aby pomieścić przyszłe wartości AI;

Do `public.cookbooks` dodać:

- `cover_image_origin text null` — te same trzy wartości obrazu;
- `cover_image_origin_locked boolean not null default false`.

Nazwy kolumn i wartości techniczne są założeniem planu; mapowanie funkcjonalne
jest: fotografia = `photography`, istotna modyfikacja =
`significant_modification`, pełna wizualizacja = `full_visualization`, człowiek
= `human`. Nie dodawać wartości domyślnej pochodzenia tekstu ani obrazu.
Komentarze kolumn opiszą, że `null` oznacza brak pochodzenia.

## Migracja danych

Plik: `supabase/migrations/<timestamp>_ps156_image_origin_storage_and_migration.sql`.

1. Dodać kolumny bez wymuszania wartości na istniejących wierszach.
2. Uzupełnić `recipes.text_origin = 'human'` wyłącznie tam, gdzie jest `null`.
   Obejmuje przepis podstawowy i każdy wariant, rekord prywatny oraz rekord w
   koszu.
3. Uzupełnić `recipes.image_origin = 'significant_modification'` i
   `image_origin_locked = false` wyłącznie dla wiersza, którego
   `btrim(coalesce(image_path, '')) <> ''` i którego pochodzenie obrazu jest
   puste. Bez odczytu Storage.
4. Uzupełnić `cookbooks.cover_image_origin` tylko dla książek z niepustym po
   `btrim` `cover_image_path` i pustym pochodzeniem: `full_visualization` oraz
   blokada `true`, gdy `cover_recipe_id is null`; `significant_modification`
   oraz blokada `false`, gdy `cover_recipe_id is not null`. Samo wskazanie
   przepisu wystarcza, bez sprawdzania jego widoczności, kosza, spisu lub
   zdjęcia.
5. Dla książki bez pliku nie ustawiać pochodzenia i wymusić jedynie
   `cover_image_origin_locked = false` wtedy, gdy pochodzenie okładki jest
   puste. Nie zmieniać ustawionej wartości ani flagi przy ponownej migracji.
6. Aktualizować wyłącznie nowe kolumny. Nie ustawiać `updated_at`, nazwy,
   widoczności ani `deleted_at`; dla aktualizacji `recipes` użyć lokalnego
   `app.recipe_family_sync = 'on'`, aby trigger rodziny nie przywrócił
   `deleted_at` wariantu. Migracja ma być idempotentna.

Nie dodawać RLS, RPC, widoku ani polityki. Odczyt i zapis istniejących danych
pozostają za obecnymi funkcjami z `service_role`; nie zmieniać REST DTO,
walidacji ani kodów błędów.

## Kod i kontrakty

Zaktualizować wygenerowane typy bazy:

- `shared/types/database.types.ts`;
- `supabase/functions/_shared/database.types.ts`.

Regenerować je z lokalnej bazy po migracji, nie edytować ręcznie. Typy nowych
kolumn mają odzwierciedlać `string | null` oraz `boolean`; kontrakty
`shared/contracts/types.ts` i odpowiedzi endpointów pozostają bez zmian.

Sprawdzić istniejące listy kolumn i inserty w:

- `supabase/functions/recipes/recipes.variants.ts` oraz RPC tworzących wariant;
- `supabase/functions/admin/admin.service.ts` i RPC okładki;
- pozostałych funkcjach zapisujących `recipes` lub `cookbooks`.

Nie dopisywać nowych pól do obecnego kopiowania wariantu ani okładki:
domyślne `null`/`false` muszą pozostać zachowane zgodnie ze scenariuszem 8.
Nie zmieniać żadnego endpointu, routera ani DTO.

## Seedy

Zmodyfikować `supabase/seeds/08_seed_recipe_images.sql` i
`supabase/seeds/09_seed_admin_recipes_and_cookbooks.sql`:

- po ustawieniu zdjęć przepisu jawnie ustawić `image_origin =
  'significant_modification'`, `image_origin_locked = false` i
  `text_origin = 'human'` dla wierszy demo ze zdjęciem;
- dla demo przepisów bez zdjęcia ustawić tylko `text_origin = 'human'`;
- dla demo okładek ze `cover_recipe_id` ustawić
  `cover_image_origin = 'significant_modification'` i blokadę `false`;
- dla demo okładek generatora, jeśli seed posiada plik bez
  `cover_recipe_id`, ustawić `full_visualization` i blokadę `true`;
- nie dodawać wartości domyślnej do insertów nowych wierszy.

Operacje seedów mają być idempotentne i nie nadpisywać świadomie zmienionej
etykiety. Jeśli kolejność seeda powoduje, że migracja widzi puste tabele, jawne
wartości ustawia seed po utworzeniu odpowiednich wierszy.

## Testy `deno test`

Nie planować nowego endpointu. Dodać test migracji/integracyjny SQL w istniejącym
mechanizmie testowania bazy albo skrypt weryfikacyjny, obejmujący scenariusze
1–10:

- zdjęcie, prywatność, kosz i brak pliku (także sama spacja);
- trzy reguły okładki;
- ponowne uruchomienie po zmianie oraz po wyczyszczeniu pola;
- nowe inserty i istniejące kopie z pustym pochodzeniem;
- niezmienność `updated_at`, nazwy, widoczności i `deleted_at`;
- brak kolumn kolekcji, brak zmian dostępu i poprawne wartości seedów.

Istniejące testy funkcji `recipes` i `admin` muszą przejść bez zmiany
kontraktów. Nie dodawać testów Playwright.

## Weryfikacja

`supabase db reset` (migracje + seedy), `supabase migration list --local`,
`deno check` zmienionych funkcji, `deno test` właściwych pakietów oraz
`npm run lint` i `npm run build`. Sprawdzić diff wygenerowanych typów.

## Czynności ręczne

1. W środowisku docelowym wykonać migrację zgodnie z procedurą wdrożeniową
   Supabase po wykonaniu kopii/backup’u bazy.
2. Po migracji uruchomić zapytania kontrolne dla liczby pustych pochodzeń,
   liczby etykiet zdjęć i reguł okładek; potwierdzić, że `updated_at` i
   `deleted_at` wariantów nie zmieniły się.
3. Nie jest wymagana konfiguracja sekretów, Storage, Jira ani nowa konfiguracja
   zewnętrzna.
