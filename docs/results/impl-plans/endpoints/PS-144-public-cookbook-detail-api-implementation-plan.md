# PS-144 — plan implementacji API

## Cel i decyzja architektoniczna

Dodać opcjonalnie uwierzytelniony odczyt pojedynczej publicznej książki do
istniejącej funkcji Edge `public`. Endpoint będzie dostępny dla gościa i
każdego konta, użyje klienta `service_role`, a przeglądarka nie będzie czytać
tabel `cookbooks` ani `cookbook_recipes` bezpośrednio.

Rekomendowany endpoint to `GET /public/cookbooks/{id}`. Zwraca jeden wspólny
zestaw danych książki i nadal publicznych wersji, natomiast pola osobiste
(`is_owner`, `in_my_collections`, `is_favorite`) są obliczane wyłącznie, gdy
request zawiera prawidłowe konto.

## Zakres zmian

### Endpoint i kontrakt

- Dodać parametry `CookbookIdParam` w `public.types.ts` z dodatnią liczbą
  całkowitą; błędny identyfikator kończy się `VALIDATION_ERROR`.
- Dodać trasę `GET /public/cookbooks/{id}` w `public.handlers.ts` przed
  trasą `GET /public/cookbooks/promoted`, aby `promoted` nie zostało
  potraktowane jako numer.
- Handler ma pobrać opcjonalnego użytkownika, wywołać serwis z klientem
  `service_role` i zwrócić `200` albo `404` dla książki niespełniającej
  warunków publiczności. Nie ujawniać, czy numer oznacza szkic, książkę
  niepromowaną, brak okładki czy nieistniejący rekord.
- Dodać do `shared/contracts/types.ts`:
  `PublicCookbookDetailDto` z `id`, `title`, `subtitle`, `description`,
  `title_color`, `cover_image_path` oraz `recipes`;
  `PublicCookbookRecipeDto` powinien mieć pola potrzebne przez istniejącą
  publiczną kartę: `id`, `name`, `image_path`, `category`, `author`,
  `variant_name`, `active_variant_count`, `is_termorobot`, `is_grill`,
  `is_air_fryer`, `is_owner`, `in_my_collections`, `is_favorite`.
- `recipes` pozostaje tablicą w kolejności spisu. Pusta tablica jest poprawną
  odpowiedzią; nie dodawać paginacji, filtrowania, wyszukiwania ani sortowania
  po stronie klienta.

### Reguła kwalifikacji książki

W `public.service.ts` dodać `getPublicCookbookById` oraz czyste funkcje
możliwe do testowania bez Supabase:

1. Pobierać z `cookbooks` tylko potrzebne kolumny i wymagać
   `id = requestedId`, `is_published = true`, `is_promoted = true` oraz
   `nullif(btrim(cover_image_path), '') is not null`.
2. Obciąć `cover_image_path` przed zbudowaniem DTO. Nie sprawdzać pliku w
   Storage ani widoczności `cover_recipe_id`; okładka jest zapisaną kopią.
3. Pobrać relacje książki po `cookbook_id`, dołączyć tylko rekordy przepisów
   z `visibility = 'PUBLIC'` i `deleted_at is null`, a następnie wzbogacić
   je o kategorię, autora, flagi wariantów i — dla zalogowanego — dane
   kolekcji/ulubionego.
4. Zachować każdą relację jako osobną kartę, bez grupowania wariantów.
   Sortować `position asc, recipe_id asc`; relacja z tym samym przepisem nie
   powinna wystąpić dwukrotnie dzięki istniejącemu kluczowi głównemu.
5. Dla każdej wersji ustalić `active_variant_count` w jej rodzinie oraz
   `variant_name`; nazwa wariantu będzie renderowana tylko wtedy, gdy rodzina
   ma więcej niż jedną aktywną wersję. Nie filtrować po rodzinie zamiast po
   konkretnym `recipe_id`.
6. Osobiste pola mają być `false`/`[]` dla gościa. Dla konta wykorzystać
   istniejące helpery publicznych list (`getCollectionIdsForRecipe`,
   `getRecipeFlagsMap`) albo ich wspólną, bezpieczną abstrakcję, bez zmiany
   semantyki: „Mój przepis” dotyczy autora konkretnej wersji, a „W moich
   kolekcjach” nie jest pokazywane dla własnego przepisu.

Zapytanie może być zrealizowane jednym RPC `security definer`, jeśli zwykły
odczyt wymagałby wielu joinów i agregacji; preferowany jest istniejący wzorzec
serwisu z ograniczonymi SELECT-ami oraz helperami. Każdy nowy RPC musi mieć
`revoke all` dla `public`, `anon`, `authenticated`, jawny grant wyłącznie dla
`service_role` i kontrolę uprawnień w migracji.

### Walidacja, routing i błędy

- Zachować format `{ code, message, details }` oraz istniejące logowanie
  technicznego kontekstu bez danych osobistych.
- Błąd tabeli książki, spisu, przepisów lub danych osobistych jest błędem
  endpointu; nie zwracać częściowego nagłówka.
- Dla kwalifikującej się książki z pustym spisem zwrócić nagłówek i `recipes:
  []`. Dla niekwalifikującej się książki zwrócić `NOT_FOUND`.
- Dodać `405` dla metod innych niż `GET` przy `/cookbooks/{id}` oraz zachować
  istniejące zachowanie `/cookbooks/promoted`.
- Nie dodawać polityk RLS dla tabel książek ani bezpośredniego odczytu z
  przeglądarki. Nie zmieniać zakresu istniejącego endpointu promowanych
  książek.

## Testy

- Testy czystej kwalifikacji: publikacja, promocja, `null`, pusty i
  whitespace-only cover path, trim ścieżki, brak sprawdzania przepisu
  źródłowego oraz jednolite `NOT_FOUND`.
- Testy mapowania spisu: tylko publiczne i nieusunięte wersje, zachowanie
  każdej wersji, kolejność `position` i `recipe_id`, pusty wynik, dane
  kategorii/autora/obrazu/sprzętu i metadane wariantów.
- Testy kontekstu gościa i konta: identyczny nagłówek oraz lista przepisów,
  osobiste pola wyłączone dla gościa, poprawne serce, właściciel i kolekcje
  dla konta.
- Test handlera i routingu: poprawny numer, `404`, `400`, `405`, kolizja
  `promoted` oraz propagacja błędu bazy.
- Uruchomić `deno test` dla funkcji `public`; nie dodawać testów E2E ani
  Playwright.

## Założenia i rekomendacje

1. Nowy endpoint pozostaje w funkcji `public`, ponieważ ten sam zasób ma
   działać dla gościa i konta oraz korzysta z istniejącego opcjonalnego JWT.
2. `PublicCookbookRecipeDto` jest osobnym DTO zamiast użycia pełnych detali
   przepisu; ogranicza publiczny kontrakt do karty i zapobiega ujawnieniu
   składników, kroków, notatek oraz innych danych.
3. Odpowiedź nie zawiera `cover_recipe_id`, flag książki ani danych panelu,
   bo nie są potrzebne na stronie publicznej.
4. Obraz okładki i obrazów kart są zwracane jako ścieżki; Angular rozwiąże
   adres `http(s)` bez zmian albo użyje publicznego bucketa `recipe-images`.
5. Warianty nie są grupowane w API książki, nawet jeśli publiczny feed grupuje
   listę; książka ma pokazać każdą wersję wskazaną w spisie.
6. Użycie istniejących helperów flag i kolekcji jest preferowane nad
   kopiowaniem ich zapytań; jeśli ich kształt nie pasuje do listy, zostanie
   rozszerzony bez zmiany dotychczasowych endpointów.

## Czynności ręczne

1. Uruchomić lokalne Supabase i zastosować migracje, jeśli implementacja
   wybierze nowy RPC; dla wariantu bez RPC nie jest potrzebna nowa migracja.
2. Wygenerować lub zaktualizować `shared/types/database.types.ts` oraz
   `supabase/functions/_shared/database.types.ts` tylko po zmianie schematu.
3. Uruchomić `supabase functions serve public`.
4. Przygotować dane: kwalifikującą się książkę z okładką, szkic,
   książkę niepromowaną, książkę z pustą/whitespace-only ścieżką, książkę
   z pustym spisem oraz spis zawierający publiczną, prywatną i usuniętą
   wersję, w tym dwie publiczne wersje jednej potrawy.
5. Wykonać anonimowe żądanie
   `GET http://127.0.0.1:54331/functions/v1/public/cookbooks/{id}` i
   sprawdzić status, trim ścieżki, pełny nagłówek, kolejność oraz filtr
   wersji; niekwalifikujące się numery muszą zwrócić „nie znaleziono”.
6. Powtórzyć żądanie z tokenem konta testowego i potwierdzić ten sam
   nagłówek/listę oraz poprawne pola osobiste; nie wypisywać tokenów ani
   haseł.
7. Sprawdzić pusty spis, błędny numer, nieprawidłowy parametr i metodę inną
   niż `GET`; błąd jednej ścieżki obrazu nie powinien zmienić odpowiedzi API.
8. Uruchomić testy `deno test` dla funkcji `public`, a po integracji
   `ng lint` i `ng build`; nie uruchamiać E2E.
