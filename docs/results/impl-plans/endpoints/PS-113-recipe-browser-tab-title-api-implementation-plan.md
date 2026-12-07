# PS-113 — plan implementacji API

## Cel i zakres

PS-113 nie wymaga zmian backendu. Tytuł karty przeglądarki jest stanem
frontendowym wynikającym z danych, które oba istniejące endpointy szczegółu
już zwracają. Nie dodawać endpointu, parametru, pola DTO, migracji, RPC ani
zmian RLS.

Zakres API ogranicza się do potwierdzenia, że implementacja frontendowa
korzysta z istniejących odpowiedzi:

- `GET /recipes/{id}` dla szczegółu właściciela,
- `GET /explore/recipes/{id}` dla szczegółu publicznego,
- `RecipeDetailDto.name` jako źródło nazwy dania,
- istniejących statusów błędów i stanu odpowiedzi.

Plan pokrywa kontraktowe aspekty GWT 1–9 przez brak zmian API i nie obejmuje
żadnych operacji zapisu danych.

## Etapy i pliki

1. **Weryfikacja istniejącego kontraktu**
   - potwierdzić, że `RecipeDetailDto.name` może być `null` i że frontend
     traktuje wartość po `trim` jako nazwę tytułu;
   - nie zmieniać `variant_name`, `active_variant_count`,
     `variant_resolution` ani danych wariantu;
   - nie zmieniać obsługi `400`, `403`, `404` i błędów transportowych.
2. **Granica odpowiedzialności**
   - nie implementować logiki tytułu w Edge Functions ani serwisach API;
   - nie doklejać marki, `variant_name` ani `pageTitle` do odpowiedzi API;
   - pozostawić dotychczasowe zachowanie odpowiedzi podczas przełączania
     wariantu, w tym zachowanie poprzedniego przepisu w stanie strony;
   - frontend przy błędzie lub pustej nazwie sam ustawia markę zgodnie z R1–R4.
3. **Testy i regresja**
   - nie dodawać testów `deno test`, ponieważ brak zmian funkcji;
   - testy Vitest umieścić po stronie stron szczegółów/serwisu tytułu i
     sprawdzić, że istniejące DTO są wystarczające;
   - nie uruchamiać ani nie planować E2E;
   - po implementacji uruchomić `ng lint` i `ng build` oraz właściwe testy
     Vitest frontendowe.

## Zmiany w API i kontraktach

| Obszar | Zmiana |
|---|---|
| Edge Functions `recipes`, `explore` | Brak |
| `shared/contracts/types.ts` | Brak |
| Migracje i widoki SQL | Brak |
| RLS i uprawnienia | Brak |
| Parametry żądań | Brak |
| Odpowiedzi błędów | Brak |

## Założenia

- `recipe.name` jest jedynym źródłem tytułu karty; nie używać do tego
  `pageTitle`, `variant_name` ani tekstu z nagłówka.
- Ewentualna spacja lub białe znaki w nazwie są normalizowane wyłącznie
  w frontendzie przez `trim`; API zachowuje wartość źródłową.
- Dwa endpointy zachowują obecne różnice dostępu i statusów. Gość,
  właściciel i administrator otrzymują tytuł z tej samej wartości DTO,
  jeśli odpowiedź jest dostępna.
- Brak odpowiedzi, błąd HTTP, pusta nazwa i opuszczenie strony nie wymagają
  specjalnego fallbacku API; wszystkie prowadzą do marki po stronie widoku.
- Nie zmieniać manifestu PWA, ponieważ jego `name` i `short_name` są poza
  zakresem historyjki.

## Czynności ręczne

1. Uruchomić aplikację lokalnie z działającymi endpointami
   `/recipes/{id}` i `/explore/recipes/{id}`. Potwierdzić w narzędziach
   deweloperskich, że oba zwracają istniejące pole `name`, bez dodatkowych
   zmian kontraktu.
2. Otworzyć szczegół właściciela oraz szczegół publiczny dla przepisu
   z nazwą zawierającą białe znaki na końcach. Potwierdzić, że odpowiedź API
   pozostaje niezmieniona, a karta po stronie UI używa nazwy po `trim`.
3. Wykonać przełączenie wariantu i potwierdzić, że żądanie oraz odpowiedź
   zachowują dotychczasowy kontrakt, a tytuł nie dopisuje `variant_name`.
4. Wymusić odpowiedzi `400`, `403` lub `404` oraz przypadek pustego/null
   `name`. Potwierdzić brak nowych komunikatów lub pól API i powrót karty
   do „PychaŚwiatowa”.
5. Przejść ze szczegółu na listę, formularz edycji i inną stronę. Potwierdzić,
   że nie jest wykonywane żadne dodatkowe żądanie API tylko po to, aby
   ustawić tytuł, a karta wraca do marki.
6. Sprawdzić `public/manifest.webmanifest`: `name` i `short_name` nadal
   wynoszą „Pychaswiatowa”. Nie zmieniać ich w ramach PS-113.
7. Zapisać wynik weryfikacji jako `PASS`, `FAIL`, `NIE_WYKONANO` albo
   `WYMAGA_WERYFIKACJI`. Nie wdrażać zdalnie.

## Definition of Done

- Brak zmian w Edge Functions, DTO, migracjach i RLS.
- Istniejące testy backendowe pozostają niezmienione.
- Frontendowe testy tytułu potwierdzają wykorzystanie istniejącego kontraktu.
- `ng lint` i `ng build` przechodzą po implementacji widoków.
