# PS-139 — plan implementacji API

## Zakres i decyzja

API pozostaje oparte na istniejącym `POST /ai/recipes/draft` oraz
`POST /ai/recipes/web-search-draft`. Nowa logika wyboru źródła należy do
widoku; backend musi jedynie przyjąć opcjonalną wskazówkę tekstową razem ze
źródłem `image`. Bez migracji danych, RPC i zmian RLS.

## Pliki

- `shared/contracts/types.ts` — dodać opcjonalne pole `text`/`hint` dla
  wariantu `source: 'image'` (rekomendowana nazwa: `text`), zachowując
  kompatybilność starego pola `image`.
- `supabase/functions/ai/ai.types.ts` — rozszerzyć `ImageSourceSchema` o
  opcjonalny tekst, limit `MAX_TEXT_LENGTH` i transformację `trim`.
- `supabase/functions/ai/ai.handlers.ts` — przekazać wskazówkę z requestu do
  generatora wyłącznie dla obrazu; istniejące uwierzytelnianie, dedukcja
  kredytu i zwrot kredytu pozostają bez zmian.
- `supabase/functions/ai/ai.service.ts` — rozszerzyć parametry
  `generateRecipeDraft` i prompt obrazu o wskazówkę, bez traktowania jej jako
  źródła tekstowego ani uruchamiania wyszukiwania.
- odpowiadające testy `*.test.ts` — walidacja kontraktu, promptu i autoryzacji.

## Endpointy i zachowanie

### `POST /ai/recipes/draft`

- role: zalogowany `user`, `premium`, `admin`; gość `401`;
- źródło `text`: tekst po `trim`, limit 50 000 znaków;
- źródło `url`: cały wpis musi być poprawnym `http://`/`https://`, limit
  2048 znaków;
- źródło `image`: 1–5 zdjęć, PNG/JPEG/WebP, 10 MB na plik i 15 MB łącznie,
  opcjonalne `text` do 50 000 znaków po `trim`;
- wskazówka jest dołączana do jednego promptu obrazu, także gdy wygląda jak
  URL, polecenie wyszukiwania albo tekst przepisu;
- sukces `200` zwraca dotychczasowe `AiRecipeDraftResponseDto`;
- `400` błędny JSON/request, `401` brak sesji, `403` odmowa roli,
  `402` wyczerpane kredyty, `413` limit obrazu, `422` treść nie jest jednym
  przepisem, `429` limit dostawcy, `500` błąd infrastruktury.

Kredyt `draft` jest pobierany i refundowany dokładnie jak obecnie:
`user`/`premium` zużywają jeden, `admin` nie zużywa. Nie zmieniać walidacji
variantów.

### `POST /ai/recipes/web-search-draft`

Bez zmian kontraktu i wyniku. Dostęp wyłącznie dla `admin`; `user`, `premium`
i gość otrzymują odmowę bez treści wyniku i bez ruchu kredytów. Walidacja
instrukcji pozostaje 3–500 znaków po obcięciu i co najmniej jedna litera.

## Prompt i bezpieczeństwo

W promptach obrazu przekazać wskazówkę jako nieufny materiał pomocniczy:
model ma używać jej do interpretacji zdjęć, ale nie ma ona zmieniać źródła,
widoczności ani uruchamiać narzędzi/wyszukiwania. Pusta po `trim` nie jest
wysyłana. Nie logować treści wskazówki; logować wyłącznie jej długość.

## Testy `deno test`

- scen. 4, 5, 6, 8, 11, 12: dotychczasowa walidacja tekstu, URL, obrazu,
  kredytów, błędów 422 i refundacji;
- scen. 6: obraz z opcjonalną wskazówką w jednym wywołaniu oraz obraz bez
  wskazówki;
- scen. 7, 9, 10: wyszukiwanie admina, zakres instrukcji i odmowa spoza
  admina bez kredytów oraz bez treści;
- scen. 3: brak requestu jest odpowiedzialnością widoku, bez zmiany API.

## Założenia

1. Pole `text` w wariancie obrazu jest rekomendowaną nazwą wskazówki, bo
   zachowuje spójność z istniejącym źródłem tekstowym; nie dodajemy osobnego
   endpointu ani nowego typu kredytu.
2. Limit wskazówki obrazu pozostaje 50 000 znaków, a istniejące komunikaty i
   kody błędów są zachowane.
3. Widoczność prywatna/publiczna i notatka źródła są ustawiane w istniejącym
   stanie draftu/formularzu, nie przez nowy kontrakt API.

## Czynności ręczne

Brak.

## Weryfikacja

`deno test` dla zmienionych testów, `deno lint` i `deno check` dla funkcji AI.
