# PS-177 — plan implementacji API

## Zakres

PS-177 nie dodaje endpointu, migracji, RPC, Edge Function, kontraktu DTO ani
zmiany RLS. Pasek odczytuje lokalny stan utrzymywany przez istniejący
`CookingProgressService` pod kluczem `pycha:cooking-mode:progress:v1`.

Istniejące odczyty szczegółów pozostają bez zmian:

- prywatne szczegóły używają `RecipesService.getRecipeById(...)`;
- szczegóły explore używają `ExploreRecipesService.getExploreRecipeById(...)`;
- dostęp i role pozostają takie jak obecnie;
- nie dodawać dodatkowego GET, zapisu postępu, synchronizacji serwerowej ani
  wywołania API przy wejściu z paska do trybu „Gotuj”.

Identyfikatorem zapisu jest finalne `recipe.id` wariantu zwrócone przez
istniejący GET, niezależnie od prefiksu trasy i konta. Lokalny zapis nie może
blokować ładowania szczegółów ani zmieniać obsługi błędów i utraty dostępu.

## Granice odpowiedzialności

`CookingProgressService` pozostaje jedynym źródłem timerów, czasu bieżącego,
stanów `running`/`paused`/`finished`, synchronizacji kart i sygnałów końca.
Warstwa API nie waliduje, nie przechowuje i nie resetuje stanu paska.

Komponent szczegółów może czytać stan po udanym GET, ale nie powinien wywoływać
operacji sterujących timerem. Pauza, wznowienie, zatrzymanie, zmiana czasu,
start i reset pozostają wyłącznie w trybie „Gotuj”.

## Weryfikacja API

Nie są wymagane testy `deno test`, ponieważ historyjka nie zmienia funkcji
Deno ani danych backendowych. W testach Vitest szczegółów potwierdzić:

- prywatny i explore wykonują wyłącznie dotychczasowy GET;
- pasek korzysta z lokalnego zapisu po udanym ładowaniu wariantu;
- brak, uszkodzenie lub niedostępność `localStorage` nie blokuje GET ani treści;
- zmiana wariantu nie pobiera timera poprzedniego wariantu;
- wejście z paska nie dodaje endpointu i zachowuje istniejącą trasę oraz
  `?variant=`.

Po implementacji uruchomić odpowiednie specyfikacje Vitest, `npm run lint` oraz
`npm run build`.

## Czynności ręczne

Po implementacji sprawdzić w przeglądarce oba szczegóły:
`/recipes/...` i `/explore/recipes/...`, przy szerokości 1280 px oraz 375 px:

1. utworzyć w trybie „Gotuj” timer działający, wstrzymany i zakończony, po
   czym wrócić na szczegóły właściwego wariantu;
2. potwierdzić brak paska bez timerów, obecność dla samych wstrzymanych lub
   zakończonych oraz brak paska na innym wariancie i innym przepisie;
3. przewinąć do składników i kroków, sprawdzając przyklejenie pod właściwym
   nagłówkiem oraz brak zasłaniania App Shell, dolnego paska i stopki;
4. wejść z paska do „Gotuj” i sprawdzić zapamiętany krok, tę samą trasę oraz
   `?variant=`;
5. potwierdzić, że pasek nie ma sterowania timerem, a zamknięcie i reset w
   trybie usuwają timer z paska po powrocie;
6. sprawdzić gościa oraz dostępne role zalogowane, odświeżenie, login/logout
   z zachowanym dostępem i dwie karty;
7. sprawdzić brak globalnego paska na planie, zakupach, książkach, explore,
   trybie „Gotuj” i innych stronach;
8. sprawdzić brak paska podczas ładowania, błędu i braku dostępu oraz powrót
   po ponownym uzyskaniu dostępu.

Dźwięk, wibrację i zachowanie przy zgaszonym ekranie oznaczyć
`NIE_WYKONANO`, jeśli automatyczna przeglądarka nie daje wiarygodnej
weryfikacji.

## Założenia i rekomendacje

- Brak zmian backendowych jest zgodny z zakresem PS-177 i istniejącym modelem
  PS-176; rekomendowane jest nie tworzyć pustej warstwy API.
- Dostęp do szczegółów nadal rozstrzyga istniejący GET, a lokalny zapis jest
  używany dopiero po udanym odczycie wariantu.
- Nie zmieniać kontraktów, RLS, `recipe_detail_visits` ani analityki; wejście do
  trybu zachowuje miernik PS-171.
- Przyszła synchronizacja postępu na koncie powinna być osobną historyjką.

## Historia zmian wymagań

Brak zmian historyjki PS-177.
