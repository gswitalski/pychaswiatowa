# PS-145 — plan implementacji API

## Zakres i decyzje

- Rozszerzyć istniejącą funkcję Edge `admin`; każdy handler wymaga
  `requireAdminContext`, a rola pochodzi wyłącznie z JWT
  `app_metadata.app_role`.
- Zmienić `POST /admin/cookbooks`, aby komenda wymagała wyłącznie `title`.
  Serwer zapisuje `description` i `subtitle` jako puste, obie flagi jako
  `false`, a `title_color` pozostawia jako `#FFFFFF`; autor i czas powstają
  tak jak obecnie.
- Zastąpić dotychczasową pełną aktualizację komendą pojedynczego pola:
  `PATCH /admin/cookbooks/:id/field` z jednym z pól `title`, `subtitle` albo
  `description`. Flagi pozostają w istniejącym, niezależnym
  `PATCH /admin/cookbooks/:id/flags`.
- Każdy zapis pola aktualizuje tylko wskazaną kolumnę i zwraca
  `AdminCookbookDto`; nie zmienia flag, koloru, okładki, spisu, autora ani
  czasu utworzenia. Ostatnia zakończona operacja wygrywa.
- Używać klienta `service_role`; nie otwierać tabel `cookbooks` ani
  `cookbook_recipes` dla `anon`/`authenticated` i nie dodawać zapisu z
  frontendu poza Edge Function.
- Nie dodawać migracji: istniejący indeks
  `cookbooks_title_ci_unique_idx` na `lower(btrim(title))` zapewnia
  unikalność tytułu, a istniejące ograniczenia długości pozostają źródłem
  integralności bazy.

## Pliki

### Modyfikowane

- `supabase/functions/admin/admin.handlers.ts` — routing nowej komendy pola,
  zmiana handlera tworzenia i usunięcie/wycofanie pełnej komendy aktualizacji.
- `supabase/functions/admin/admin.service.ts` — insert tylko z tytułem oraz
  atomowy update jednej kolumny z mapowaniem konfliktu i braku książki.
- `supabase/functions/admin/admin.types.ts` — schemat tworzenia tytułem,
  schemat pola z dozwolonymi nazwami i walidacją wartości.
- `shared/contracts/types.ts` — komenda i odpowiedź zapisu pojedynczego pola
  oraz uproszczona komenda tworzenia.
- `src/app/core/services/admin-api.service.ts` — metody tworzenia tytułem i
  zapisu pola; istniejąca metoda flag pozostaje osobna.

### Testy

- `supabase/functions/admin/admin-cookbooks.types.test.ts` — walidacja
  tytułu, pola, trimowania i limitów.
- `supabase/functions/admin/admin-cookbooks.service.test.ts` — insert
  domyślnych wartości, update jednej kolumny, konflikt, `404` i brak
  naruszenia pozostałych kolumn.
- `supabase/functions/admin/admin-cookbooks.handlers.test.ts` — routing,
  role, kody odpowiedzi i odrzucenie nieznanych pól lub wielu pól.

## Kontrakt

```text
POST /functions/v1/admin/cookbooks
Authorization: Bearer <JWT admin>
Content-Type: application/json
{ "title": string }
```

- Body jest `.strict()`. Po obcięciu brzegów tytuł ma 1–100 znaków.
- `201`: `{ "data": AdminCookbookDto }`.
- `400`: pusty, za długi, niepoprawny JSON albo dodatkowe pola.
- `401`: brak lub wygasła sesja; `403`: brak roli `admin`.
- `409`: `Książka o tym tytule już istnieje.`; `500`: błąd zapisu.

```text
PATCH /functions/v1/admin/cookbooks/{id}/field
Authorization: Bearer <JWT admin>
Content-Type: application/json
{ "field": "title" | "subtitle" | "description", "value": string }
```

- Identyfikator musi być dodatnią bezpieczną liczbą całkowitą.
- Body jest `.strict()` i zawiera dokładnie jedno pole domenowe. `value` jest
  trimowane na brzegach; tytuł ma 1–100 znaków, podtytuł 0–150, opis 0–500.
  Białe znaki w podtytule i opisie zapisują pusty tekst.
- `200`: `{ "data": AdminCookbookDto }`, z aktualnym pełnym DTO listy.
- `400`: nieznane pole, brak pola, niepoprawny typ, pusty tytuł lub limit.
- `401`, `403`, `404` oraz `409` mają wspólny format błędów; `409` używa
  komunikatu `Książka o tym tytule już istnieje.`, a pozostały błąd zapisu
  `Nie udało się zapisać książki.`.

## Implementacja, walidacja i bezpieczeństwo

1. Dopasować `/cookbooks/:id/field` przed ogólną ścieżką szczegółów i zwrócić
   `Allow: PATCH, OPTIONS` dla innych metod. Zachować istniejące GET
   szczegółów, endpoint flag, koloru, okładki i spisu.
2. Wydzielić schematy Zod: tworzenie wymaga tylko `title`; pole używa
   unii `field` i `value`, ale serwis mapuje nazwę wyłącznie na stałą listę
   kolumn. Nie przyjmować `is_published`, `is_promoted`, `title_color`,
   `cover_image_path`, audytu ani nieznanych kluczy.
3. W serwisie wykonać update z jednym kluczem obiektu, `.eq("id", id)` i
   `.select(ADMIN_COOKBOOK_SELECT).single()`. Mapować `23505` na `409`,
   `PGRST116` na `404`, a inne błędy na `500`; nie robić odczytu i zapisu
   osobno.
4. Zachować istniejący endpoint flag jako osobną operację aktualizującą jedną
   flagę. Nie zmieniać RLS kont użytkowników i nie wprowadzać RPC.
5. Przy usuwaniu dotychczasowej pełnej komendy aktualizacji zaktualizować
   wyłącznie zależne kontrakty, serwis frontendowy i testy; nie usuwać
   działających endpointów PS-130–144 poza zastępowanym kontraktem.

## Testy `deno test`

- Scenariusze 1–2: tworzenie samym tytułem, wartości domyślne, `201`,
  walidacja pustego/za długiego tytułu, konflikt i brak drugiego zapisu.
- Scenariusze 3–4: listowanie i szczegóły pozostają dostępne; update pola
  zwraca pełny DTO, nie zmieniając pozostałych kolumn i audytu.
- Scenariusze 5–6: każdy z trzech pól, trim brzegów, białe znaki jako puste
  dla podtytułu/opisu, limity, pusty tytuł, własny tytuł i konflikt
  niezależnie od wielkości liter.
- Scenariusz 7: update pola oraz flagi/koloru są niezależnymi żądaniami i
  nie nadpisują się w warstwie serwisu.
- Scenariusze 8–10: routing, `401`, `403`, `404`, niepoprawne ID, metody
  niedozwolone, błędy bazy oraz zachowanie istniejącej widoczności publicznej.
- Regresja PS-130–144: istniejące endpointy admina, kaskada spisu, RLS i
  endpointy publiczne działają bez zmian.

## Weryfikacja

```powershell
deno test --allow-env --allow-net supabase/functions/admin/*cookbook*.test.ts
deno check supabase/functions/admin/index.ts
deno lint supabase/functions/admin
ng lint
ng build
```

## Czynności ręczne

1. Uruchomić lokalną funkcję `admin` i z kontem administratora utworzyć
   książkę samym tytułem; potwierdzić puste pola tekstowe, wyłączone flagi,
   `#FFFFFF` i odpowiedź `201`.
2. Wywołać zapis tytułu, podtytułu i opisu osobnymi żądaniami; potwierdzić,
   że każde żądanie zmienia tylko wskazaną kolumnę oraz zwraca `200`.
3. Sprawdzić pusty/za długi tekst, konflikt tytułu, własny tytuł,
   różnicę wielkości liter, wygasłą sesję i konto bez roli `admin`.
4. Potwierdzić, że równoległy zapis pola i flagi nie kasuje zmian drugiej
   operacji oraz że bezpośredni dostęp kont użytkowników do tabel pozostaje
   odebrany.
