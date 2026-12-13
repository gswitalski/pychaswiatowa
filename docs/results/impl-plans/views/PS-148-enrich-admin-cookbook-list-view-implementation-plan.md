# PS-148 — plan implementacji widoków

## Cel i miejsce zmiany

Rozszerzyć istniejącą tabelę `/admin/cookbooks` o miniaturę zapisanej okładki,
podtytuł i liczbę pozycji spisu, bez zmiany kolejności, akcji, nawigacji,
stanów ładowania, pustej listy ani błędu. Widok korzysta wyłącznie z
`AdminApiService` i wspólnego DTO; nie odczytuje tabel Supabase bezpośrednio.

## Pliki i komponenty

- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.ts` —
  helper do URL-a okładki oraz sygnał zbioru błędów ładowania obrazów.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.html` —
  kolumny okładki, tytułu z podtytułem i licznika.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.scss` —
  miniatura, placeholder, układ tekstu i responsywność istniejącego wrappera.
- `src/app/pages/admin/admin-cookbooks/admin-cookbooks-page.component.spec.ts`
  — testy renderowania, źródeł obrazu, błędów oraz zachowania akcji i stanów.
- `src/app/core/services/admin-api.service.ts/.spec.ts` — bez zmiany ścieżki;
  tylko typowanie nowego payloadu, jeśli test serwisu tego wymaga.
- `shared/contracts/types.ts` — użyć typu wiersza listy dodanego przez plan
  API; wspólny typ tworzenia, edycji i szczegółów pozostaje bez zmian.

Nie dodawać trasy, komponentu publicznego, paginacji, filtrowania, sortowania,
nowych uprawnień ani zmiany szczegółów książki.

## Układ i zachowanie wiersza

Rekomendowany układ tabeli:

1. `Okładka` — stała mała komórka z obrazem lub placeholderem;
2. `Tytuł` — istniejący link oraz pod nim podtytuł albo `—`;
3. `Opis` — istniejące pole;
4. `Przepisy` — `recipes_count`;
5. istniejące flagi publikacji/promocji i akcje.

Zachować istniejące linki, etykiety ARIA, `mat-slide-toggle`, przyciski edycji
i usuwania oraz `track row.id`. Licznik renderować jako nieujemną liczbę
całkowitą; zero jest poprawną wartością i nie może być zastępowane kreską.
Podtytuł po `trim()` pusty lub brakujący pokazuje `—`, bez modyfikowania
wartości w DTO.

## Miniatura i źródła obrazu

Wzorować helper na `recipeImageUrl()` i `coverImageUrl()` z
`admin-cookbook-detail-page.component.ts`:

- brak lub biała ścieżka → brak URL-a i placeholder;
- `http://` albo `https://` → użyć bez zmian;
- inna ścieżka → `supabase.storage.from('recipe-images').getPublicUrl(path)`;
- pusty wynik URL-a → placeholder;
- `error` na `<img>` zapisuje identyfikator książki w zbiorze błędów i
  wyświetla placeholder tylko w tym wierszu.

Placeholder powinien być dostępny: `mat-icon` z `aria-hidden="true"` oraz
tekst/atrybut opisujący brak dostępnej okładki, jeśli sam obraz nie ma
informacyjnego altu. Obraz dekoracyjny może mieć `alt=""`; tytuł i podtytuł
pozostają dostępne jako tekst w wierszu. Błąd jednego obrazu nie ustawia błędu
listy i nie ukrywa pozostałych danych.

Po ponownym pobraniu listy wyczyścić zbiór błędów obrazów, aby ponowna próba
nie była trwale blokowana. Nie dodawać osobnego requestu dla każdej okładki;
`getPublicUrl` tylko buduje adres.

## Stany istniejące i kompatybilność

Nie zmieniać warunków `isInitialLoading`, `isRefreshing`, `errorMessage`,
pustej listy ani obsługi 401/403. Podczas odświeżania pozostawić poprzednie
wiersze i istniejącą klasę `refreshing`. Po błędzie pobrania pokazać
dotychczasowe „Ponów”, a błąd danych agregatu ma przyjść jako błąd całej listy,
nie jako `recipes_count = 0`.

Widoki publiczne i ekran szczegółów nie korzystają z nowych pól listy i nie
powinny być modyfikowane. Istniejące akcje listy nadal używają tego samego
obiektu wiersza i endpointów; dodane dane są tylko do odczytu.

## Testy Vitest

Rozszerzyć `admin-cookbooks-page.component.spec.ts` zgodnie z GWT **1–7**:

- podtytuł, kreska dla pustego/białego podtytułu, zero i dodatni licznik:
  1, 2, 4;
- ścieżka Storage rozwiązuje się przez bucket `recipe-images`, HTTP(S)
  pozostaje niezmieniony, a brak URL-a daje placeholder: 3, 4;
- błąd `img` pokazuje placeholder tylko dla właściwego wiersza i nie usuwa
  tytułu, licznika ani innych książek: 4;
- po ponowieniu listy można ponownie wyświetlić obraz, a błąd pobrania nadal
  pokazuje komunikat i „Ponów”: 4, 6;
- kolejność DOM pozostaje kolejnością odpowiedzi, bez nowych kontrolek
  paginacji; link, edycja, usuwanie i oba przełączniki nadal działają: 6;
- brak sesji/rola nieadmina zachowują dotychczasową nawigację 401/403: 7.

Dodać/aktualizować testy `AdminApiService`, jeśli istniejący plik weryfikuje
kształt odpowiedzi `getCookbooks`; sprawdzić, że metoda nadal wywołuje
`admin/cookbooks` przez GET i propaguje błąd. Importować `zone.js` zgodnie z
regułami testów Angular i używać `NoopAnimationsModule`.

Uruchomić odpowiednie testy Vitest, lint i `npm run build`. Nie tworzyć ani nie
uruchamiać Playwright/E2E.

## Czynności ręczne

Po uruchomieniu `npm start` i lokalnego API wejść na
`http://localhost:4200/login`, zalogować konto administratora z `.env.local`
(bez zapisywania danych uwierzytelniających) i przejść do
`/admin/cookbooks`:

1. Przy szerokości 1280 px sprawdzić książkę z okładką Storage, adresem HTTP(S),
   brakiem okładki, pustym podtytułem, licznikiem 0 i licznikiem dodatnim.
   Potwierdzić placeholder po błędzie obrazu i widoczność pozostałych danych.
2. Sprawdzić książkę z czterema przypisaniami, w tym wariantami, pozycją
   niepubliczną i logicznie usuniętą; po usunięciu przypisania odświeżyć listę
   i potwierdzić 4 → 3.
3. Sprawdzić stan pustej listy, błąd pobierania z „Ponów”, odświeżanie z
   zachowaniem treści oraz kolejność przy równym `created_at`.
4. Wykonać istniejące akcje: otwarcie, edycję, publikację, promocję i
   usunięcie. Potwierdzić brak zmiany publicznego widoku książki.
5. Przy wąskim ekranie (375 px) potwierdzić, że tabela może przewijać się
   poziomo bez obcinania informacji i akcji; nie dodawać nowych kontrolek.
6. Powtórzyć wejście bez roli administratora zgodnie z konwencją. Statusy
   zapisać jako `PASS`, `FAIL`, `NIE_WYKONANO` lub
   `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Obraz pozostaje dekoracyjny, ponieważ tekst tytułu/podtytułu identyfikuje
  książkę; placeholder musi jednak być czytelny dla technologii asystujących.
- `cover_image_path` jest źródłem prawdy niezależnie od `cover_recipe_id`.
  Widok nie rekonstruuje okładki z przepisu i nie pobiera szczegółów książek.
- Wąski ekran zachowuje obecny wzorzec `overflow-x: auto`; preferowane jest
  czytelne przewijanie tabeli zamiast ukrywania kolumn lub dodawania sortowania.
- Pusty podtytuł (także same białe znaki) pokazuje `—`, ale nie zmienia ani
  nie zapisuje danych.

## Historia zmian wymagań

Brak zmian historyjki PS-148. Plan doprecyzowuje wyłącznie układ kolumn,
fallback obrazu, obsługę błędu miniatury i weryfikację wąskiego ekranu.
