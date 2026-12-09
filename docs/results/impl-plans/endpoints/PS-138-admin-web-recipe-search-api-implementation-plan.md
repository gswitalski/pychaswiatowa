# PS-138 — plan implementacji API

## Cel

Udostępnić administratorowi wyszukanie jednego popularnego lub wysoko
ocenianego przepisu na podstawie krótkiej instrukcji. Endpoint ma zwrócić
polski draft, adres źródła oraz opcjonalną kopię jednej fotografii do
przekazania formularzowi; nie zapisuje przepisu, nie zużywa kredytów i nie
zmienia istniejących trybów `text`, `image`, `url` ani `variant_instruction`.

## Pliki

- `supabase/functions/ai/ai.handlers.ts`
- `supabase/functions/ai/ai.service.ts`
- `supabase/functions/ai/ai.types.ts`
- `supabase/functions/ai/ai-web-recipe-search.ts` (wyszukiwanie, odczyt
  strony, wybór zdjęcia i limity)
- `supabase/functions/ai/ai-web-recipe-search.test.ts`,
  `ai.handlers.test.ts`, `ai.service.test.ts`
- `shared/contracts/types.ts`
- `src` nie jest modyfikowane w tym planie API; integrację opisuje plan widoków
- migracja SQL: brak, ponieważ nie powstaje rekord ani nowe RPC

## Endpoint

`POST /functions/v1/ai/recipes/web-search-draft`, JWT, wyłącznie
`app_metadata.app_role = admin`, `Content-Type: application/json`.

Żądanie:

- `instruction`: po `trim` 3–500 znaków i co najmniej jedna litera;
- `output_format`: `pycha_recipe_draft_v1`;
- `language`: opcjonalnie, domyślnie `pl`.

Rola jest odczytywana wyłącznie z JWT. Walidacja następuje przed wyszukiwaniem
i przed jakimkolwiek wywołaniem modelu.

Odpowiedź `200`:

- `draft`: istniejący `AiRecipeDraftDto`, z `is_air_fryer` również
  oszacowanym dla tego źródła;
- `meta`: istniejące ostrzeżenia oraz nowe, opcjonalne `source_url`;
- `source_image`: `null` albo `{ mime_type, data_base64 }` dla jednej kopii
  JPEG/PNG/WebP nie większej niż 10 MB.

Adres i obraz są danymi przejściowymi dla formularza. Endpoint nie zapisuje
adresu do przepisu ani do osobnego pola bazy.

## Przepływ backendu

1. `aiRouter` rozpoznaje ścieżkę przed ogólnym `/recipes/draft`.
2. Handler uwierzytelnia JWT, odczytuje rolę i zwraca `403` dla każdej roli
   innej niż `admin`; dla gościa pozostaje `401`.
3. Handler parsuje body przez Zod i przycina instrukcję brzegami.
4. Serwis wyszukiwania używa istniejącego klucza `OPENAI_API_KEY` i modelu
   z narzędziem web search/Responses API. Wyszukiwarka musi zwrócić jeden
   publicznie dostępny przepis oraz jego canonical URL; model ma wskazać
   podstawę popularności lub wysokiej oceny.
5. Serwis pobiera stronę z ochroną SSRF, timeoutem, limitami rozmiaru,
   przekierowaniami wyłącznie HTTP(S) i User-Agentem istniejącego bota.
   Do modelu przekazuje instrukcję, treść strony i adres, a prompt wymaga
   jednego przepisu po polsku, jednostek metrycznych, zamian dostępnościowych,
   krótkiego opisu zamian oraz wszystkich metadanych i flag.
6. Serwis próbuje wybrać obraz przypisany do przepisu z JSON-LD,
   `og:image` lub obrazu głównego strony, odrzucając logo, ikonę i portret.
   Pobranie obrazu ma osobny timeout, SSRF check, MIME allowlist i limit
   10 MB. Nieudane pobranie nie odrzuca poprawnego draftu.
7. Handler zwraca draft, URL i obraz w odpowiedzi. Nie wywołuje
   `checkAndDeductCredits`, `deductCreditAfterSuccess` ani refundacji.

Wyszukiwanie nie może korzystać z obecnego `fetchUrlContent` jako jedynego
mechanizmu: ono obsługuje podany URL, ale nie realizuje wyszukania po
instrukcji. Wspólny SSRF/HTTP helper można wydzielić i użyć ponownie.

## Kontrakty i błędy

W `shared/contracts/types.ts` dodać:

- `AiAdminWebRecipeSearchRequestDto`;
- `AiAdminWebRecipeSearchMetaDto`;
- `AiAdminWebRecipeSearchImageDto`;
- `AiAdminWebRecipeSearchResponseDto`.

Rozszerzyć `AiRecipeDraftMetaDto` tylko addytywnie o `source_url` albo użyć
metadanych nowego response DTO; istniejące odpowiedzi draftu pozostają
kompatybilne.

Kody:

- `400` — niepoprawne JSON/body/instrukcja;
- `401` — brak lub niepoprawny JWT;
- `403` — rola inna niż `admin`;
- `422` — nie znaleziono wiarygodnego przepisu, strona nie zawiera jednego
  przepisu albo model zwrócił niepoprawny draft;
- `429` — limit wyszukiwarki/modelu;
- `500` — brak konfiguracji, awaria usługi lub błąd infrastruktury.

Błąd wyszukiwania nie zwraca częściowego formularza. Błąd obrazu po udanym
draftcie zwraca `200` z `source_image: null` i ostrzeżeniem dla widoku.
Nie ujawniać kluczy, promptów, treści prywatnych stron ani listy kandydatów.

## Testy `deno test`

- Zod: trim, 3–500 znaków, co najmniej jedna litera, puste i zbyt długie
  instrukcje — scenariusz **8**.
- Autoryzacja: admin przechodzi, user/premium/gość dostaje odpowiednio
  `403`/`401`, bez wywołania wyszukiwarki, modelu, kredytów i Storage —
  scenariusz **10/11**.
- Wyszukiwanie: dokładnie jeden wynik, odrzucenie braku wiarygodnego
  przepisu, brak listy kandydatów, canonical URL i prompt polski —
  scenariusze **1/2/9**.
- Metadane: wartości źródłowe mają pierwszeństwo, brakujące są szacowane,
  `is_air_fryer` nie jest wymuszany na `false` — scenariusz **3**.
- Obraz: JSON-LD/`og:image`/fallback, odrzucenie logo i portretu, MIME i
  10 MB, blokada SSRF, timeout oraz sukces draftu bez obrazu —
  scenariusze **5/6/7**.
- Brak zapisu przepisu, brak ruchu kredytów i zgodność istniejącego
  `/ai/recipes/draft` — scenariusz **11**.
- `deno lint`, `deno check` zmienionej funkcji oraz `ng build` po integracji.
  Bez testów E2E.

## Czynności ręczne

1. Skonfigurować/zweryfikować w środowisku testowym zdolność web search dla
   istniejącego `OPENAI_API_KEY` i modelu używanego przez funkcję; jeśli
   dostawca wymaga osobnego włączenia narzędzia lub limitu, wykonać je przed
   testem. Nie dodawać klucza do repozytorium.
2. Uruchomić lokalne funkcje i jako administrator sprawdzić instrukcję
   „oryginalny przepis na szakszukę po arabsku”: dokładnie jeden draft, polski
   tekst, URL w notatce odpowiedzi i najwyżej jedno zdjęcie.
3. Sprawdzić stronę bez zdjęcia, z blokadą pobierania oraz z obrazem poza
   limitem: draft nadal wraca, `source_image` jest puste, a ostrzeżenie jest
   czytelne.
4. Powtórzyć żądanie jako user, premium, gość i z wygasłą sesją; potwierdzić
   brak wywołania modelu, wyszukiwania, Storage i kredytów oraz kody
   `401/403`.
5. Sprawdzić brak wiarygodnego wyniku, timeout, niedostępną stronę, SSRF,
   drugi klik równolegle oraz wygasłą sesję. Zapisać status ręcznej
   weryfikacji jako `PASS`, `FAIL`, `NIE_WYKONANO` albo
   `WYMAGA_WERYFIKACJI`; nie wdrażać zdalnie.

## Założenia

- Wyszukiwanie web realizuje dostawca już używany przez OpenAI, bez nowego
  sekretu; jeżeli konto nie ma tej zdolności, konfiguracja dostawcy jest
  czynnością ręczną, a nie zmianą wymagań historyjki.
- Jedno żądanie wybiera jeden przepis i nie zwraca kandydatów.
- Obraz jest transportowany tymczasowo jako base64, a frontend zamienia go na
  `File` i korzysta z istniejącego uploadu po utworzeniu przepisu.
- Brak obrazu nie jest błędem draftu; źródło i ostrzeżenia nie są zapisywane.
- Nie dodajemy kredytu, tabeli, RPC ani osobnego pola `source` w `recipes`.
