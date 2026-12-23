# PS-172 — plan implementacji API

## Zakres i decyzja architektoniczna

Nie dotyczy: historyjka rozszerza istniejący ekran trybu „Gotuj” o prezentację
`ingredients`. Nie wprowadza nowego zasobu, operacji zapisu ani odczytu
backendowego. Widok użyje tego samego DTO wariantu, które już zwracają
istniejące endpointy szczegółów.

## Istniejące pliki i kontrakty bez zmian

- `supabase/functions/recipes/recipes.handlers.ts` — `GET /recipes/{id}` dla
  zalogowanego użytkownika; zachować obsługę `variant` i kontroli dostępu.
- `supabase/functions/explore/explore.handlers.ts` — `GET /explore/recipes/{id}`
  dla gościa oraz zalogowanych; zachować dostęp do publicznego przepisu i
  rozstrzyganie wariantu.
- `supabase/functions/recipes/recipes.service.ts` oraz
  `supabase/functions/explore/explore.service.ts` — istniejące mapowanie
  `RecipeDetailDto`, w tym `ingredients` jako lista nagłówków i pozycji.
- `shared/contracts/types.ts` — użyć istniejącego `RecipeDetailDto`,
  `RecipeContent` i `RecipeContentItem`; nie dodawać DTO trybu.
- `supabase/functions/_shared/recipe-visits.ts` — tryb nadal wysyła
  `record_visit=false`.

Nie dodawać migracji, RLS, RPC, Edge Function, walidacji, zmian ról JWT ani
nowych kodów błędów.

## Endpointy, role i zachowanie

- `GET /recipes/{id}?variant={variant}&record_visit=false` — role `user`,
  `premium` i `admin`, własny lub publiczny przepis.
- `GET /explore/recipes/{id}?variant={variant}&record_visit=false` — gość
  dla `PUBLIC`, a także zalogowany właściciel lub użytkownik z dostępem.
- Odpowiedź `200` musi zawierać `ingredients` aktywnego wariantu; widok
  wyświetla ją bez przeliczania, normalizacji i modyfikacji.
- Nagłówki (`type: 'header'`) i pozycje (`type: 'item'`) pozostają w kolejności
  zwróconej przez API. Pusta tablica jest poprawnym stanem i nie wymaga
  specjalnego endpointu.
- Błędy `400`, `401`, `403`, `404` i `500` pozostają obsługiwane tak jak w
  PS-171; lista składników pojawia się dopiero po udanym odczycie.

## Pokrycie GWT i testy

Warstwa API nie wymaga nowych testów Deno ani zmian kontraktów. Istniejące
testy endpointów zabezpieczają role, warianty i `record_visit=false`.

- Kryteria 1–7: testy komponentu sprawdzą użycie `ingredients` z odpowiedzi
  wybranego endpointu, w tym nagłówków, pustej listy i właściwego wariantu.
- Zmiana szerokości, stan rozwinięcia i kolejność sekcji są logiką Angulara,
  bez zmian API.
- Weryfikacja regresyjna: odpowiednie testy Vitest, `npm run lint` i
  `npm run build`; `deno test` tylko regresyjnie, jeśli przebieg obejmie
  funkcje `recipes` i `explore`.

## Czynności ręczne

1. Brak zmian backendowych, migracji produkcyjnych, sekretów i konfiguracji
   usług zewnętrznych.
2. Po implementacji potwierdzić w narzędziach deweloperskich, że oba konteksty
   wywołują istniejący GET z `record_visit=false`, zachowują `variant`, a
   odpowiedź zawiera składniki aktywnego wariantu.
3. Ręcznie sprawdzić publiczny przepis jako gość, prywatny przepis właściciela
   oraz odmowę dla niedostępnego/usuniętego przepisu. Statusy: `PASS`, `FAIL`,
   `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Brak osobnego endpointu panelu składników; używany jest istniejący
  `RecipeDetailDto`.
- Surowe `ingredients` wariantu są źródłem prawdy; nie używać danych
  znormalizowanych listy zakupów.
- Pusty stan oznacza wyłącznie `ingredients.length === 0`; lista z samymi
  nagłówkami jest wyświetlana.
- Dostęp, trasy i rozstrzyganie usuniętego wariantu pozostają takie jak w
  PS-171.

## Historia zmian wymagań

Brak zmian historyjki PS-172.
