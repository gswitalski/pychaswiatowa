# PS-171 — plan implementacji API

## Zakres i decyzja architektoniczna

Nie dotyczy: historyjka dodaje wyłącznie ekran i nawigację kroków. Tryb
korzysta z istniejących endpointów szczegółów, nie zapisuje stanu kroku i nie
wprowadza nowego zasobu ani operacji backendowej.

## Istniejące pliki i kontrakty bez zmian

- `supabase/functions/recipes/recipes.handlers.ts` — `GET /recipes/{id}` dla
  zalogowanego użytkownika; zachować obsługę `variant` i kontroli właściciela.
- `supabase/functions/explore/explore.handlers.ts` — `GET /explore/recipes/{id}`
  dla gościa oraz zalogowanych; zachować rozstrzyganie wariantu i dostęp do
  przepisu publicznego.
- `supabase/functions/recipes/recipes.service.ts`,
  `supabase/functions/explore/explore.service.ts` — istniejące mapowanie
  `RecipeDetailDto`, w tym `steps`, `tips`, `variant_name` i
  `active_variant_count`.
- `supabase/functions/_shared/recipe-visits.ts` — użyć istniejącego
  `record_visit=false`, aby wejście do trybu nie tworzyło
  `recipe_detail_visits`.
- `shared/contracts/types.ts` — użyć `RecipeDetailDto` i
  `RecipeContentItem`; nie dodawać DTO trybu.

## Endpointy, role i zachowanie

- `GET /recipes/{id}?variant={variant}&record_visit=false` — role `user`,
  `premium`, `admin`, wyłącznie dostęp do własnego lub publicznego przepisu;
  odpowiedź `200` zawiera aktywny wariant i listę kroków.
- `GET /explore/recipes/{id}?variant={variant}&record_visit=false` — role
  `gość`, `user`, `premium`, `admin`; gość tylko dla `PUBLIC`, zalogowany
  właściciel również dla przepisu niepublicznego.
- Błędy pozostają bez zmian: `400` dla nieprawidłowego ID/parametru,
  `401` dla wymaganej sesji, `403` dla braku uprawnień, `404` dla
  nieistniejącego/usuniętego/niedostępnego przepisu, `500` dla błędu
  backendu. Widok używa tego samego mapowania błędów co szczegóły.
- `record_visit=false` musi być wysyłane przy każdym odczycie trybu, także po
  odświeżeniu i przy bezpośrednim adresie. Wyjście na szczegóły uruchamia
  zwykły odczyt szczegółów, bez tej flagi.

Nie dodawać migracji, RLS, RPC, Edge Function, walidacji Zod, zmian roli JWT
ani nowych kodów błędów. Nie zmieniać sposobu zapisu wizyt z istniejących
szczegółów.

## Pokrycie GWT i testy Deno

Warstwa API nie wymaga nowych testów Deno ani zmian kontraktów. Istniejące
testy endpointów oraz `_shared/recipe-visits.test.ts` pozostają zabezpieczeniem
reguł dostępu, wariantów i `record_visit=false`.

- Scenariusze 1–3, 9, 12, 14–15: plan widoków wywołuje właściwy istniejący
  endpoint; testy Vitest komponentów sprawdzają wybór serwisu, wariantu i
  obsługę błędu/braku kroków.
- Scenariusze 4–8, 10, 13: bez zmian API; logika jest wyłącznie w widoku.
- Scenariusz 11: test komponentu sprawdza wywołanie z
  `{ recordVisit: false }`; istniejące testy serwisów sprawdzają query string.

Weryfikacja po implementacji: `npm run lint`, `npm run build` oraz odpowiednie
testy Vitest. `deno test` uruchomić regresyjnie dla funkcji `recipes` i
`explore`, jeśli zmiany frontendowe wymagają wspólnego testowego przebiegu;
nie planować nowych testów Deno ani testów `e2e/**` w tej warstwie.

## Czynności ręczne

1. Brak zmian backendowych i migracji produkcyjnych; nie ma sekretów ani
   konfiguracji usług zewnętrznych do ustawienia.
2. Po implementacji widoku potwierdzić w narzędziach deweloperskich, że tryb
   wywołuje `GET /recipes/{id}` lub `GET /explore/recipes/{id}` z
   `record_visit=false`, zachowuje `variant` i nie tworzy wpisu w
   `recipe_detail_visits`.
3. Ręcznie sprawdzić dostęp gościa do publicznego przepisu, właściciela do
   prywatnego oraz odmowę dla niedostępnego/usuniętego przepisu. Statusy:
   `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Brak osobnego endpointu „trybu gotowania”; tryb jest prezentacją istniejącego
  DTO i nie zużywa kredytów AI.
- Filtrowanie nagłówków `header`, numerowanie `item` i wybór bieżącej sekcji
  odbywają się w Angularze, nie w SQL ani Edge Function.
- Przy rozstrzygnięciu usuniętego/niedostępnego wariantu widok używa
  faktycznie zwróconego `recipe.id` i jego danych, tak jak szczegóły.
- Błąd ładowania nie otwiera pustego trybu i pokazuje ten sam stan dostępu co
  odpowiednia strona szczegółów.

## Historia zmian wymagań

Brak zmian historyjki PS-171. Plan doprecyzowuje wyłącznie użycie istniejących
endpointów i flagi `record_visit=false`.
