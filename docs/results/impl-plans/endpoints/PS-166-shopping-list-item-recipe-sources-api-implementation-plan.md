# PS-166 — plan implementacji API

## Zakres i decyzja architektoniczna

API pozostaje bez nowej trasy i bez osobnego odczytu źródeł. `GET /shopping-list`
zwraca nadal surowe wiersze `shopping_list_items`; frontend składa je według
dotychczasowego klucza `name + unit + is_owned`, a z wierszy buduje listę
unikalnych źródeł. API wzbogaca każdy wiersz RECIPE o informację, czy wskazany
przepis można otworzyć w kontekście użytkownika.

Nie używać `shopping_list_recipe_contributions`: dla PS-166 źródłem prawdy są
surowe wiersze już zwracane przez GET. Nie tworzyć nowej tabeli ani migracji
danych.

## Pliki

- `shared/contracts/types.ts` — rozszerzenie `ShoppingListItemRecipeDto`.
- `supabase/functions/shopping-list/shopping-list.service.ts` — odczyt
  dostępności przepisów i mapowanie DTO.
- `supabase/functions/shopping-list/shopping-list.handlers.ts` — bez zmiany
  routingu; zachować istniejący handler GET.
- `supabase/functions/shopping-list/*.spec.ts` lub istniejący układ testów
  funkcji — testy `deno test` odczytu i mapowania.
- `supabase/migrations/` — brak zmian.

## Endpoint i role

### `GET /shopping-list`

- Rola: `user`, `premium`, `admin`; wymaga JWT użytkownika.
- Gość: istniejące `401`, obsługiwane przez `getAuthenticatedContext`.
- Odpowiedź: `200 GetShoppingListResponseDto`.
- Pozostałe endpointy listy (`POST`, `PATCH`, `DELETE`) pozostają bez zmian.
- Nie dodawać query parametrów ani osobnego endpointu źródeł.

Po pobraniu wierszy RECIPE należy zebrać unikalne `recipe_id` i wykonać jeden
punktowy odczyt danych przepisów potrzebnych do dostępności. Przepis jest
dostępny, gdy nie jest usunięty oraz jest własny użytkownika albo ma
`visibility = PUBLIC`; niedostępny rekord nie może ujawnić szczegółów i daje
`recipe_available: false`. Brak rekordu również oznacza `false`.

Rekomendowany kontrakt:

```ts
recipe_available: boolean;
```

Wiersze MANUAL nie dostają tego pola. `recipe_id`, `recipe_name`,
`variant_name` i `active_variant_count` pozostają snapshotami z momentu
dodania do planu. API nie generuje sluga ani linku — robi to widok z istniejącym
`SlugService`, tak jak „Mój plan”.

## Walidacja, bezpieczeństwo i błędy

- Brak nowych danych wejściowych i brak nowych schematów Zod.
- RLS oraz filtrowanie własności zachować; nie używać `service_role`.
- Nie zwracać nazwy, widoczności ani innych danych przepisów poza flagą
  `recipe_available`.
- `401` i `500` zachowują obecny format `ApplicationError`.
- Nie przewiduje się `201`, `204`, `400`, `402`, `403`, `404`, `409` ani `422`
  dla tego GET poza istniejącym zachowaniem funkcji.

## Migracje, RPC i kontrakty

- Migracja bazy: nie dotyczy — obecne surowe wiersze zawierają wszystkie dane
  źródła potrzebne do scenariuszy 1, 2 i 11.
- RPC: nie dotyczy.
- RLS: bez zmian.
- `shopping_list_recipe_contributions`: bez użycia i bez zmian.
- Wspólny kontrakt musi wymusić `recipe_available: boolean`, aby widok nie
  zgadywał dostępności linku.

## Testy `deno test`

Testy obejmują:

- scenariusze 1, 2, 8 i 11: surowe wiersze zachowują `recipe_id`,
  snapshot nazwy wariantu, ilość i jednostkę;
- scenariusz 3: dostępny przepis ma `recipe_available: true`;
- scenariusz 10: usunięty, niedostępny lub nieznaleziony przepis ma
  `recipe_available: false`;
- scenariusz 12: GET nie wykonuje dodatkowego żądania źródeł — wzbogacenie jest
  częścią tego samego odczytu i nie zmienia ręcznych wierszy ani metadanych;
- scenariusze 4–9: API nie zmienia danych potrzebnych do interakcji,
  dostępności linku ani surowych wierszy;
- błąd odczytu przepisów kończy GET błędem `500`, zamiast zwracać niepewne
  linki.

Uruchamianie i weryfikacja:

```text
deno test --allow-env --allow-net supabase/functions/shopping-list
supabase functions serve shopping-list
```

Należy uruchomić także `npm run lint` oraz `npm run build` po implementacji.

## Czynności ręczne

Brak. Nie ma nowych sekretów, usług zewnętrznych, konfiguracji ani migracji
produkcyjnych.

