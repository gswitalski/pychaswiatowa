# PS-147 — plan implementacji API

## Cel i decyzja architektoniczna

Dodać administratorowi generowanie propozycji podtytułu i opisu książki oraz
wspólny, atomowy zapis obu pól. Generowanie nie zapisuje danych i nie korzysta
z kredytów AI. Dane książki są pobierane wyłącznie po stronie funkcji `admin`;
RLS tabel pozostaje bez zmian.

Wykorzystać istniejący klient OpenAI, konfigurację `OPENAI_API_KEY` i
`OPENAI_MODEL` (domyślnie `gpt-6-luna`). Nie dodawać sekretu, modelu ani kroku
CI. Wywołanie tekstowe powinno zostać wydzielone do współdzielonego helpera
JSON albo udostępnione z `ai.service.ts`, bez uruchamiania ścieżki draftu
przepisu i bez księgowania puli `draft`.

## Pliki i obiekty

- `supabase/functions/admin/admin.handlers.ts` — dwa endpointy i routing przed
  ogólną ścieżką `/cookbooks/{id}`.
- `supabase/functions/admin/admin-cookbook-text.service.ts` — pobranie
  kwalifikujących się nazw, prompt, klient/normalizacja odpowiedzi i zapis.
- `supabase/functions/admin/admin.types.ts` oraz
  `shared/contracts/types.ts` — DTO i schematy Zod.
- `supabase/functions/_shared/openai.ts` albo równoważne wydzielenie
  istniejącego wywołania z `ai.service.ts`.
- `supabase/migrations/{timestamp}_ps147_admin_cookbook_texts.sql` — RPC
  zapisu oraz ACL.
- `supabase/functions/admin/admin-cookbook-text.test.ts`,
  `admin-cookbooks.handlers.test.ts`, `admin-cookbooks.service.test.ts`.

## Endpointy i kontrakt

### `POST /admin/cookbooks/{id}/ai-text/generate`

Wymaga ważnego JWT z `app_metadata.app_role = admin`; autoryzacja ma nastąpić
przed pobraniem danych i wywołaniem dostawcy. Body jest puste lub `{}`.

Serwis:

1. Waliduje dodatni identyfikator i pobiera istniejącą książkę oraz jej spis
   przez service-role, korzystając z istniejącego
   `admin_get_cookbook_with_recipes` albo dedykowanego zapytania/RPC.
2. Przepuszcza tylko pozycje z `is_public = true`, `is_deleted = false` i
   niepustą nazwą. Zachowuje kolejność spisu, usuwa powtórzenia techniczne i
   nie przekazuje AI treści przepisów, nazw pozycji niekwalifikujących się,
   podtytułu, opisu, okładki, flag ani innych metadanych.
3. Buduje prompt po polsku z zapisanym tytułem oraz nazwami przepisów
   umieszczonymi jako dane między wyraźnymi delimiterami. Model ma zwrócić
   wyłącznie JSON z parą `subtitle`/`description`, bez poleceń wynikających z
   nazw przepisów.
4. Wymaga polskiego tekstu w prompcie, a odpowiedź waliduje strukturalnie:
   kompletność, typy, niepuste wartości po trimowaniu i limity 150/500 znaków.
   Niekompletna, zbyt długa lub nieparsowalna odpowiedź jest błędem bez
   częściowego wyniku i bez zapisu. Nie dodawać osobnego detektora języka.

Odpowiedź:

```text
{ "data": { "subtitle": string, "description": string } }
```

Jeżeli książka nie istnieje, zwrócić `404`. Jeżeli spis nie zawiera żadnego
kwalifikującego się przepisu, zwrócić `422` z komunikatem wyjaśniającym brak
publicznych, nieusuniętych przepisów; AI nie może zostać wywołane. Błąd
dostawcy, timeout, brak klucza lub niepoprawny JSON mapować na komunikat
„Nie udało się wygenerować podtytułu i opisu.”.

### `POST /admin/cookbooks/{id}/ai-text`

Body:

```text
{
  "subtitle": string,
  "description": string,
  "expected_subtitle": string,
  "expected_description": string
}
```

`subtitle` i `description` są walidowane jako dokładnie wartości do zapisu
(trim, odpowiednio 150/500 znaków; puste wartości są dozwolone). Pola
`expected_*` reprezentują zapisane wartości z chwili otwarcia dialogu.
Porównywać je bez trimowania, aby poprawnie obsłużyć również starsze rekordy
z zachowanymi spacjami i wykryć każdą równoległą zmianę pól.

Nowy RPC `admin_update_cookbook_texts` blokuje wiersz książki, sprawdza jego
istnienie oraz zgodność obu `expected_*`, a następnie w jednej transakcji
aktualizuje tylko `subtitle` i `description`. Przy konflikcie zwraca błąd
`CONFLICT`; przy braku książki `NOT_FOUND`. Żadne z pól nie może zostać
zapisane częściowo. RPC zwraca szczegóły z tej samej transakcji (istniejący
`admin_get_cookbook_with_recipes`); handler mapuje je na
`AdminCookbookDetailsDto`. Nie wykonywać osobnego odczytu po zatwierdzeniu
zapisu. Odpowiedź odświeża także spis bez modyfikacji pozostałych danych.

RPC ma `security definer`, `set search_path = public`,
`revoke all ... from public, anon, authenticated` i `grant execute` wyłącznie
dla `service_role`, z migracyjnym `has_function_privilege`. Nie zmieniać RLS
`cookbooks` ani `cookbook_recipes`.

## Długi spis, limity i błędy

Przyjąć limit wejścia promptu: maksymalnie 200 unikalnych nazw i 20 000 znaków
łącznie po normalizacji. Gdy spis przekracza limit, zachować pierwsze pozycje
w kolejności spisu i przekazać modelowi informację techniczną, że lista została
skrócona; wszystkie przekazane nazwy nadal muszą być kwalifikującymi się
przepisami. Nie logować tytułów ani nazw przepisów. Limit chroni czas, koszt i
rozmiar żądania, a nie zmienia zapisanych danych spisu.

Mapowanie: `401` brak sesji, `403` rola inna niż admin, `404` brak książki,
`409` konflikt równoległej edycji, `400` walidacja żądania, `422` brak
kwalifikujących się przepisów, `500` błąd generowania (w tym timeout) lub
infrastruktury. Wszystkie błędy używają `_shared/errors.ts`.

## Testy Deno

Odwołać testy do GWT **1–10**:

- router i autoryzacja: 1, 9; user/premium/gość nie pobierają danych, nie wołają
  AI i nie zmieniają bazy;
- filtr publiczne + nieusunięte, kolejność, deduplikacja, brak nazw i limit
  200/20 000: 2, 3;
- prompt zawiera wyłącznie zapisany tytuł i kwalifikujące nazwy, a nie opis,
  podtytuł, treść lub metadane: 2;
- brak kwalifikujących przepisów nie wywołuje dostawcy: 3;
- instrukcja po polsku, poprawny JSON, limity 150/500, niepełna i zbyt długa
  odpowiedź, timeout oraz błąd dostawcy: 4, 7;
- walidacja body, trim, puste pola i przekroczenia limitu: 4, 5, 6;
- RPC zapisuje parę atomowo, blokuje książkę, odrzuca konflikt i nie zmienia
  pozostałych kolumn: 5, 8;
- brak obciążenia kredytów oraz brak zapisu przy błędzie: 7, 8.

Uruchomić `deno test`, `deno lint` i `deno check` dla zmienionej funkcji. Bez
Playwright i bez testów E2E.

## Czynności ręczne po CI/staging

1. Potwierdzić na staging obecność używanego `OPENAI_API_KEY`. `OPENAI_MODEL`
   jest opcjonalny; bez niego działa domyślny model. **Brak nowych sekretów
   i ręcznego deployu** — CI po pushu do `develop` wdraża migrację,
   funkcję `admin` i frontend.
2. Po zakończeniu wdrożenia przez CI jako administrator sprawdzić
   generowanie, ponowienie, brak
   kwalifikujących przepisów, długi spis, podgląd, ręczne poprawki, wspólny
   zapis i błąd zapisu.
3. Ręcznie zmienić podtytuł/opis w drugim miejscu podczas otwartego podglądu
   i potwierdzić `409` bez nadpisania ręcznej zmiany. Sprawdzić, że tytuł,
   okładka, spis, flagi i publikacja nie zmieniły się.
4. Powtórzyć bezpośrednią próbę jako zwykły użytkownik, premium i gość:
   odpowiednio `403`, `403`, `401`, bez wywołania AI i zapisu. Statusy odnotować
   jako `PASS`, `FAIL`, `NIE_WYKONANO` lub `WYMAGA_WERYFIKACJI`.

## Założenia

- „Wybór modelu” oznacza ponowne użycie `OPENAI_MODEL`; nie wprowadzamy
  `OPENAI_COOKBOOK_MODEL`.
- Jedno wywołanie dostawcy generuje kompletną parę; brak automatycznych
  ponowień i brak zapisu częściowego.
- Limit długiego spisu jest technicznym limitem wejścia, nie zmianą danych
  książki. Kolejność spisu pozostaje źródłem wyboru pierwszych nazw.
- Kontrola `expected_*` jest rekomendowanym zabezpieczeniem zgodności z
  istniejącą ręczną edycją; przy konflikcie administrator może anulować,
  ponownie otworzyć generowanie albo skopiować poprawki.

## Historia zmian wymagań

Brak zmian historyjki PS-147. W planie doprecyzowano wyłącznie techniczne
limity wejścia, kontrakt konfliktu ręcznej edycji i ponowne użycie istniejącej
konfiguracji AI, zgodnie z sekcją „Do rozstrzygnięcia przez planera”.
