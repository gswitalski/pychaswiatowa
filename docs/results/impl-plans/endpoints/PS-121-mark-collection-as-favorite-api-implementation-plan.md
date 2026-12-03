# PS-121 — plan implementacji API: oznaczenie kolekcji jako ulubionej

## Zakres i założenia

Plan obejmuje trwałą flagę `is_favorite` w `collections`, jej odczyt na liście
i szczegółach oraz zapis wyłącznie dla właściciela. Nie obejmuje strony głównej,
filtra, sidebara ani innych miejsc wymienionych jako poza zakresem.

Założenia:
1. Użyty zostanie istniejący Edge Function `collections`, a nie nowa funkcja.
2. Zapis będzie realizowany przez `PUT /collections/{id}/favorite` z body
   `{ "is_favorite": boolean }`; odpowiedź zwróci pełny stan kolekcji w DTO
   listy. Idempotentne ustawienie tej samej wartości zakończy się sukcesem.
3. `is_favorite` będzie `NOT NULL DEFAULT false`, więc istniejące i nowe rekordy
   otrzymają stan nieulubiony bez osobnej migracji danych.
4. Sortowanie listy pozostaje po `name ASC`; API nie dodaje sortowania po fladze.
5. Właściciel będzie sprawdzany w serwisie przez `user_id`; cudza i nieistniejąca
   kolekcja zwróci `NOT_FOUND` i istniejący komunikat domenowy.
6. Obecne migracje i wygenerowane typy wskazują faktycznie włączone RLS dla
   `collections`, mimo opisu historyjki o pozostawieniu reguł wyłączonych.
   Plan nie zmienia polityk: operacja korzysta z istniejących reguł własności oraz
   dodatkowego sprawdzenia właściciela w serwisie.
7. Nie będzie RPC ani `security definer`, bo pojedynczy update przez chroniony
   Edge Function nie wymaga transakcji wielotabelowej.
8. Rola `user`, `premium` i `admin` nie daje dostępu do cudzych kolekcji; wystarczy
   istniejące uwierzytelnienie i kontrola właściciela.

## Pliki do zmiany lub dodania

- `supabase/migrations/<timestamp>_ps121_collection_favorite.sql` — kolumna,
  wartość domyślna i komentarz.
- `supabase/functions/collections/collections.types.ts` — `is_favorite` w DTO
  oraz `SetCollectionFavoriteCommand`.
- `supabase/functions/collections/collections.handlers.ts` — schema Zod,
  handler i routing PUT.
- `supabase/functions/collections/collections.service.ts` — odczyt flagi,
  utworzenie z `false` oraz idempotentny update właściciela.
- `shared/contracts/types.ts` i wygenerowane
  `shared/types/database.types.ts` — wspólny DTO i typ tabeli.
- `supabase/functions/collections/collections.service.test.ts` lub nowy test
  zasobu — testy `deno test` dla odczytu, zapisu i własności.

## Kontrakt API

### Istniejące odczyty

- `GET /collections`, rola: zalogowany użytkownik z uzupełnionym profilem.
- `GET /collections/{id}`, rola: jak wyżej, tylko właściciel.
- Oba DTO zawierają `id`, `name`, `description` oraz `is_favorite`.
- `GET /collections/{id}/recipes` nie musi zwracać flagi, bo sidebar jest poza
  zakresem; jego zachowanie i sortowanie pozostają bez zmian.

### Nowy zapis

- `PUT /collections/{id}/favorite`
- Body: `{ is_favorite: boolean }`; brak, `null`, liczba, tekst lub dodatkowe
  nieobsługiwane kształty powinny zostać odrzucone zgodnie z konwencją Zod.
- `200 OK`: `{ id, name, description, is_favorite }`.
- Serwis najpierw filtruje po `id` i `user_id`, następnie aktualizuje tylko
  `is_favorite` i zwraca rekord. Nie zmienia nazwy, opisu ani relacji z
  przepisami.

### Walidacja, role i błędy

- `400 VALIDATION_ERROR`: niepoprawne ID lub body.
- `401 UNAUTHORIZED`: brak albo wygasły JWT, obsługiwane przez
  `getAuthenticatedContext`.
- `404 NOT_FOUND`: cudza/nieistniejąca kolekcja; komunikat pozostaje zgodny z
  istniejącym odczytem kolekcji.
- `500 INTERNAL_ERROR`: błąd bazy lub nieoczekiwany błąd.
- `201`, `402`, `403`, `409` i `422` nie są używane dla tego zapisu; nie ma limitu
  ulubionych ani konfliktu przy ponownym ustawieniu tej samej wartości.

## Migracja, RLS i dane

1. Dodać `is_favorite boolean NOT NULL DEFAULT false` do `public.collections`.
   Migracja musi objąć istniejące rekordy wartością `false` i dodać komentarz
   kolumny.
2. Nie dodawać unikalności, indeksu ani limitu liczby ulubionych.
3. Nie zmieniać polityk RLS, `user_id`, usuwania kolekcji ani kaskady
   `recipe_collections`; usunięcie rekordu usuwa flagę razem z nim.
4. Zaktualizować typy bazy po migracji. Zmiany w `COLLECTION_SELECT_COLUMNS`
   powinny automatycznie propagować flagę do obu odczytów.

## Testy jednostkowe i weryfikacja

`deno test supabase/functions/collections/collections.service.test.ts`
oraz testy handlera/routera, jeśli zostaną wydzielone. Przypadki muszą pokryć:

- scenariusze 1–3: odczyt listy i szczegółu, włączenie/wyłączenie, wiele
  kolekcji bez wzajemnego wpływu;
- scenariusz 4: utworzenie daje `false`, aktualizacja nazwy/opisu zachowuje flagę;
- scenariusz 5: usunięcie nie wymaga dodatkowego mechanizmu i nie narusza
  przepisów;
- scenariusz 6–7: odczyt nie zmienia sortowania, a endpoint nie wpływa na
  wyszukiwarkę, sidebar ani dialog;
- scenariusz 8: błąd update jest mapowany na `INTERNAL_ERROR`;
- scenariusz 9: brak JWT daje `401`;
- scenariusze 10–11: cudzy rekord daje `404`, a zalogowane role mogą zmieniać
  własny rekord;
- scenariusz 12: ponowny GET zwraca zapisany stan;
- scenariusz 13: ustawienie tej samej wartości jest idempotentne;
- scenariusz 14: flaga kolekcji nie dotyka `user_recipe_flags`.

Weryfikacja:

```text
deno fmt --check supabase/functions/collections shared/contracts
deno lint supabase/functions/collections
deno check supabase/functions/collections/index.ts
npm run test:run -- --runInBand
npm run lint
npm run build
```

Komendy frontendowe są kontrolą integracyjną po implementacji; testy jednostkowe
API pozostają testami `deno test`. Nie planuje się E2E.

## Czynności ręczne

1. Uruchomić migrację `PS-121` na lokalnej bazie Supabase i sprawdzić, że
   istniejące kolekcje mają `is_favorite = false`.
2. Wygenerować typy bazy dla środowiska docelowego i zweryfikować diff
   `shared/types/database.types.ts`.
3. Przed wdrożeniem produkcyjnym wykonać migrację w kontrolowanym oknie
   wdrożeniowym i sprawdzić stan kolumny oraz istniejących polityk RLS.
4. Nie są wymagane nowe sekrety, zmienne środowiskowe, webhooki ani konfiguracja
   zewnętrznej usługi.
