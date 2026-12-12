# PS-143 — plan implementacji API

## Cel i decyzja architektoniczna

Dodać opcjonalnie uwierzytelniony odczyt promowanych książek kucharskich do
istniejącej funkcji Edge `public`. Endpoint będzie dostępny dla gościa i
każdego konta, użyje klienta `service_role`, a Angular nie będzie czytał tabeli
`cookbooks` bezpośrednio. Rekomendowany endpoint to `GET
/public/cookbooks/promoted`; wspólna funkcja zachowuje istniejące CORS,
obsługę błędów i kanał autoryzacji.

## Zakres zmian

### Endpoint i kontrakt

- Dodać trasę `GET /public/cookbooks/promoted` w `public.handlers.ts` przed
  trasami przepisów oraz handler wywołujący serwis.
- Odpowiedź ma postać `{ data: PublicPromotedCookbookDto[] }`, bez paginacji i
  bez parametru limitu. DTO zawiera wyłącznie `id`, `title`, `subtitle`,
  `title_color` i `cover_image_path`.
- Dodać typ DTO i odpowiedzi do `shared/contracts/types.ts`; typy bazy
  pozostają generowane z istniejącego schematu.
- Odpowiedź sukcesu z pustą listą jest poprawna. Dla tej publicznej, wspólnej
  puli można zachować cache funkcji, ale implementacja ma nie cache'ować
  losowania między żądaniami, gdy kwalifikuje się więcej niż osiem rekordów
  (odpowiedź otrzyma `Cache-Control: no-store`).

### Reguła puli i wyboru

W `public.service.ts` dodać funkcję `getPromotedCookbooks` oraz czyste
funkcje selekcji możliwe do testowania bez Supabase:

1. Pobierać z `cookbooks` tylko potrzebne kolumny, przez klienta
   `service_role`, z warunkami `is_published = true`, `is_promoted = true`.
2. Kwalifikować rekord, gdy `cover_image_path` po `trim()` nie jest pusty.
   Zwracana ścieżka powinna być już obcięta; `cover_recipe_id` nie zastępuje
   ścieżki. Nie sprawdzać istnienia pliku ani widoczności przepisu źródłowego.
3. Gdy po filtrze pozostaje najwyżej osiem rekordów, sortować malejąco po
   `created_at`, a przy remisie malejąco po `id`, bez losowania.
4. Gdy pozostaje więcej niż osiem, wykonać na serwerze losowanie Fishera-Yatesa
   i zwrócić dokładnie osiem w kolejności losowania. Przeglądarka dostaje
   gotowy wynik i nie tasuje go ponownie.
5. Błąd odczytu tabeli ma być błędem endpointu; nie zwracać częściowych danych.
   Nie dodawać polityk RLS ani uprawnień `anon`/`authenticated` do tabeli.

### Walidacja, routing i błędy

- Endpoint nie wymaga JWT, ale obecność lub brak JWT nie może zmienić puli.
- Zachować format `{ code, message, details }`, logować wyłącznie techniczny
  kontekst i liczbę rekordów.
- `public/index.ts` pozostaje bez logiki domenowej.
- Nie dodawać migracji ani RPC: istniejące kolumny i dostęp `service_role`
  wystarczają do pierwszej implementacji. Ewentualny indeks może być osobną
  optymalizacją po pomiarze, poza zakresem PS-143.

## Testy

- Testy czystej selekcji: trim ścieżki, odrzucenie pustej/null, wymaganie obu
  flag, brak wpływu `cover_recipe_id`, sortowanie `created_at`/`id`, limit
  ośmiu oraz losowanie wyłącznie przy dziewiątym rekordzie.
- Testy serwisu/handlera: ten sam wynik reguł dla gościa i konta, użycie
  service-role klienta, pusty wynik, propagacja błędu bazy, zachowanie
  obciętej ścieżki i pełnego DTO.
- Test routingu: endpoint działa tylko dla `GET`, nie koliduje z `/recipes`;
  nie dodawać testów E2E ani Playwright.

## Założenia i rekomendacje

1. Nowy endpoint pozostaje w funkcji `public`, ponieważ jest publiczny,
   opcjonalnie uwierzytelniony i korzysta z istniejącego wzorca tej funkcji.
2. Limit oraz losowanie są realizowane w serwisie Edge, a nie w Angularze;
   dzięki temu filtr, limit i kolejność są jedną regułą domenową.
3. DTO nie zawiera opisu, flag ani `cover_recipe_id`, bo widok ich nie
   prezentuje; dodanie ich zwiększałoby publiczny kontrakt bez potrzeby.
4. Ścieżka `http://`/`https://` jest zwracana po trimie i używana bez zmian;
   pozostała ścieżka będzie rozwiązywana przez publiczny bucket
   `recipe-images` po stronie widoku.
5. Brak osobnego sortowania losowego seedem: każde nowe żądanie z pulą ponad
   osiem rekordów losuje niezależnie, a osiem lub mniej pozostaje stabilne.
6. Nazwa sekcji i brak sekcji przy pustej odpowiedzi są odpowiedzialnością
   widoku, nie API.

## Czynności ręczne

1. Uruchomić lokalne Supabase i zastosować migracje, jeśli implementacja
   dodałaby migrację lub indeks; dla rekomendowanego wariantu nie jest to
   wymagane.
2. Wygenerować lub zaktualizować `shared/types/database.types.ts` oraz
   `supabase/functions/_shared/database.types.ts` tylko wtedy, gdy zmieni się
   schemat bazy.
3. Uruchomić `supabase functions serve public`.
4. Przygotować dane: książkę opublikowaną i promowaną z poprawną okładką,
   książkę szkicową, opublikowaną niepromowaną, promowaną bez ścieżki,
   ze ścieżką samych spacji oraz z `cover_recipe_id` bez ścieżki.
5. Wykonać anonimowe żądanie `GET
   http://127.0.0.1:54331/functions/v1/public/cookbooks/promoted` i sprawdzić
   filtr, trim ścieżki, kształt DTO oraz pusty wynik.
6. Powtórzyć żądanie z tokenem konta testowego i potwierdzić identyczną pulę
   oraz identyczny kształt odpowiedzi; nie wypisywać tokenów ani haseł.
7. Utworzyć co najmniej dziewięć kwalifikujących się książek, powtarzać
   żądanie i sprawdzić dokładnie osiem elementów, losową kolejność oraz brak
   losowania po stronie klienta; dla ośmiu lub mniej sprawdzić kolejność
   daty utworzenia i `id`.
8. Sprawdzić ręcznie niedostępny/usunięty plik okładki: API nadal zwraca
   książkę, a błąd obrazu obsługuje widok.
9. Uruchomić testy `deno test` dla funkcji `public`, a po integracji
   `ng lint` i `ng build`; nie uruchamiać E2E.
