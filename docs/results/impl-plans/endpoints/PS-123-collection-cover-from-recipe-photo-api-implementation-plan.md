# PS-123 — Plan implementacji API: okładka kolekcji ze zdjęcia przepisu

## Cel i zakres

Trwałe wskazanie przepisu jako okładki własnej kolekcji. Odczyt okładki nie
zależy od limitu 500 kart; zdjęcie jest aktualnym `image_path` wskazanego
przepisu i jest pokazywane tylko, gdy przepis spełnia warunki R2 historyjki.

## Pliki do zmiany lub dodania

- `supabase/migrations/{timestamp}_ps123_collection_cover.sql` — kolumna,
  indeks/klucz obcy i komentarz.
- `supabase/functions/collections/collections.types.ts` — DTO i komenda.
- `supabase/functions/collections/collections.handlers.ts` — walidacja i
  routing zapisu.
- `supabase/functions/collections/collections.service.ts` — odczyt, walidacja
  biznesowa i zapis wskazania.
- `shared/contracts/types.ts` oraz wygenerowane typy bazy — kontrakt klienta.
- `supabase/functions/collections/collections.service.test.ts` i testy
  handlera, jeśli istnieją w aktualnym układzie — przypadki 1–11.
- `src/app/core/services/collections-api.service.ts` tylko po stronie
  kontraktu wywołania; szczegóły widoku są w planie widoków.

## Model danych i migracja

1. Dodać do `public.collections` nullable `cover_recipe_id bigint`,
   referencję do `public.recipes(id)` z `on delete set null` oraz komentarz.
   Brak wartości oznacza kolekcję bez wskazania. Istniejące i nowe kolekcje
   pozostają bez okładki.
2. Dodać indeks na `(cover_recipe_id)` tylko jeśli analiza planu zapytań
   potwierdzi potrzebę; nie dodawać go mechanicznie dla pojedynczej kolumny
   referencyjnej.
3. RLS tabel kolekcji pozostaje wyłączone zgodnie z historyjką. Serwis zawsze
   sprawdza `collections.user_id = userId`.
4. Nie dodawać RPC: pojedynczy zapis kolumny nie wymaga transakcji wielotabelowej.
   Nie dotyczy `security definer`, więc nie ma `revoke/grant`.

## Kontrakt DTO

Rozszerzyć `CollectionListItemDto` i `CollectionDetailDto` o:

```ts
cover: {
    recipe_id: number;
    image_path: string;
} | null;
```

`cover` jest `null`, gdy brak wskazania albo wskazany przepis nie może być
odczytany/pokazany. Wskazanie nie jest wtedy kasowane. Do DTO odczytowego
dołączyć `cover_recipe_id` tylko wewnętrznie, jeśli ułatwi walidację; nie
eksponować go jako osobnego pola kontraktu.

Dodać komendę:

```ts
SetCollectionCoverCommand { recipe_id: number }
```

Odpowiedź zapisu to aktualny `CollectionListItemDto` z `cover`.

## Endpointy

### Istniejące odczyty

- `GET /functions/v1/collections`
  - JWT: wymagany; role `user`, `premium`, `admin`.
  - Zwraca listę z `cover`.
  - Serwis pobiera wskazany przepis przez bezpieczne zapytanie po
    `cover_recipe_id`, filtruje `deleted_at is null`, własny lub `PUBLIC`,
    niepusty `image_path`; brak spełnienia warunków daje `cover: null`.
- `GET /functions/v1/collections/{id}`
  - Te same role i własność.
  - Zwraca `cover` niezależnie od `limit` i listy `recipes`.
- `GET /functions/v1/collections/{id}/recipes`
  - Bez zmiany kontraktu i semantyki; okładka nie zależy od tej odpowiedzi.

### Nowy zapis

- `PUT /functions/v1/collections/{id}/cover`
  - JWT wymagany; właściciel kolekcji z uzupełnionym profilem, role `user`,
    `premium`, `admin`.
  - Body: `{ "recipe_id": positive integer }`, schemat Zod `.strict()`.
  - Serwer sprawdza kolejno: kolekcja istnieje i należy do użytkownika,
    przepis istnieje i nie jest usunięty, należy do kolekcji, ma niepustą po
    obcięciu białych znaków ścieżkę, a użytkownik może go odczytać (własny lub
    cudzy `PUBLIC`). Nie ufa wskazaniu reprezentanta przesłanemu przez klienta.
  - Zapisuje `cover_recipe_id = recipe_id`; ponowienie tego samego zapisu jest
    idempotentne i zwraca bieżący DTO.
  - `200` z aktualną kolekcją i `cover`. Nie wymaga potwierdzenia ani osobnej
    operacji usuwania okładki.

## Kody błędów

- `200` — odczyt lub udany zapis.
- `400` — nieprawidłowy JSON, brak pola, dodatkowe pole, niepoprawne ID.
- `401` — brak lub wygasły JWT; bez zmiany danych.
- `403` — brak profilu albo brak uprawnienia właściciela/roli.
- `404` — kolekcja nie istnieje, jest cudza lub przepis nie istnieje/nie jest
  dostępny; dla kolekcji użyć komunikatu „Nie znaleziono kolekcji. Być może
  została usunięta.”
- `409` — nieużywany dla tego idempotentnego wskazania.
- `422` — nieużywany; walidacja wejścia pozostaje `400`.
- `500` — błąd bazy lub nieoczekiwany błąd odczytu/zapisu.
- `201`, `204` — nieużywane.

## Walidacja, autoryzacja i aktualność

- Rozszerzyć stałe selectów o `cover_recipe_id`; odczyt okładki wykonać bez
  zależności od pobranych kart, także gdy karta wskazanego przepisu jest poza
  limitem 500 lub została zgrupowana.
- Przy grupowaniu nie przeliczać wskazania: zapisuje się ID wariantu, którego
  obraz był widoczny na karcie. Późniejsza zmiana wariantu domyślnego nie
  zmienia `cover_recipe_id`.
- Podmiana pliku przepisu zmienia wynik odczytu bez zapisu okładki.
- Usunięcie z kolekcji, soft delete, utrata widoczności lub pusty `image_path`
  wygasza wyłącznie prezentację; kolumna pozostaje.
- Usunięcie kolekcji usuwa wskazanie razem z rekordem; przepisy pozostają.
- Błąd pobrania obrazu jest obsługiwany w UI; API zwraca ścieżkę, gdy rekord
  spełnia warunki odczytu.

## Testy jednostkowe `deno test`

Rozszerzyć testy serwisu/handlera o:

- 1, 6 — zapis nowej i zamiana istniejącej okładki, idempotencja, niezależność
  dwóch kolekcji.
- 2, 3, 7, 8, 11 — DTO z aktualnym zdjęciem, brak `cover` przy niedostępności,
  podmianie pliku, limicie 500 oraz życie kolekcji.
- 4, 5 — odrzucenie braku zdjęcia i zapis ID reprezentanta karty.
- 9 — brak zapisu przy błędzie, 401 bez mutacji danych.
- 10 — role, właściciel, profil, przepis własny/publiczny, spoza kolekcji,
  usunięty i nieodczytywalny.

Sprawdzić również walidację body, własność kolekcji, komunikaty 404 oraz
mapowanie błędów bazy.

## Komendy weryfikacji

```text
deno test --allow-env --allow-net supabase/functions/collections
deno lint supabase/functions/collections
deno check supabase/functions/collections/index.ts
```

Po migracji zaktualizować typy bazy i uruchomić `ng lint`/`ng build` razem z
weryfikacją widoków.

## Założenia

- Preferowany jest osobny endpoint `PUT .../{id}/cover`, aby nie mieszać
  wskazania przepisu z edycją nazwy/opisu i zachować idempotencję.
- `cover` zwraca ścieżkę bucketa, a frontend tworzy publiczny URL tak jak dla
  kart przepisów.
- Brak możliwości pokazania zdjęcia nie czyści wskazania.
- Wymagania profilu i role są egzekwowane tak jak w istniejących akcjach
  kolekcji; administrator nie omija sprawdzenia własności kolekcji.

## Czynności ręczne

Brak. Migracja, aktualizacja typów, sekrety, konfiguracja zewnętrznych usług i
weryfikacja są wykonywane w repozytorium lub przez istniejące automatyzacje.
