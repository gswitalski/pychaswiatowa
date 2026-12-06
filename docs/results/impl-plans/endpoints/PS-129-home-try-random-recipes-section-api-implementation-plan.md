# PS-129 — plan implementacji API

## Cel i decyzja architektoniczna

Dodać opcjonalnie uwierzytelniony odczyt losowych dań dla sekcji „Wypróbuj” na stronie głównej. API jest potrzebne: obecny `GET /public/recipes` i feed nie przyjmują zestawu kart „Najnowszych”, nie wykluczają całej grupy wariantów po dowolnej wersji, a filtrowanie kolekcji i ulubionych po stronie Angulara wymagałoby pobrania nadmiarowych danych oraz omijałoby reguły backendu. Logika widoczności, wykluczeń i grupowania pozostaje w Edge Function.

## Zakres zmian

### Endpoint i kontrakt

- Dodać `GET /public/recipes/try` w funkcji `public`, przed trasą `/public/recipes/{id}`.
- Parametry query:
  - `limit` opcjonalny, domyślnie `8`, dozwolony zakres `1..8`;
  - `exclude_ids` opcjonalny, powtarzalny parametr z numerycznymi ID kart pokazanych przez „Najnowsze”, maksymalnie `16`.
- Odpowiedź: `CursorPaginatedResponseDto<PublicRecipeListItemDto>` nie jest potrzebna; użyć prostego `{ data: PublicRecipeListItemDto[] }`, ponieważ wynik jest jednorazowy i bez paginacji.
- Rozszerzyć `shared/contracts/types.ts` o kontrakt odpowiedzi, jeśli obecne typy nie wystarczą. DTO kart pozostaje zgodne z istniejącym mapowaniem; API zwraca reprezentanta grupy, metadane wariantów i `is_owner`.
- Odpowiedź anonimowa musi mieć `Cache-Control: no-store`, aby każde otwarcie losowało nowy zestaw. Dla zalogowanych również `no-store`.

### Serwis i reguły danych

W `public.service.ts` dodać osobną funkcję serwisową oraz małe, testowalne funkcje czystej logiki:

1. Pobierz aktywne rekordy z `recipe_details` i ogranicz widoczność:
   - gość: `visibility = PUBLIC`;
   - zalogowany: `visibility = PUBLIC OR user_id = auth user`;
   - zawsze `deleted_at IS NULL`;
   - cudze `SHARED` nie mogą wejść; własne rekordy każdej widoczności mogą wejść;
   - administrator nie dostaje dodatkowego dostępu do cudzych prywatnych rekordów.
2. Dla zalogowanego pobierz z `user_recipe_flags` ulubione rekordy użytkownika oraz z `recipe_collections` tylko powiązania z kolekcjami użytkownika. Sam `is_want_to_try` nie jest filtrem. Awaria tych odczytów jest błędem endpointu, a nie cichym dopuszczeniem przepisów.
3. Rozszerz wykluczenia `exclude_ids` do kluczy rodzin wariantów; wyklucz rodzinę, gdy dowolny jej rekord jest na karcie „Najnowszych”, ulubiony albo znajduje się w kolekcji użytkownika. Dla gościa stosuj tylko rodziny z `exclude_ids`.
4. Grupuj kandydatów przez istniejącą regułę `recipe_family_id`, z fallbackiem `recipe:{id}`. Dwa rekordy różnych właścicieli pozostają odrębnymi daniami. W rodzinie wybierz reprezentanta zgodnie z istniejącym standardem: `is_default DESC`, następnie `sort_order`, następnie `id`.
5. Wymieszaj pozostałe grupy na serwerze i zwróć maksymalnie osiem grup. Nie sortuj deterministycznie po dacie; każde nowe żądanie ma otrzymać nowy zestaw. Nie ujawniaj `is_want_to_try` ani danych cudzych kolekcji.
6. Zbuduj DTO tak jak dla istniejących list: profile autorów bulkowo, kategoria, obraz, metadane wariantów, `is_owner`; `in_my_collections` dla wyniku powinno być `false`, bo przepisy z kolekcji są wykluczone. Przy braku kandydatów zwróć `{ data: [] }`, nie błąd.

Preferowany jest odczyt przez istniejący `recipe_details` i service-role client Edge Function. Nie dodawać bezpośredniego odczytu Supabase do frontendu. Jeśli planowana implementacja okaże się zbyt kosztowna dla dużej liczby rekordów, dodać RPC security-definer wyłącznie dla `service_role`, z jawnym `REVOKE` dla `public, anon, authenticated`; RPC nie może być wywoływane bezpośrednio przez Angulara.

### Handler, walidacja i typy

- W `public.types.ts` dodać typ parametrów losowania.
- W `public.handlers.ts` dodać schemat Zod: liczby dodatnie, maksymalnie osiem, maksymalnie szesnaście ID, odrzucenie niepoprawnych i powtórzonych ID po normalizacji.
- Obsłużyć opcjonalny JWT tak jak istniejący publiczny odczyt; rola admina pochodzi wyłącznie z `app_metadata`, ale nie zmienia widoczności cudzych prywatnych przepisów.
- Zachować wspólny format błędów `{ code, message, details }` i logować kontekst bez danych wrażliwych.
- W `public/index.ts` nie dodawać logiki domenowej.

## Testy

- `deno test` dla funkcji czystej: limit ośmiu, brak duplikatów rodzin, reprezentant domyślny, wykluczenie rodziny po dowolnej wersji, dwóch autorów o tej samej nazwie jako dwa dania, stabilne zachowanie przy pustej puli.
- Testy serwisu/handlera: gość widzi tylko publiczne; użytkownik widzi publiczne i własne; cudze `PRIVATE`/`SHARED` odpadają; ulubione i wszystkie kolekcje odpadają; „Chcę wypróbować” zostaje; `exclude_ids` usuwa całe rodziny; błąd odczytu danych jest błędem API.
- Test kontraktu i walidacji: domyślny limit, zakres limitu, maksymalnie 16 wykluczeń, błędne ID.
- Nie dodawać testów E2E.

## Czynności ręczne

1. Uruchomić lokalne Supabase i zastosować migracje, jeśli implementacja doda migrację/RPC.
2. Wygenerować lub zaktualizować `shared/types/database.types.ts` oraz `supabase/functions/_shared/database.types.ts`, gdy zmieni się schemat bazy.
3. Uruchomić `supabase functions serve public`.
4. Wykonać ręcznie żądanie anonimowe bez `exclude_ids` i sprawdzić maksymalnie osiem publicznych kart oraz brak cache.
5. Wykonać żądanie anonimowe z ID „Najnowszych” i sprawdzić brak pokrycia rodzin wariantów.
6. Zalogować się użytkownikiem testowym z lokalnego `.env.local` i sprawdzić publiczne oraz własne rekordy.
7. Przygotować dane testowe: ulubione, przepis tylko „Chcę wypróbować”, przepis w nieulubionej kolekcji, kilka wariantów i cudze `SHARED`/`PRIVATE`.
8. Sprawdzić, że ulubione, kolekcje i całe rodziny wariantów są wykluczane, a samo „Chcę wypróbować” nie jest wykluczane.
9. Sprawdzić, że administrator nie widzi cudzych prywatnych przepisów.
10. Powtórzyć identyczne żądanie kilka razy i potwierdzić, że wynik może być różny, ale nigdy nie przekracza ośmiu kart ani nie zawiera duplikatów rodzin.
11. Uruchomić testy `deno test` dla funkcji `public`.
12. Po integracji uruchomić `ng lint` i `ng build`; nie uruchamiać E2E.

## Założenia i rekomendacje

- „Losowe” oznacza losowanie po grupach wariantów na każde żądanie, bez zapamiętywania i bez przycisku ponownego losowania.
- `exclude_ids` pochodzi wyłącznie z aktualnie pokazanych kart „Najnowszych”; przy ich błędzie frontend wysyła pustą listę.
- API zwraca zwykłą listę, bo sekcja nie ma paginacji ani „zobacz więcej”.
- Błąd API sekcji nie może zmienić odpowiedzi ani stanu „Najnowszych”.
- Preferowana jest rozbudowa istniejącej funkcji `public`, nie nowa Edge Function, aby zachować wspólną autoryzację, DTO i obsługę błędów.
