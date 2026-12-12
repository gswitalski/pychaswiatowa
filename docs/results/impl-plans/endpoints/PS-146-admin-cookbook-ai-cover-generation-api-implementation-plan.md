# PS-146 — plan implementacji API

## Cel

Dodać administratorowi generowanie i zatwierdzanie tymczasowej okładki AI dla
książki. Generowanie nie zapisuje danych; zapis następuje dopiero po osobnym
zatwierdzeniu i obejmuje Storage oraz atomową aktualizację książki.

## Pliki i obiekty

- `supabase/functions/admin/admin.handlers.ts`
- `supabase/functions/admin/admin.service.ts`
- `supabase/functions/admin/admin.types.ts`
- `supabase/functions/admin/admin-cookbook-ai-cover.service.ts` (prompt,
  Gemini, dekodowanie/walidacja obrazu, analiza koloru)
- `supabase/functions/_shared/gemini-image.ts` albo równoważne wydzielenie
  istniejącego klienta z `ai.service.ts`
- `supabase/functions/admin/admin-cookbooks-ai-cover.test.ts`
- `supabase/functions/admin/admin-cookbooks.handlers.test.ts`
- `supabase/functions/admin/admin-cookbooks.service.test.ts`
- `shared/contracts/types.ts`
- nowa migracja `supabase/migrations/{timestamp}_ps146_admin_cookbook_ai_cover.sql`

Istniejąca funkcja `admin`, klient service-role, bucket `recipe-images` i
istniejące `admin_get_cookbook_with_recipes` pozostają punktem integracji.

## Endpointy

### `POST /admin/cookbooks/{id}/ai-cover/generate`

JWT i rola `app_metadata.app_role = admin`; body `{}`. Handler waliduje
identyfikator, autoryzuje przed pobraniem danych i zwraca:

```text
{
  data: {
    image: { mime_type: "image/jpeg"|"image/png"|"image/webp", data_base64: string }
  }
}
```

Serwis pobiera książkę oraz pozycje spisu przez istniejący RPC, filtruje
usunięte rekordy, deduplikuje nazwy i ogranicza je do pierwszych 20. Prompt
zawiera tytuł, podtytuł, opis, nazwy oraz wymaganie obrazu bez tekstu i
jednego naturalnego zdjęcia (jedna ostrość i oświetlenie, bez podziału, pasów,
gradientów i sztucznego rozmycia) z motywem w dolnych 2/3 kadru i górną 1/3
jako naturalną, w miarę jednolitą częścią sceny.
Wywołuje Nano Banana przez istniejący klient Gemini: model
`gemini-3-pro-image-preview`, klucz `GEMINI_API_KEY`, REST `generateContent`,
`responseModalities: ["TEXT", "IMAGE"]` i obraz z
`candidates[0].content.parts[].inlineData`. Nie dodawać `aspectRatio`, bo
istniejące generowanie zdjęć przepisów go nie ustawia. Wspólny klient,
parsowanie odpowiedzi i timeout należy wydzielić z `ai.service.ts` i
reużywać w obu ścieżkach zamiast duplikować fetch.

Przed zwróceniem wynik jest dekodowany i sprawdzany: JPEG/PNG/WebP, niepusty,
nie większy niż 10 MB oraz poprawny obraz. Timeout wywołania Gemini wynosi
90 sekund (`GEMINI_API_TIMEOUT_MS`), bez automatycznych ponowień. Brak klucza, błąd dostawcy,
timeout i niepoprawny wynik mapują się na komunikat „Nie udało się wygenerować
okładki.”.

Backend nie dekoduje obrazu i nie liczy luminancji z surowych bajtów. Generowanie
zwraca tylko obraz; przeglądarka oblicza `title_color` na canvasie w kadrze 3:4
jak `object-fit: cover` i dołącza go przy zatwierdzeniu.

### `POST /admin/cookbooks/{id}/ai-cover`

Body:

- `image`: `mime_type` i `data_base64`;
- `title_color`: `#RRGGBB`.

Handler waliduje JSON, rozmiar base64, MIME i `title_color` jako `#RRGGBB`.
Serwis nie dekoduje obrazu ani nie porównuje luminancji; zapisuje zweryfikowany
kolor przesłany przez przeglądarkę.

Obraz jest uploadowany do `recipe-images` jako
`cookbooks/{id}/cover_{timestamp}.{jpg|png|webp}`. Następnie nowa procedura
`admin_set_cookbook_ai_cover` w jednej transakcji blokuje książkę, ustawia
ścieżkę, kolor i `cover_recipe_id = NULL`, zwracając poprzednią ścieżkę.
Błąd RPC usuwa nowy plik i pozostawia poprzedni stan. Po sukcesie usuwany jest
poprzedni plik, chyba że jest adresem zdalnym; błąd sprzątania jest tylko
logowany. Odpowiedź zwraca `AdminCookbookDetailsDto`.

Procedura ma `security definer`, `set search_path = public`, `revoke all` dla
`public`, `anon`, `authenticated`, jawny `grant` wyłącznie dla
`service_role` oraz migracyjny test `has_function_privilege`.

## Kontrakty, błędy i routing

W `shared/contracts/types.ts` dodać DTO żądania generowania, obrazu,
odpowiedzi generowania, żądania zatwierdzenia i odpowiedzi zatwierdzenia.
Router umieszcza ścieżki AI-cover przed ogólną ścieżką `/cookbooks/{id}`.

- `400` — niepoprawny JSON, MIME, base64, rozmiar lub kolor;
- `401` — brak/wygasły JWT;
- `403` — rola inna niż `admin`;
- `404` — książka nie istnieje;
- `408` lub `500` — timeout/błąd dostawcy podczas generowania;
- `500` — błąd uploadu lub RPC; dla zapisu komunikat
  „Nie udało się zapisać okładki.”.

Nie dodawać kredytów, limitów AI, RLS tabel ani pliku tymczasowego w Storage.
Dane obrazu pozostają w pamięci i w odpowiedziach/żądaniach base64.

## Testy `deno test`

Odwołać testy do scenariuszy **1–12**: autoryzacja i brak wywołania dostawcy
(**1, 11**), prompt z deduplikacją i limitem 20 (**2, 3**), timeout i błędy
dostawcy (**7**), walidacja MIME/rozmiaru/base64 (**7, 8**), kadrowanie,
luminancja i kontrast (**4**), blokada i atomowa aktualizacja z `NULL`
(**5, 9, 10**), sprzątanie nowego/starego pliku (**5, 8**), brak książki
(**7, 11**) oraz brak uprawnień procedury. Wspólny klient Gemini i dostawcę
zastąpić atrapą; sprawdzić format `inlineData`, timeout 90 sekund i walidację
`title_color` bez dekodowania obrazu w backendzie.
Uruchomić `deno lint` i `deno check` zmienionej funkcji; bez E2E.

## Czynności ręczne

1. Ustawić istniejący `GEMINI_API_KEY` w lokalnym środowisku Supabase; nie
   dodawać nowego klucza, sekretu ani zmiennej modelu. Zweryfikować dostęp
   projektu Gemini do `gemini-3-pro-image-preview`.
2. Uruchomić funkcję `admin` i sprawdzić generowanie książki tylko z tytułem,
   ponowienie, timeout/brak klucza oraz odpowiedź z obrazem w formacie
   zwróconym przez Nano Banana.
3. Zatwierdzić obraz, sprawdzić ścieżkę w bucketcie, `title_color`,
   `cover_recipe_id = NULL`, usunięcie starego pliku i zachowanie starego
   stanu po błędzie RPC; dla zdalnej starej ścieżki potwierdzić brak usuwania.
4. Powtórzyć generowanie i zapis jako user, premium i gość; potwierdzić
   `401/403` oraz brak ruchu w Storage, bazie i u dostawcy.
5. Sprawdzić obraz ponad 10 MB, nieobsługiwany format, zły kolor i przekroczenie
   90 sekund. Zapisać status ręcznej weryfikacji zgodnie z konwencją.

## Założenia

- Nano Banana używa istniejącego modelu `gemini-3-pro-image-preview`,
  `GEMINI_API_KEY`, formatu `inlineData` i timeoutu 90 sekund; nie powstają
  nowe sekrety ani konfiguracja modelu.
- Nie wymusza się proporcji Gemini; plik zachowuje format dostawcy, a UI i
  analiza koloru korzystają z widocznego kadru 3:4 bez dodatkowego kadrowania
  serwerowego i bez pliku tymczasowego.
- 90 sekund jest limitem istniejącego klienta Gemini;
  ponowienie wykonuje wyłącznie administrator przyciskiem.
- Base64 to transport tymczasowy mimo dużego payloadu; backend waliduje obraz
  transportowo oraz format `title_color`, ale nie dekoduje obrazu do luminancji.
