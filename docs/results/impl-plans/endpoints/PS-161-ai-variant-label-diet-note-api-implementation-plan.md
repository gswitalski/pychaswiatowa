# PS-161 — plan implementacji API

## Cel i zakres

Serwer oznacza wyłącznie wariant utworzony przez `POST /recipes/{id}/variants/ai`
ze źródła „Opis AI”. Przy udanym zapisie utrwala `text_origin = 'ai'` oraz
niezmienną flagę dopisku diety obliczoną z nazwy wariantu i opcjonalnego
polecenia. Pozostałe źródła, kopie, edycje i synchronizacja rodziny nie zmieniają
tych wartości.

## Pliki i migracja

- `supabase/migrations/{timestamp}_ps161_ai_variant_text_label.sql`:
  dodać do `recipes` `diet_warning boolean not null default false`; rozszerzyć
  `recipe_details` o `text_origin` i `diet_warning`; zmienić RPC
  `create_recipe_variant_from_ai` o `p_instruction text default null`, ustawić
  `text_origin = 'ai'` i wynik flagi wyłącznie dla nowo utworzonego rekordu.
  Stare dane pozostają bez zmian, a wartości `NULL`/`human` nie dostają etykiety.
- Zaktualizować wygenerowane typy `shared/types/database.types.ts` i
  `supabase/functions/_shared/database.types.ts`.
- `shared/contracts/types.ts`: dodać `RecipeTextOrigin`, pola
  `text_origin` i `diet_warning` do szczegółów, podsumowań wariantów, list,
  wyników wyszukiwania i `PublicCookbookRecipeDto`; dodać opcjonalne
  `instruction` do `CreateAiRecipeVariantCommand`.
- `supabase/functions/recipes/recipes.variants.ts` i
  `recipes.handlers.ts`: walidować `instruction` jako `string.max(500).nullable().optional()`,
  przekazać ją do RPC; ignorować wszelkie pola `text_origin`/`diet_warning`
  przysłane przez klienta.
- `supabase/functions/_shared/recipe-variant-detail.ts` oraz mapowania
  szczegółów/list: zwracać nowe pola tylko z rekordu, do którego użytkownik ma
  dostęp.
- `supabase/functions/public/public.service.ts`,
  `supabase/functions/search/search.service.ts` i pozostałe selekty używane
  przez globalne wyszukiwanie, listy przepisów, książkę publiczną i panel:
  dołączyć pola pochodzenia i flagi dla właściwego wariantu. Nie ujawniać ich
  przy tytule rodziny bez nazwy wariantu.
- Testy kontraktów i mapperów pozostawić przy odpowiednich plikach.

## API, uprawnienia i błędy

Istniejący endpoint pozostaje:

- `POST /recipes/{id}/variants/ai` — zalogowany właściciel lub administrator
  zgodnie z obecnym `getVariantContext`; 201 zwraca `recipe_id` i szczegół
  z `text_origin: 'ai'` oraz `diet_warning`.
- `GET /recipes/{id}`, `GET /recipes/{id}/variants` — obecne uprawnienia;
  pola są widoczne wyłącznie razem z widocznym wariantem.
- Istniejące GET-y `search/global`, `public/cookbooks/{id}` oraz listy
  przepisów/panelu — zachować obecne zasady dostępu; gość otrzymuje pola
  publicznego wariantu.

Zachować dotychczasowe mapowanie: 200 dla odczytu, 201 dla zapisu, 400/422 dla
niepoprawnego JSON lub danych, 401 bez JWT, 403 dla niedozwolonej operacji,
404 dla niedostępnego wariantu, 409 dla limitu 10/nazwy/konfliktu i 500 dla
błędu wewnętrznego. Nie wprowadzać nowych kredytów ani kodu błędu. Polecenie
nie jest wymagane, a przekroczenie 500 znaków odrzuca cały zapis.

## Reguła serwerowa

Współdzielona funkcja testowalna skanuje wyłącznie:
`celiakia`, `alergia`, `laktoza`, `cukrzyca`, `bezglutenowy`, `alergik`,
`cukrzycowy`, `diabetyk`, `bez glutenu`, `bez laktozy`. Porównanie ignoruje
wielkość liter; słowa wymagają granic słowa, frazy dopuszczają wielokrotne
spacje i granice interpunkcyjne z historyjki. Łączenie nazwy i instrukcji
wykonuje OR. „Cukier”, „gluten”, odmiany spoza listy i pola przepisu nie
aktywują flagi. Obliczenie odbywa się w tej samej transakcji/RPC co utworzenie
wariantu; nieudany zapis nie pozostawia śladu.

## RPC, RLS i trwałość

Nowy/przebudowany `security definer` RPC musi mieć `revoke all ... from
public, anon, authenticated` oraz jawny `grant execute ... to service_role`,
a migracja ma sprawdzić `has_function_privilege`. Edge Function nadal używa
service role, ale przekazuje `user_id` z JWT i sprawdza własność/admina.
Nie dodawać ścieżki czyszczenia ani aktualizacji tych pól. Soft delete i
przywrócenie działają bez zmian, więc wartości pozostają przy rekordzie.
Kopie ręczne i synchronizacja nie kopiują `text_origin`/`diet_warning`;
kopiowanie zdjęcia pozostaje niezależne.

## Testy `deno test`

- scen. 1, 9: transakcyjny zapis AI, widoczność/zdjęcie, brak śladu po błędzie,
  limit 10 i brak zużycia kredytów;
- scen. 2–4: matcher (wielkość liter, granice, frazy, słowa wykluczone,
  brak instrukcji) oraz odrzucenie pól flagi z klienta;
- scen. 5–6: mapowanie pól w szczegółach, listach, wyszukiwaniu i publicznej
  książce bez ujawniania danych niedostępnego wariantu;
- scen. 7–8: trwałość przy edycji/koszu/przywróceniu oraz brak dziedziczenia
  w kopiach i synchronizacji.

Uruchomić: `deno test --allow-env --allow-net supabase/functions/recipes`,
odpowiednie testy `public`, `search` i `_shared`; następnie `npm run lint`,
`npm run build`, `supabase db reset` i lokalną listę migracji. Bez testów
Playwright.

## Czynności ręczne

Brak. Migracja, uprawnienia RPC, kontrakty i konfiguracja są częścią repozytorium
i weryfikuje je CI; wdrożenie produkcyjne wykonuje standardowy proces projektu.

## Założenia

1. Polecenie z asysty zostanie przeniesione jako opcjonalne `instruction` w
   komendzie zapisu; nie zapisujemy jego treści w bazie, tylko wynik flagi.
2. `text_origin = 'ai'` i `diet_warning` są polami odpowiedzi API; nazwy te
   są stabilnym kontraktem, a `diet_warning` oznacza dokładnie stały dopisek.
3. Etykieta i dopisek są treścią UI, nie ikoną UE; `image_origin` pozostaje
   niezależne.
4. Odczyty istniejących danych zachowują ich dotychczasową widoczność i nie
   wykonują migracji wstecz.
