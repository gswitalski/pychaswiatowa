# PS-176 — plan implementacji API

## Zakres

Nie dotyczy: PS-176 nie dodaje endpointu, migracji, RPC, Edge Function,
kontraktu DTO ani zapisu postępu w bazie. Trwałość kroku i timerów ma być
lokalna dla tej przeglądarki i wspólna dla osób korzystających z niej, bez
powiązania z kontem.

Istniejące odczyty przepisu pozostają bez zmian:

- prywatny tryb korzysta z `RecipesService.getRecipeById(...)`;
- tryb explore korzysta z `ExploreRecipesService.getExploreRecipeById(...)`;
- oba wywołania zachowują `{ recordVisit: false }`;
- dostęp pozostaje taki sam jak w PS-171: gość na publicznym przepisie oraz
  zalogowane role `user`, `premium` i `admin`.

Nie modyfikować `shared/contracts/types.ts`, typów bazy, RLS `recipes`,
migracji, funkcji Supabase ani serwisów API. Nie dodawać synchronizacji
serwerowej ani obsługi postępu po innym urządzeniu.

## Granice odpowiedzialności

Logika lokalnego zapisu należy do komponentu trybu gotowania lub wydzielonej
frontendowej funkcji pomocniczej, jeśli uprości to testowanie. API nie
przechowuje ani nie waliduje:

- numeru bieżącego kroku;
- listy timerów i ich stanów;
- znaczników czasu, pozostałego czasu ani sygnałów końca;
- resetu wariantu i synchronizacji kart.

Kluczem zapisu powinno być stabilne `recipe.id` wczytanego wariantu, a nie
konto, ścieżka `/recipes`/`/explore` ani numer kroku w URL. Odczyt lub zapis
lokalny nie może być warunkiem wykonania istniejącego GET przepisu.

## Weryfikacja API

Nie są wymagane testy `deno test`, ponieważ historyjka nie zmienia funkcji
Deno. W testach komponentu Vitest należy potwierdzić brak nowych wywołań API:

- oba konteksty nadal wykonują dokładnie jeden istniejący GET z
  `recordVisit: false`;
- odświeżenie, ponowne „Gotuj”, zmiana wariantu, login/logout i synchronizacja
  kart nie powodują dodatkowego endpointu;
- uszkodzony lub niedostępny zapis lokalny nie blokuje udanego GET;
- reset usuwa tylko lokalny zapis bieżącego wariantu.

Po implementacji uruchomić zmienioną specyfikację Vitest, `npm run lint` oraz
`npm run build`.

## Czynności ręczne

Po implementacji sprawdzić w przeglądarce oba adresy trybu (`/recipes/.../cooking`
i `/explore/recipes/.../cooking`) przy szerokości 1280 px oraz 375 px:

1. wejść jako gość na publiczny przepis oraz jako dostępne role zalogowane;
2. zapisać dalszy krok, timer działający i wstrzymany, wyjść do szczegółów,
   odczekać i ponownie otworzyć „Gotuj”;
3. odświeżyć stronę, zamknąć kartę i otworzyć wariant ponownie;
4. przełączyć wariant, sprawdzając niezależne zapisy;
5. użyć „Zacznij od nowa”, anulować i potwierdzić reset;
6. otworzyć dwie karty i sprawdzić zmianę kroku/timera bez ręcznego odświeżenia;
7. zalogować się i wylogować na publicznym przepisie oraz sprawdzić zachowanie
   po utracie dostępu do prywatnego przepisu.

Sygnał dźwiękowy, wibrację i zachowanie przy zgaszonym ekranie oznaczyć
`NIE_WYKONANO`, jeśli automatyczna przeglądarka nie daje wiarygodnej
weryfikacji. Nie testować osobno żadnego API, ponieważ nie powstaje.

## Założenia i rekomendacje

- Brak zmian API jest zgodny z zakresem historyjki i istniejącą decyzją
  „brak dziennika w bazie”; rekomendowane jest nie tworzyć pustej warstwy
  backendowej.
- Dostęp do przepisu nadal rozstrzyga istniejący GET. Lokalny zapis może
  pozostać w przeglądarce po utracie dostępu i ma zostać użyty dopiero po
  ponownym uzyskaniu dostępu.
- Ewentualne przyszłe zapisanie postępu na koncie powinno być osobną
  historyjką z nowym kontraktem i RLS, poza PS-176.

## Historia zmian wymagań

Brak zmian historyjki PS-176.
