# PS-120 — plan implementacji API

## Cel

Dodać `recipes.is_air_fryer` jako niezależną flagę wariantu oraz przenieść ją
przez istniejące ścieżki zapisu, odczytu, grupowania i filtrowania. API zachowuje
model uprawnień i wzorzec `is_grill`: zapis wykonuje właściciel przez
`service_role`, gość może tylko filtrować publiczny katalog, a RLS nie wymaga
zmiany.

## Pliki i zakres

- nowa migracja `supabase/migrations/{timestamp}_ps120_recipe_air_fryer_flag.sql`;
- `shared/contracts/types.ts`;
- wygenerowane typy `shared/types/database.types.ts` oraz
  `supabase/functions/_shared/database.types.ts`;
- `supabase/functions/recipes/recipes.handlers.ts`,
  `recipes.service.ts`, `recipes.variants.ts` i ich testy;
- `supabase/functions/ai/ai.types.ts`, `ai.service.ts`, `ai.handlers.ts` oraz
  testy kontraktu/mapowania;
- `supabase/functions/public/public.handlers.ts`, `public.service.ts` oraz
  testy publicznego filtrowania;
- `supabase/functions/explore/explore.service.ts`;
- `supabase/functions/collections/collections.service.ts`;
- `supabase/functions/_shared/recipe-variant-detail.ts` i testy;
- testy migracji/RPC, jeśli repozytorium ma dla nich istniejący harness.

Nie tworzyć nowego endpointu i nie modyfikować RLS.

## Migracja i RPC

1. Dodać `public.recipes.is_air_fryer boolean not null default false`. Domyślna
   wartość uzupełni istniejące wiersze, również soft-deleted; nie wykonywać
   inferencji z treści.
2. Przebudować istniejące funkcje SQL, zachowując ich uprawnienia
   `security definer`, `search_path`, `revoke` i jawne `grant`:
   - `update_recipe_with_tags` oraz przekazywanie wartości do wersji legacy;
   - `create_recipe_variant`: pusty wariant dostaje `false`, kopia przejmuje
     `v_source.is_air_fryer`;
   - `create_recipe_variant_from_ai`: przyjąć `p_is_air_fryer default false`;
   - `recipe_variants_list`: zwracać flagę do chipów wariantów;
   - `get_recipes_list`: przyjąć `p_air_fryer`, filtrować w CTE `matching` i
     zwracać flagę reprezentatywnego wariantu;
   - funkcje grupowania/publicznego katalogu z `p_grill` (w tym alias
     `filter[air_fryer]`), aby filtrowanie następowało przed grupowaniem;
   - funkcje/listy kolekcji, których wynik obecnie nie niesie `is_grill`.
3. W funkcjach publicznych nie dopuścić usuniętego wariantu do wyniku. Gdy
   filtr pasuje tylko do wariantu niedomyślnego, zachować istniejące wybranie
   tego wariantu jako reprezentanta grupy.

## Kontrakty, walidacja i zapis

- Rozszerzyć wszystkie DTO/wiersze zawierające `is_grill` o wymagane
  `is_air_fryer: boolean`, a komendy zapisu o opcjonalne pole tam, gdzie
  częściowa edycja już je dopuszcza.
- Schemat POST używa `.boolean().optional().default(false)` z komunikatem
  analogicznym do `is_grill`; schemat PUT używa `.boolean().optional()`.
  Wartość innego typu kończy się tym samym błędem walidacji, bez zapisu.
- W `recipes.service.ts` przekazywać flagę do RPC tylko jako świadomie
  aktualizowane pole. Brak `is_air_fryer` w PUT nie zmienia zapisanej wartości.
- `recipes.variants.ts` mapuje flagę przy liście wariantów i wysyła ją do
  `create_recipe_variant_from_ai`; zapis szkicu AI bierze stan formularza,
  nie odpowiedź modelu.
- `ai.service.ts` nie dostaje nowej detekcji ani instrukcji w promptach.
  Dla szkicu tekstowego/obrazu/URL flaga pozostaje `false`; dla szkicu
  wariantu z instrukcji dziedziczy się ją ze źródła, tak jak określa PS-120.
  Odczyt źródła i mapowanie muszą obejmować `is_air_fryer`, bez zmiany
  kontraktu modelu.
- `recipe-variant-detail.ts` dodaje pole do SELECT-u, listy pól
  różnicujących i obiektu `chips`; chip jest prawdziwy tylko przy różnicy
  wartości w grupie i włączonej fladze danego wariantu.

## Odczyt i filtr publiczny

- Dodać `air_fryer?: boolean` do opcji serwisów oraz do selekcji/mapowania
  listy, szczegółu i feedu.
- Zwalidować `air_fryer` i `filter[air_fryer]` tak jak `grill`; wartości
  `true`/`1` oznaczają filtr włączony, `false`/`0` wyłączony, a inne wartości
  nie włączają filtra (dla ścieżki `filter[...]` zachować klasę błędu grilla).
- Przekazywać parametr `air_fryer=true` do zapytania publicznego. Wszystkie
  filtry pozostają koniunkcją, w szczególności air fryer + grill.
- Publiczne DTO, szczegół, wynik grupowany, własna lista i lista kolekcji
  zwracają `is_air_fryer`, aby wspólna karta i nagłówek mogły go narysować.
  Nie dodawać filtra air fryera do endpointu własnej listy ani administracji.

## Testy `deno test`

- migracja: `not null default false`, istniejące dane i brak zmian RLS;
- POST/PUT: true/false, niezależne kombinacje, typ nieboolean oraz brak pola
  w PUT — scenariusze 1–3 i 14;
- pusty wariant, kopia, lista wariantów i chip różnicujący — scenariusze 4,
  5 i 12;
- AI: domyślne false dla zwykłego szkicu, dziedziczenie źródła dla PS-119,
  zapis wartości formularza i brak detekcji z tekstu — scenariusz 6;
- publiczny parametr, alias `filter[air_fryer]`, nieprawidłowa wartość,
  koniunkcja filtrów, niedomyślny wariant i soft delete — scenariusze 7–10;
- własna lista, kolekcje, szczegół i uprawnienia gość/właściciel/admin —
  scenariusze 11 i 13 oraz regresja grilla/termorobota.

Uruchomić testy zmienionych funkcji, `deno lint` i `deno check`; bez E2E.

## Założenia planu

1. Nazwa parametru RPC będzie `p_air_fryer`, a nazwa parametru REST
   `air_fryer`; alias `filter[air_fryer]` pozostaje obsługiwany zgodnie z
   istniejącym API. To najlepiej zachowuje symetrię z `grill`.
2. Typy bazy zostaną odświeżone po migracji generator em repozytorium, a nie
   ręcznie rozjechane względem schematu; ręczna korekta jest dopuszczalna tylko
   jako tymczasowy krok zgodny z aktualnym workflow.
3. Publiczne zapytania mogą korzystać z istniejących widoków/RPC, ale nie
   dostaną drugiego mechanizmu grupowania ani osobnego zapytania per wariant.
4. Admin nie otrzyma pola w filtrach ani UI, choć wspólne DTO mogą technicznie
   je przenosić, jeśli jest to wymagane przez współdzielony SELECT.
5. Brak pola w starszych odpowiedziach traktuje się po stronie mapowania jako
   `false` wyłącznie dla kompatybilności testowych fixture; baza i nowe DTO
   zwracają zawsze boolean.

## Zmiany w historyjce

Brak zmian wymaganych. Historyjka rozstrzyga nazwę pola, wartości, dziedziczenie,
filtry, uprawnienia, brak zmiany RLS i testy; plan doprecyzowuje jedynie miejsca
przebudowy istniejących RPC oraz kompatybilność aliasu publicznego.

## Czynności ręczne

1. Na lokalnej bazie wykonać migrację i sprawdzić, że istniejące oraz usunięte
   przepisy mają `is_air_fryer = false`, a RLS i uprawnienia RPC nie zmieniły
   się.
2. Jako właściciel utworzyć wariant z każdą kombinacją flag, edytować go z
   pominiętym polem i z wartością `true`/`false`; potwierdzić brak wpływu na
   grill, termorobot i pozostałe warianty.
3. Utworzyć pusty wariant, kopię oraz wariant ze szkicu AI; sprawdzić
   odpowiednio `false`, dziedziczenie źródła i zapis stanu formularza.
4. Jako gość wywołać katalog bez filtra, z `air_fryer=true`, z kombinacją
   `air_fryer=true&grill=true`, z aliasem `filter[air_fryer]` i z błędną
   wartością; potwierdzić filtr przed grupowaniem, wariant niedomyślny i brak
   wariantu usuniętego.
5. Sprawdzić listę własną, kolekcję i szczegół prywatny/publiczny: ikona oraz
   chip pojawiają się tylko dla włączonej flagi, a kolekcja zwraca pole.
6. Sprawdzić gościa, właściciela Free/Premium i administratora zgodnie z
   istniejącym modelem zapisu. Status ręcznej weryfikacji zapisać jako `PASS`,
   `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`; nie wykonywać wdrożenia
   zdalnego.
