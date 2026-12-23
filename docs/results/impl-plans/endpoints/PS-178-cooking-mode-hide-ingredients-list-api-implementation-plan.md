# PS-178 — plan implementacji API

## Zakres i decyzja architektoniczna

Pominięty / brak zmian API: historyjka zmienia wyłącznie lokalny stan widoku
trybu „Gotuj”. Flaga schowania panelu jest przechowywana w `localStorage`
bieżącej przeglądarki, nie na koncie i nie w bazie. Nie powstaje nowy zasób,
endpoint, operacja zapisu ani odczyt backendowy.

## Istniejące pliki i kontrakty bez zmian

- `supabase/functions/recipes/recipes.handlers.ts` — pozostawić istniejący
  `GET /recipes/{id}` i kontrolę dostępu.
- `supabase/functions/explore/explore.handlers.ts` — pozostawić istniejący
  `GET /explore/recipes/{id}` dla publicznego przepisu i dostępnych
  użytkowników.
- Serwisy szczegółów i `shared/contracts/types.ts` — nadal używać istniejącego
  `RecipeDetailDto`, w tym `ingredients` aktywnego wariantu.
- Tryb zachowuje `record_visit=false`, wariant, trasy i rozstrzyganie dostępu
  z PS-171/PS-172.

Nie dodawać migracji, RLS, RPC, Edge Function, DTO, kontraktu, sekretu,
walidacji backendowej ani zmian ról JWT. `localStorage` nie jest synchronizowany
z kontem, przepisem, wariantem ani urządzeniem.

## Endpointy, role i zachowanie

- `GET /recipes/{id}?variant={variant}&record_visit=false` pozostaje używany
  przez trasę prywatną dla `user`, `premium` i `admin`.
- `GET /explore/recipes/{id}?variant={variant}&record_visit=false` pozostaje
  używany przez trasę explore dla gościa oraz zalogowanych z dostępem.
- Odpowiedź nadal dostarcza składniki bieżącego wariantu; ukrywanie nie filtruje
  ani nie modyfikuje odpowiedzi.
- Błędy, pusty stan, dostęp do publicznego przepisu i dostęp właściciela
  pozostają obsługiwane jak w PS-171. Flaga przeglądarki nie jest kasowana po
  błędzie, wylogowaniu ani zmianie przepisu.

## Pokrycie GWT i testy

Warstwa API nie wymaga nowych testów Deno, zmian kontraktów ani migracji.
Testy widoku powinny potwierdzić, że funkcja nie dodaje wywołań API i nadal
wywołuje właściwy istniejący endpoint z `record_visit=false` oraz wariantem.
`npm run lint` i `npm run build` są weryfikacją regresyjną razem z odpowiednią
specyfikacją Vitest; `deno test` nie jest wymagany, ponieważ funkcje Deno się
nie zmieniają.

## Czynności ręczne

1. Brak zmian backendowych, migracji produkcyjnych, sekretów i konfiguracji
   usług zewnętrznych.
2. Po implementacji potwierdzić w narzędziach deweloperskich, że oba konteksty
   nadal wykonują wyłącznie istniejący GET z `record_visit=false`, zachowują
   `variant`, a lista pochodzi z aktywnego wariantu.
3. Ręcznie sprawdzić publiczny przepis jako gość, przepis dostępny po
   zalogowaniu oraz odmowę dla niedostępnego/usuniętego przepisu; w każdym
   przypadku ustawienie flagi nie powinno zmieniać autoryzacji ani odpowiedzi.
   Oznaczyć status `PASS`, `FAIL`, `NIE_WYKONANO` albo
   `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Brak osobnego endpointu panelu; źródłem składników pozostaje istniejący
  `RecipeDetailDto`.
- Flaga jest stanem UI całej przeglądarki i nie należy do wariantu, przepisu
  ani użytkownika.
- Pusty stan `ingredients` można ukrywać i pokazywać tak samo jak pełną listę.
- API pozostaje niezmienione także po ewentualnym wdrożeniu PS-176.

## Historia zmian wymagań

Brak zmian historyjki PS-178.
