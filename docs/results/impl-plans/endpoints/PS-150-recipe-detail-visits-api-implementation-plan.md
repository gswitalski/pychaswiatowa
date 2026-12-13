# PS-150 — plan implementacji API

## Zakres i decyzja architektoniczna

Dodać trwały dziennik udanych pokazów szczegółów przepisu oraz
administracyjny odczyt dziennika. Zapis powinien być wykonywany po udanym
zbudowaniu odpowiedzi przez istniejące `GET /recipes/{id}` i
`GET /explore/recipes/{id}`, a nie przez osobny request z przeglądarki. Dzięki
temu zapis obejmuje także gościa, identyfikuje faktycznie wyświetlany wariant
po jego `recipe_id` i nie powstaje przy błędzie, przekierowaniu kanonicznego
sluga ani przy ponownych żądaniach pomocniczych.

Wspólny serwis zapisu w `supabase/functions/_shared/recipe-visits.ts` ma
przyjmować `recipeId` oraz opcjonalne `userId` i wykonywać best-effort insert:
błąd jest logowany, lecz nie zmienia odpowiedzi szczegółów. Odczyt pozostaje
w `admin` i korzysta z `service_role` po wcześniejszym `requireAdminContext`.

## Pliki i obiekty

- Nowa migracja `supabase/migrations/{timestamp}_ps150_recipe_detail_visits.sql`
  — tabela dziennika, indeksy, klucz `visitor_user_id` z `ON DELETE SET NULL`
  oraz uprawnienia; wpisów nie usuwać przy usunięciu wariantu/przepisu.
- `shared/contracts/types.ts` — DTO zapisu/odczytu i paginacji.
- `supabase/functions/_shared/recipe-visits.ts` — best-effort zapis po
  sukcesie oraz mapowanie wspólnego błędu bez ujawniania danych.
- `supabase/functions/recipes/recipes.handlers.ts` i
  `recipes.service.ts` — wywołanie zapisu dopiero po uzyskaniu DTO i przed
  zwróceniem 200; przekazanie rozwiązanego `result.id`, nie ID z URL.
- `supabase/functions/explore/explore.handlers.ts` i
  `explore.service.ts` — analogiczne wywołanie dla zalogowanego i gościa;
  zachować dotychczasowe cache headers.
- `supabase/functions/admin/admin-recipes.types.ts`,
  `admin-recipes.handlers.ts`, `admin-recipes.service.ts` i
  `admin.handlers.ts` — walidacja, router i odczyt dziennika.
- `supabase/functions/recipes/*test.ts`, `explore/*test.ts`,
  `admin/admin-recipes.visits.*test.ts` oraz test migracji/serwisu — testy
  `deno test`.
- Wygenerować typy bazy w obu `database.types.ts` zgodnie z istniejącym
  procesem; nie edytować ręcznie `project-reference.md`.

## Model danych i uprawnienia

Tabela `public.recipe_detail_visits`:

- `id bigint generated always as identity primary key`,
- `recipe_id bigint not null` — identyfikator wariantu wyświetlonego,
- `visitor_user_id uuid null` — `auth.users.id`, `ON DELETE SET NULL`,
- `visited_at timestamptz not null default now()`.

Indeksy: `(recipe_id, visited_at desc, id desc)` oraz
`(visitor_user_id, visited_at desc)`. Nie przechowywać adresu, user-agenta,
odcisku ani snapshotu nazwy/e-maila. Tabela nie ma publicznego odczytu ani
zapisu: `revoke all ... from public, anon, authenticated`; jawny `grant`
`service_role` dla operacji wykonywanych przez Edge Functions. Nie dodawać
RLS-owych wyjątków dla klienta.

Wpis może wskazywać miękko usunięty wariant. Relację do konta ustawić tak,
aby po usunięciu konta `visitor_user_id` stało się `NULL`; odczyt rozróżnia
gościa od usuniętego konta przez informację, że pierwotnie wpis miał konto.
Jeżeli obecny model usuwania konta nie pozwala zachować tego rozróżnienia,
dodać w tabeli nieidentyfikujące `visitor_kind` (`user`/`guest`) ustawiane
przy insercie. Rekomendowany wariant implementacji to ta druga kolumna, bo
spełnia etykietę „Konto usunięte” bez danych osobowych.

## Endpoint i kontrakty

Istniejące endpointy szczegółów pozostają bez zmiany kontraktu:

- `GET /recipes/{id}?variant={id}` — role: zalogowany; zapis po 200 dla
  właściciela, przepisu publicznego i administratora.
- `GET /explore/recipes/{id}?variant={id}` — role: gość i zalogowany; zapis po
  200 dla publicznego przepisu oraz właściciela przepisu niepublicznego.

Dodaj:

`GET /admin/recipes/{id}/visits?page=1&page_size=25`

Tylko `admin`; `401` bez sesji, `403` bez roli, `400` dla nieprawidłowego ID
lub paginacji, `404` gdy wskazany przepis nie jest aktualnie publiczny i
nieusunięty, `500` przy błędzie bazy. Odpowiedź:

```text
{
  data: [{
    id: number,
    variant_name: string | null,
    visited_at: string,
    visitor: { kind: "user", label: string, email: string | null }
           | { kind: "guest", label: "Gość" }
           | { kind: "deleted", label: "Konto usunięte" },
    variant_exists: boolean
  }],
  pagination: { currentPage, pageSize, totalPages, totalItems }
}
```

`recipe_id` wejściowego wariantu rozwiązać do jego `recipe_family_id`, po czym
zwrócić wszystkie wpisy rodziny, od `visited_at desc, id desc`. Wariant
nieistniejący renderować jako „Wariant usunięty”; bieżącą nazwę wariantu
odczytywać przy każdym żądaniu. Nazwę użytkownika wybrać z aktualnego profilu,
a gdy jej brak — z aktualnego loginu/e-maila. Zapytanie musi używać `LEFT
JOIN`, aby nie zgubić wpisów po usunięciu wariantu lub konta.

Walidować Zod: dodatnie całkowite `id`, `page >= 1`, `page_size` z istniejącego
zakresu panelu (domyślnie 25, maksymalnie 100). Nie dodawać sortowania klienta
ani filtra osoby. W razie błędu zapisu nie zwracać błędu API szczegółów.

## Pokrycie GWT i testy Deno

- Scenariusze 1–2: testy obu endpointów szczegółów potwierdzają jeden insert
  dopiero po sukcesie, `result.id`/wariant faktycznie wyświetlony, osobny wpis
  po odświeżeniu i zmianie wariantu oraz brak inserta przy błędzie/slugu.
- Scenariusz 3: testy nieudanych odczytów i powierzchni list/edycji nie
  wywołują serwisu wizyt.
- Scenariusz 4: mock błędu inserta potwierdza 200 i brak propagacji błędu.
- Scenariusze 5–7: test serwisu admina sprawdza rodzinę wariantów, kolejność,
  paginację, pustkę, błąd odczytu oraz zachowanie wpisów po soft-delete.
- Scenariusz 6: test mapowania profilu, gościa, usuniętego konta i usuniętego
  wariantu sprawdza etykiety oraz aktualne dane.
- Scenariusz 8: test handlera wymaga admina i nie wykonuje zapytania dla
  `401/403`; test routera sprawdza metodę GET oraz ścieżkę przed ogólnym
  `/recipes`.

Uruchomić odpowiednie `deno test`, `deno lint` i `deno check` dla funkcji oraz
sprawdzić `npm run build` dopiero po implementacji kontraktów. Nie planować
Playwright ani `e2e/**`.

## Czynności ręczne

1. Uruchomić lokalne Supabase i funkcje `recipes`, `explore` oraz `admin`;
   przygotować publiczny przepis z co najmniej dwoma wariantami, własny
   niepubliczny przepis, wpisy zalogowanego i gościa oraz wariant usunięty
   logicznie.
2. Obejrzeć publiczny przepis jako gość w `/explore` i jako zalogowany na obu
   ekranach; odświeżyć, przełączyć wariant i użyć „Otwórz przepis” z
   `/admin/recipes`. Potwierdzić osobne wpisy i brak wpisu przy błędnym ID,
   starym URL-u przed pokazaniem oraz powierzchniach listy/edycji.
3. Wywołać
   `GET /functions/v1/admin/recipes/{publicRecipeId}/visits?page=1&page_size=25`
   jako administrator i sprawdzić wszystkie warianty, kolejność, etykiety
   „Gość”, „Konto usunięte”, „Wariant usunięty”, stan pusty i kolejną stronę.
4. Powtórzyć odczyt bez sesji oraz z rolą `user`/`premium`; oczekiwane są
   odpowiednio `401/403`, bez ujawnienia danych. Sprawdzić przepis, który
   przestał być publiczny: znika z listy, ale jego wpisy pozostają w bazie.
5. Zasymulować błąd inserta i odczytu; potwierdzić widoczność szczegółów bez
   komunikatu o zapisie oraz osobny stan błędu z możliwością ponowienia.
   Nie zapisywać tokenów ani haseł. Statusy oznaczyć jako `PASS`, `FAIL`,
   `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Jednostką wpisu jest udana odpowiedź szczegółów, więc zapis odbywa się w
  backendzie po mapowaniu DTO, a nie po każdym zapytaniu sieciowym.
- `recipe_id` oznacza faktycznie zwrócony wariant; dziennik grupuje po rodzinie.
- `visitor_kind` jest rekomendowany do rozróżnienia gościa i usuniętego konta
  po `ON DELETE SET NULL`; nie przechowuje identyfikatora technicznego gościa.
- Strona 25 i maksymalnie 100 są spójne z istniejącym panelem; brak realtime.
- Nie dodawać osobnego endpointu POST do logowania ani wpisu w menu admina.
- Zapis jest best-effort; administracyjny odczyt jest fail-closed i nie udaje
  pustej historii przy błędzie.

## Historia zmian wymagań

Brak zmian historyjki PS-150. Plan doprecyzowuje wyłącznie model wpisu,
miejsce best-effort zapisu, paginację oraz etykietowanie usuniętych danych.
