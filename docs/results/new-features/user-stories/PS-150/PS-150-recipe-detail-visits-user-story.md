# PS-150: Zliczanie wejść na przepis

Źródło: [PS-150 — „Zliczanie wejść na przepis”](https://gswitalski.atlassian.net/browse/PS-150).

Slug: `recipe-detail-visits`.

## Cel

Jako administrator chcę wiedzieć, kto i kiedy wszedł na szczegóły danego przepisu, aby później można było na stronie głównej pokazać ostatnio albo najczęściej otwierane przepisy. Same karty na stronie głównej są poza tą historyjką.

## Zakres

W zakresie:

- Zapis każdego udanego pokazania szczegółów przepisu: data i godzina oraz wariant, który faktycznie się wyświetlił.
- Zapis na dwóch ekranach szczegółów: w książce zalogowanego (`/recipes/:id-:slug`) oraz w odkrywaniu przepisu (`/explore/recipes/:id-:slug`).
- Zalogowany, w tym właściciel własnego przepisu i administrator, jest zapisywany na obu ekranach. Gość jest zapisywany przy udanym obejrzeniu przepisu publicznego, jako wejście bez konta.
- Dziennik wejść na liście przepisów publicznych w panelu (`/admin/recipes`): przy danym przepisie przycisk otwiera wejścia tego przepisu, wszystkich jego wariantów, od najnowszych. Dziennik zostaje na tym samym widoku listy. Nowej pozycji w menu administratora nie ma.
- Odczyt dziennika tylko dla administratora. Nazwa i e-mail są aktualne w chwili odczytu.

Poza zakresem:

- Karty „ostatnio otwierane” i „najczęściej otwierane” na stronie głównej oraz jakiekolwiek liczniki tych kart.
- Kolumna z liczbą wejść na liście przepisów publicznych.
- Osobne archiwum wejść i podgląd dziennika przepisów, których nie ma na liście publicznych (prywatny, udostępniony linkiem, miękko usunięty).
- Komunikat o zapisie dla osoby wchodzącej i dla autora oraz podgląd dziennika dla kogokolwiek poza administratorem.
- Dodatkowy identyfikator gościa (adres, przeglądarka, odcisk).

## Zależności i stan obecny

- Szczegóły zalogowanego są na `RecipeDetailPageComponent` (`/recipes/:id-:slug`). Odkrywanie przepisu, dla zalogowanego i dla gościa, jest na `ExploreRecipeDetailPageComponent` (`/explore/recipes/:id-:slug`). Stary adres bez sluga tylko normalizuje URL; szczegóły pokazuje dopiero ekran kanoniczny.
- Lista, edycja, siatka publicznej książki (`/cookbooks/:id`) i dialog składników na liście przepisów publicznych pokazują przepis bez ekranu szczegółów.
- Przepis publiczny ogląda zalogowany i gość. Przepis prywatny i przepis udostępniony linkiem ogląda dziś wyłącznie właściciel; inna osoba i gość dostają ten sam brak przepisu co przy nieudanym wczytaniu.
- Lista przepisów publicznych (PS-204) jest pod `/admin/recipes`, tylko dla administratora. Przy wierszu jest „Otwórz przepis” (nowa karta, odkrywanie przepisu) oraz „Składniki”. Menu administratora ma już pozycję tej listy.
- Wejść na szczegóły dziś się nie zapisuje. Role: użytkownik, premium, administrator; gość to brak sesji. Nazwa użytkownika pochodzi z profilu, login to e-mail konta.

## Kryteria akceptacji (Given–When–Then)

1. **Udane pokazanie tworzy wpis.** *Given* szczegóły przepisu wczytują się poprawnie na ekranie książki zalogowanego albo w odkrywaniu, *When* treść szczegółów jest pokazana, *Then* powstaje jeden nowy wpis z datą i godziną oraz z wariantem, który się wyświetlił. Dotyczy to zalogowanego, właściciela własnego przepisu i administratora na obu ekranach. Gość dostaje taki wpis przy udanym obejrzeniu przepisu publicznego w odkrywaniu.
2. **Osobne pokazania.** *Given* szczegóły już się wyświetliły, *When* ta sama osoba odświeży ekran, przełączy wariant albo otworzy ten sam przepis na drugim ekranie szczegółów, *Then* każde z tych udanych pokazań jest osobnym wpisem. Wejście z „Otwórz przepis” na liście publicznej jest zwykłym udanym pokazaniem w odkrywaniu. Ponowne pobranie danych w trakcie tego samego pokazania nie tworzy drugiego wpisu. Samo przekierowanie ze starego adresu, zanim szczegóły się pokażą, wpisu nie tworzy.
3. **Powierzchnie bez zapisu.** *Given* przepis jest tylko wymieniony albo jego szczegóły się nie pokazują, *When* ktoś ogląda listę przepisów, edycję, siatkę książki kucharskiej albo dialog składników w panelu, albo wczytanie szczegółów się nie udaje, *Then* wpis nie powstaje. Gość i osoba inna niż właściciel przy przepisie prywatnym albo udostępnionym linkiem dostają ten sam brak przepisu co przy nieudanym wczytaniu, więc wpis też nie powstaje. Wejście właściciela na takich przepisach, na ekranie książki, jest zapisywane.
4. **Zapis nie blokuje obejrzenia.** *Given* szczegóły są już do pokazania, a zapis wejścia się nie udaje, *When* osoba ogląda przepis, *Then* szczegóły pozostają widoczne, bez komunikatu o zapisie. Autor i osoba wchodząca nie widzą dziennika.
5. **Dziennik na liście publicznych.** *Given* administrator jest na liście przepisów publicznych, a przepis ma wejścia na różnych wariantach, *When* wybierze przycisk dziennika przy tym przepisie, *Then* na tym samym widoku listy widzi wejścia tego przepisu, wszystkich jego wariantów, od najnowszych, stronicowane. Każdy wiersz pokazuje wariant, który się wtedy wyświetlił, oraz datę i godzinę. Pusta historia ma stan pusty; błąd odczytu ma ponowienie i nie wygląda jak brak wejść.
6. **Kogo widać na liście.** *Given* w dzienniku są wejścia zalogowanych, gości i osoby, której konta już nie ma, *When* administrator czyta listę, *Then* widzi aktualną nazwę użytkownika, a gdy jej nie ma — aktualny login (e-mail). Gość jest opisany jako „Gość”, bez rozróżnienia między gośćmi. Przy usuniętym koncie zostają data i godzina oraz etykieta „Konto usunięte”.
7. **Przepis schodzi z listy.** *Given* przepis ma zapisane wejścia, *When* zostanie miękko usunięty albo przestanie być publiczny (prywatny albo link), *Then* znika z listy publicznych razem z przyciskiem dziennika. Osobnego archiwum w panelu nie ma. Wpisy zostają w danych pod późniejsze karty strony głównej.
8. **Tylko administrator czyta dziennik.** *Given* dziennik i jego odczyt są dostępne z panelu, *When* próbuje ich użyć gość, zalogowany bez roli administratora albo autor przepisu, *Then* obowiązuje dotychczasowa odmowa dostępu do panelu i dane dziennika nie są zwracane. Zapis własnego wejścia tej osobie dziennika nie odsłania.

## Przypadki brzegowe

- Wpisy nie mają limitu czasu. Lista w panelu jest stronicowana od najnowszych; przy tej samej dacie i godzinie kolejność jest stabilna.
- Wiele gości ma ten sam opis „Gość”: wpis bez konta i bez dodatkowego identyfikatora.
- Nazwa i e-mail na liście są z chwili odczytu, nie z chwili wejścia. Zmiana nazwy albo e-maila jest widoczna przy następnym odczycie dziennika.
- Gdy wariantu z wpisu już nie ma, wiersz zostaje z datą, godziną i osobą oraz etykietą „Wariant usunięty”.
- Wejście administratora jest zwykłym wejściem zalogowanego użytkownika.
- Udane szczegóły otwarte z siatki książki liczą się jak każde inne pokazanie szczegółów. Samo pokazanie siatki pozostaje bez wpisu.
- Przepis prywatny i udostępniony linkiem ma zapis wejść właściciela, ale administrator nie otwiera tego dziennika z listy publicznych.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Zapisujemy zalogowanych na obu ekranach szczegółów, łącznie z właścicielem własnego przepisu, oraz gości na publicznych przepisach jako wejścia bez konta, na liście opisane jako „Gość”.
2. Każde udane pokazanie szczegółów to nowy wpis z datą i godziną. Odświeżenie oraz zmiana wariantu liczą się osobno.
3. Na liście przepisów publicznych przycisk otwiera wejścia tego przepisu. Prywatnych przepisów na tej liście administrator nie podejrzy.

Runda 2: `BRAK_PYTAŃ`.

Założenia:

- Karty „ostatnio otwierane” i „najczęściej otwierane” na stronie głównej nie powstają w tej historyjce.
- Liczy się tylko udane wyświetlenie szczegółów. Nie liczy się lista, edycja, siatka książki kucharskiej, dialog składników w panelu, nieudane wczytanie ani samo przekierowanie ze starego adresu, zanim szczegóły się pokażą.
- Wejście dotyczy wariantu, który faktycznie się wyświetlił.
- Wejście administratora liczy się tak samo jak każdego zalogowanego użytkownika.
- Na liście widać nazwę użytkownika, a gdy jej nie ma — login (e-mail); gość jako „Gość”.
- Dziennik czyta tylko administrator. Autor i osoba wchodząca nie widzą go i nie dostają komunikatu o zapisie.
- Nieudany zapis wejścia nie blokuje obejrzenia przepisu.
- Wpisy bez limitu czasu; lista w panelu stronicowana od najnowszych.
- Przepis miękko usunięty znika z listy publicznych; brak osobnego archiwum wejść.
- Zapis powstaje na dwóch ekranach szczegółów: w książce zalogowanego oraz w odkrywaniu przepisu. Zalogowany, w tym właściciel własnego przepisu i administrator, jest zapisywany na obu. Gość jest zapisywany tylko przy udanym obejrzeniu przepisu publicznego.
- Przepis prywatny i przepis udostępniony linkiem ogląda dziś wyłącznie właściciel. Jego wejście jest zapisywane. Gość i inna osoba dostają taki sam brak przepisu jak przy nieudanym wczytaniu, więc wpis nie powstaje.
- W panelu przycisk dziennika jest na liście przepisów publicznych, przy danym przepisie. Otwiera wejścia tego przepisu, wszystkich jego wariantów, od najnowszych. Każdy wiersz pokazuje wariant, który się wtedy wyświetlił, oraz datę i godzinę.
- Wiele gości ma ten sam opis „Gość”: wpis bez konta i bez dodatkowego identyfikatora.
- Nazwa i e-mail na liście są aktualne w chwili odczytu. Gdy konta już nie ma, zostaje data i godzina oraz etykieta „Konto usunięte”.
- Przepis, który przestaje być publiczny (prywatny albo link), schodzi z listy publicznych tak jak przepis miękko usunięty. Dziennik znika z panelu razem z wierszem. Wpisy zostają w danych pod późniejsze karty strony głównej.
- Wejście z przycisku „Otwórz przepis” na liście publicznej jest zwykłym udanym pokazaniem szczegółów. Osobne wejścia z obu ekranów i z odświeżenia pozostają osobnymi wpisami.
- Dziennik otwiera się z tego samego widoku listy, bez nowej pozycji w menu administratora.

Założenia analityka, spójne z odpowiedziami:

- Przycisk na wierszu nazywa się „Wejścia”. Data i godzina są formatowane jak inne daty panelu (`pl-PL`, data i krótka godzina).
- Jednostką zapisu jest udane pokazanie ekranu, nie pojedyncze żądanie sieciowe w trakcie tego pokazania.
- „Bez dodatkowego identyfikatora” przy gościu oznacza też brak adresu sieciowego i odcisku przeglądarki.
- Rozmiar strony dziennika ustala plan; domyślnie jak inne listy panelu (25). Brak aktualizacji dziennika w czasie rzeczywistym.
- Brak wariantu przy odczycie daje etykietę „Wariant usunięty”; wpis nie znika.

## Otwarte kwestie

Brak otwartych kwestii produktowych.

## Definition of Done

- Kryteria 1–8 spełnione. W przeglądarce sprawdzono zapis po udanym pokazaniu na obu ekranach (zalogowany, właściciel, gość na przepisie publicznym), brak zapisu przy nieudanym wczytaniu oraz dziennik administratora na liście przepisów publicznych, w tym stan pusty. Osoba bez roli administratora dziennika nie odczytuje.
- Testy Vitest obejmują wywołanie zapisu po udanym pokazaniu na obu ekranach szczegółów, brak zapisu przy błędzie i przy samym przekierowaniu, cichy błąd zapisu oraz przycisk, stronicowanie, etykiety osoby i wariantu w dzienniku.
- `deno test` obejmuje powstanie wpisu tylko po udanym odczycie szczegółów, rozróżnienie konta i gościa, odmowę odczytu dziennika bez roli administratora oraz zniknięcie przepisu z listy publicznych bez usuwania wpisów.
- `npm run lint`, `npm run build` oraz lint i sprawdzenie typów zmienionych funkcji Deno przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
