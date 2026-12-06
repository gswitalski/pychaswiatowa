# PS-129 — plan implementacji widoków

## Cel

Dodać sekcję „Wypróbuj” na stronie głównej (`/`) między ulubionymi kolekcjami a „Najnowszymi przepisami”, bez zmian w dashboardzie, hero, wyszukiwarce, promocji Premium ani wyglądzie istniejącej sekcji „Najnowsze”. Sekcja korzysta z dedykowanego odczytu API opisanego w planie endpointu.

## Zakres zmian

### Stan strony głównej

- Rozszerzyć klucz stanu landing page o `tryRandom`.
- Dodać do `sectionsConfig` konfigurację sekcji „Najnowsze” bez zmiany jej limitu 16 i sortowania.
- Dodać niezależny stan dla „Wypróbuj”: `data`, `isLoading`, `errorMessage`.
- Pierwsze ładowanie „Wypróbuj” uruchamiać dopiero po udanym zakończeniu „Najnowszych”, przekazując ID kart, które faktycznie są pokazane. Przy błędzie „Najnowszych” bez kart wysłać pustą listę wykluczeń.
- Ponowienie „Najnowszych” z kartami uruchamia nowe losowanie „Wypróbuj”; ponowienie samego „Wypróbuj” nie przeładowuje „Najnowszych”.
- Zachować niezależność od `favoriteCollections`: brak lub błąd kolekcji nie blokuje losowania.
- Anulować/ignorować spóźnione odpowiedzi przy ponowieniach i ponownym wejściu na stronę, analogicznie do istniejącego wzorca klucza żądania.
- Dodać metodę serwisu `getTryRandomRecipes(excludeIds: number[], limit = 8)` wywołującą `GET public/recipes/try`; nie wykonywać `supabase.from` ani logiki filtrującej w Angularze.

### Szablon i komponent sekcji

- W `landing-page.component.html` umieścić sekcję po `pych-favorite-collections-section`, przed „Najnowszymi”.
- Renderować ją, gdy trwa ładowanie, wystąpił błąd albo istnieją karty; po udanej odpowiedzi z pustą listą nie renderować niczego. Dzięki temu zero wyników nie pokazuje pustego komunikatu.
- Użyć istniejącego `PublicRecipesSectionComponent` lub rozszerzyć go o wejście pozwalające wyłączyć empty state dla sekcji, która ma być ukryta przy zerze. Nie zmieniać zachowania „Najnowszych”.
- Tytuł przekazać jako dokładnie „Wypróbuj”.
- Karty mapować przez `mapPublicRecipeToCardData`, z `routeType="public"` i tym samym linkiem `/explore/recipes/:id-:slug` co „Najnowsze”. Nie dodawać akcji serduszka, „Chcę wypróbować”, menu ani przycisku „losuj ponownie”.
- Własny niepubliczny przepis pozostaje kartą publicznego odczytu i korzysta z istniejącego routingu szczegółów; backend gwarantuje dostęp autorowi.

### Ładowanie, błąd i responsywność

- Szkielety pokazywać podczas oczekiwania na „Najnowsze” oraz podczas pobierania „Wypróbuj”; utrzymać obecny wzorzec opacity przy ponownym ładowaniu.
- Błąd „Wypróbuj” pokazać w tej sekcji z komunikatem i „Spróbuj ponownie”; nie usuwać ani nie resetować kart „Najnowszych”.
- Po retry wysłać nowe żądanie z aktualnym zestawem ID „Najnowszych”.
- Zachować siatkę 4/3/2/1 kolumny przy progach 1024/768/480 px i maksymalnie osiem kart; nie tworzyć pustych miejsc.
- Jeśli istniejący wspólny komponent nie pozwala poprawnie ukryć pustej sekcji, dodać mały, jawny input typu `showEmptyState` albo warunek renderowania w rodzicu zamiast kopiować komponent.

## Testy Vitest

W testach strony/sekcji pokryć scenariusze GWT 1–11, w szczególności:

- miejsce, tytuł, obecność dla gościa i zalogowanych ról oraz brak na dashboardzie;
- maksymalnie osiem kart i użycie tej samej siatki responsywnej;
- ukrycie po pustej odpowiedzi, brak pustego komunikatu i brak pustych kart;
- oczekiwanie na „Najnowsze”, przekazanie ich ID, brak wykluczeń po błędzie bez kart;
- ponowienie „Najnowszych” powodujące nowe losowanie, retry „Wypróbuj” niezależne od pozostałych sekcji;
- błąd i loading bez wpływu na „Najnowsze” oraz kolekcje;
- mapowanie i link identyczny z kartami istniejącej sekcji, w tym własny niepubliczny przepis;
- brak nowych akcji na karcie;
- świeży zestaw przy nowym uruchomieniu komponentu.

Testy reguł puli, rodzin wariantów i wykluczeń pozostają po stronie testów Edge Function/API; frontend testuje jedynie przekazanie ID i prezentację odpowiedzi. Nie dodawać E2E.

## Założenia i rekomendacje

- Sekcja nie ma osobnego komponentu domenowego, dopóki istniejący komponent listy obsługuje jej stany bez zmiany zachowania „Najnowszych”.
- Stan początkowy „Wypróbuj” jest ładowaniem, ale sekcja znika po poprawnym wyniku zero; błąd pozostaje widoczny, aby użytkownik mógł ponowić.
- ID wykluczeń są pobierane z `sectionsState().newest.data`, więc obejmują dokładnie karty pokazane po grupowaniu wariantów.
- Widok nie zna reguł widoczności, kolekcji, ulubionych ani losowania; wszystkie te reguły realizuje API.
- Błąd ulubionych kolekcji nie wpływa na stan sekcji „Wypróbuj”.
