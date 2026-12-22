# PS-171: Wejście „Gotuj” i nawigacja kroków

Źródło: [PS-171 — „Wejście „Gotuj” i nawigacja kroków”](https://gswitalski.atlassian.net/browse/PS-171).

Slug: `cooking-mode-step-navigation`.

## Cel

Jako osoba gotująca (zalogowana albo gość na publicznym przepisie) chcę otworzyć przepis na pełnym ekranie i iść krok po kroku, aby czytać jeden duży krok bez wracania do zwykłych szczegółów z mokrymi rękami.

## Zakres

W zakresie:

- Przycisk „Gotuj” na szczegółach `/recipes/…` i `/explore/recipes/…` dla bieżącego wariantu.
- Dostęp taki sam jak do przepisu: `user`, `premium`, `admin` oraz gość na publicznym przepisie. Gość nie dostaje osobnego ekranu logowania w trybie.
- Własny adres trybu w tej samej rodzinie tras co szczegóły, z tym samym dostępem. Adres zachowuje `?variant=`, jeśli był, i nie zawiera numeru kroku.
- Pełny ekran: jeden krok typu `item`, duży tekst, Wstecz/Dalej, numer kroku (ciągła numeracja jak na szczegółach), liczba wszystkich kroków `item`, nazwa bieżącej sekcji, zwarta nazwa przepisu i nazwa wariantu przy więcej niż jednym aktywnym wariancie, wyjście do szczegółów tego samego wariantu.
- Nagłówki sekcji (`header`) nie są osobnymi krokami. Wskazówki jako rozwijana sekcja z każdego kroku, bez osobnej nawigacji.
- Ukryte chrome aplikacji: pasek boczny, dolny pasek, topbar App Shell, nagłówek publiczny gościa, zwykły nagłówek szczegółów, stopka, FAB i drawer „Mój plan”, CTA logowania gościa, ocena, notatka, flagi i akcje właściciela.
- Systemowy albo przeglądarkowy Wstecz i Dalej według historii kroków tej sesji. Odświeżenie zostawia tryb na kroku 1.
- Zdarzenie Google Analytics przy każdym udanym pokazaniu trybu. Brak zgody Clickio nie blokuje trybu.
- Odczyt przepisu z istniejących `GET` szczegółów, bez zapisu wejścia. Tryb darmowy, bez kredytów AI.

Poza zakresem:

- Składniki w trybie, utrzymanie ekranu, timery, zapis lokalny kroku, pasek na szczegółach.
- Wejście z planu, listy zakupów i książek. Przeliczanie porcji. Praca bez sieci.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności i RLS.
- Gest przesunięcia i skróty klawiatury. Systemowe Fullscreen API.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- Szczegóły zalogowanego właściciela: `/recipes/:id-:slug` (`RecipeDetailPageComponent`, `GET /recipes/{id}`). Odkrywanie, dla zalogowanego i gościa: `/explore/recipes/:id-:slug` (`ExploreRecipeDetailPageComponent`, `GET /explore/recipes/{id}`). Obie strony rysują `RecipeDetailViewComponent`. Gość z `/recipes/:id` trafia na explore z zachowaniem parametrów.
- Kroki i wskazówki są w DTO szczegółów jako lista `{ type: 'header' | 'item', content }`. Na szczegółach kroki `item` są numerowane ciągle; nagłówek nie dostaje numeru. Pusta lista pokazuje „Brak elementów”.
- PS-110: `?variant=` wskazuje wariant tej samej grupy; zły, usunięty albo niedostępny wariant otwiera wariant zastępczy z komunikatem. Przełącznik zostaje na szczegółach.
- PS-116: RLS na `recipes` — zalogowany czyta nieusunięty własny albo `PUBLIC`; gość tabeli nie czyta. `SHARED` działa jak prywatny. Usunięty przepis nie jest czytany.
- PS-150: udane pokazanie szczegółów zapisuje `recipe_detail_visits`. `GET` z `record_visit=false` pomija zapis; tak dziś działa normalizacja URL i edycja. Szczegóły wołają GET bez tej flagi.
- Notatka na szczegółach zgłasza niezapisane zmiany; zejście ze strony pyta o potwierdzenie.
- Clickio i `gtag` są w `index.html`. Zgoda steruje pomiarem GA.

Zależności: PS-110, PS-116. Ta historyjka blokuje PS-172–PS-177.

## Kryteria akceptacji (Given–When–Then)

1. **Wejście właściciela.** *Given* zalogowany właściciel na `/recipes/:id-:slug` z przepisem, który ma co najmniej jeden krok `item`, *When* klika „Gotuj”, *Then* widzi pełny ekran z pierwszym krokiem, numerem 1, liczbą kroków `item` i wyjściem do szczegółów. Adres to własny adres trybu tej trasy, z `?variant=`, jeśli był na szczegółach.
2. **Gość na publicznym przepisie.** *Given* gość na publicznym `/explore/recipes/:id-:slug`, *When* klika „Gotuj”, *Then* dostaje ten sam pełny ekran i nawigację co zalogowany, bez dodatkowego logowania.
3. **Zalogowany na explore.** *Given* zalogowany `user`, `premium` albo `admin` na publicznym przepisie w explore, *When* otwiera „Gotuj”, *Then* tryb działa na tym samym wariancie, który pokazują szczegóły. Rola nie zmienia działania trybu.
4. **Nagłówki i sekcje.** *Given* przepis z nagłówkami sekcji i krokami, *When* użytkownik idzie Dalej, *Then* nagłówek nie dostaje numeru i nie jest osobnym krokiem, a przy kroku widać nazwę bieżącej sekcji. Kroki przed pierwszym nagłówkiem mają numer od 1; nazwa sekcji jest pusta albo pominięta.
5. **Sterowanie na ekranie.** *Given* tryb na pierwszym kroku, *When* użytkownik patrzy na sterowanie, *Then* Wstecz jest nieaktywne. Na ostatnim kroku Dalej jest nieaktywne, wyjście zostaje dostępne, bez osobnego ekranu zakończenia. Przy jednym kroku `item` Wstecz i Dalej są nieaktywne.
6. **Wskazówki.** *Given* przepis ze wskazówkami, *When* tryb jest otwarty, *Then* wskazówki są rozwijaną sekcją dostępną z każdego kroku, domyślnie zwiniętą, bez numerów i bez własnej nawigacji. Brak wskazówek: sekcji nie ma.
7. **Ukryte chrome.** *Given* otwarty tryb na `/recipes/…` albo `/explore/recipes/…`, *When* użytkownik patrzy na ekran, *Then* nie widać paska bocznego, dolnego paska, topbaru App Shell ani nagłówka publicznego gościa, zwykłego nagłówka szczegółów, stopki, FAB i draweru „Mój plan”, CTA logowania gościa, oceny, notatki, flag ani akcji właściciela. Widać zwartą nazwę przepisu oraz nazwę wariantu, gdy rodzina ma więcej niż jeden aktywny wariant. Zdjęcie, opis, czasy, ostrzeżenie dietetyczne i składniki zostają poza tym ekranem.
8. **Wyjście.** *Given* otwarty tryb, *When* użytkownik używa przycisku wyjścia, *Then* wraca od razu na szczegóły tego samego wariantu (ta sama trasa i `?variant=`, jeśli był), bez przechodzenia wstecz przez kroki.
9. **Brak dostępu.** *Given* gość albo zalogowany bez dostępu do przepisu prywatnego, współdzielonego albo usuniętego, *When* próbuje otworzyć szczegóły albo adres trybu, *Then* widzi ten sam brak dostępu co dziś na szczegółach danej trasy, łącznie z dotychczasowym CTA logowania gościa na explore przy 404. To nie jest osobny ekran logowania trybu.
10. **Pomiar GA.** *Given* udane pokazanie trybu i zgoda na pomiar, *When* tryb się pokazuje, *Then* wysyłane jest zdarzenie GA otwarcia trybu, także po odświeżeniu i po otwarciu z własnego adresu. Przy braku zgody tryb i tak działa. Baner Clickio może zasłonić fragment ekranu.
11. **Dziennik wejść.** *Given* otwarcie trybu z „Gotuj”, odświeżenie trybu albo bezpośrednie otwarcie adresu trybu, *When* przepis się wczytuje, *Then* `recipe_detail_visits` nie dostaje wpisu. Wejście na szczegóły przed „Gotuj” zapisuje się jak dziś. Wyjście na szczegóły jest zwykłym pokazaniem szczegółów i zapisuje wejście jak dziś.
12. **Odświeżenie i własny adres.** *Given* tryb na kroku dalszym niż pierwszy, *When* użytkownik odświeża kartę, *Then* zostaje w trybie na pierwszym kroku tego samego wariantu i tej samej trasy; wcześniejsza historia kroków nie wraca. *Given* zakładka albo wklejony adres trybu, *When* osoba z dostępem go otwiera, *Then* tryb startuje od kroku 1. Adres nie zawiera numeru kroku.
13. **Systemowy Wstecz i Dalej.** *Given* sesja trybu bez odświeżenia na kroku dalszym niż pierwszy, *When* użytkownik używa systemowego albo przeglądarkowego Wstecz albo przycisku Wstecz na ekranie, *Then* wraca o jeden krok. Na pierwszym kroku systemowy Wstecz wychodzi do szczegółów tego samego wariantu. Przeglądarkowy Dalej przywraca kolejny krok tylko wtedy, gdy użytkownik wcześniej cofnął się Wstecz i nie poszedł inną ścieżką. Dalej na ekranie idzie o krok naprzód.
14. **Wejście z samego adresu trybu.** *Given* otwarcie trybu z własnego adresu, bez wcześniejszych szczegółów w historii, *When* użytkownik jest na kroku 1 i używa systemowego Wstecz albo przycisku wyjścia, *Then* trafia na szczegóły tego wariantu i tej trasy, a nie poza przepis.
15. **Brak kroków `item`.** *Given* przepis bez żadnego kroku `item` (pusta lista albo same nagłówki), *When* użytkownik jest na szczegółach, *Then* „Gotuj” jest widoczne, ale nieaktywne, z krótką informacją, że nie ma kroków do gotowania. Wejście z adresu trybu wraca na szczegóły tego wariantu z tą samą informacją i nie pokazuje pustego trybu.

## Przypadki brzegowe

- Gość z `/recipes/…`, w tym z adresu trybu tej ścieżki, nadal trafia na explore. Stary adres bez sluga normalizuje się jak dziś, z zachowaniem parametrów. Zły slug na adresie trybu poprawia się tak jak na szczegółach.
- Usunięty albo niedostępny wariant: ta sama obsługa co na szczegółach, potem tryb na wariancie, który faktycznie się wczytał, od kroku 1.
- Błąd wczytania przepisu: ten sam stan błędu co szczegóły; tryb się nie otwiera. Brak sieci przy wejściu: tryb się nie otwiera. Utrata sieci po wczytaniu nie zamyka otwartego trybu.
- Każde wejście w tej historyjce zaczyna od pierwszego kroku. Zapis kroku jest w PS-176.
- Niezapisana notatka na szczegółach: zejście do trybu jak zejście ze strony, z dotychczasowym pytaniem o niezapisane zmiany.
- Wylogowanie na publicznym przepisie: tryb zostaje, jeśli gość nadal ma dostęp. Na przepisie prywatnym: ten sam brak dostępu co szczegóły.
- Przełącznik wariantów zostaje na szczegółach. „Gotuj” dotyczy bieżącego wariantu ze szczegółów.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Po odświeżeniu użytkownik zostaje w trybie „Gotuj” na pierwszym kroku tego samego wariantu i tej samej trasy. Wyjście nadal wraca na szczegóły. Tryb da się otworzyć także z własnego adresu, z tym samym dostępem co szczegóły.
2. Systemowy albo przeglądarkowy Wstecz na kroku dalszym niż pierwszy cofa o jeden krok, a na pierwszym kroku wychodzi do szczegółów.

Runda 2: `BRAK_PYTAŃ`.

Decyzje z epiku i z Jiry:

- Gość na publicznym przepisie ma ten sam tryb co zalogowany: ten sam pełny ekran i nawigacja kroków, bez osobnego ekranu logowania.
- Tryb jest darmowy, nie jest wyróżnikiem Premium i nie zużywa kredytów AI.

Założenia z analizy historyjki, włączone do zakresu:

- Adres trybu jest pod tą samą rodziną tras co szczegóły: książka zalogowanego oraz explore. Zachowuje `?variant=`, jeśli był. Dokładny kształt adresu zostaje w planie widoków. Adres nie zawiera numeru kroku.
- Na krokach dalszych niż pierwszy przycisk Wstecz na ekranie i systemowy Wstecz cofają o jeden krok. Na pierwszym kroku przycisk Wstecz zostaje nieaktywny (kryterium 5), a systemowy Wstecz wychodzi do szczegółów (decyzja rundy 1). Przycisk wyjścia zawsze wraca od razu na szczegóły.
- Odświeżenie zaczyna sesję trybu od nowa na kroku 1. Na tym kroku 1 systemowy Wstecz wychodzi do szczegółów.
- Dostęp zostaje taki sam jak do szczegółów: `GET /recipes/{id}` oraz `GET /explore/recipes/{id}`. RLS na `recipes` bez zmian.
- Odczyt trybu korzysta z istniejącego GET i pomija zapis wejścia (`record_visit=false`), tak jak dziś normalizacja URL i edycja. PS-150 liczy tylko udane pokazanie ekranu szczegółów.
- Pełny ekran chowa chrome aplikacji bez systemowego Fullscreen API, bo inaczej App Shell i layout gościa zostają na wierzchu.
- Numer kroku to ciągła numeracja elementów `item`, plus liczba wszystkich kroków `item`.
- Wskazówki: rozwijana sekcja z każdego kroku, domyślnie zwinięta.
- Nazwa zdarzenia GA i dokładne etykiety przycisków oraz informacji przy braku kroków zostają w planie widoków.
- Składniki, utrzymanie ekranu, timery, zapis lokalny, pasek na szczegółach, wejście z planu, zakupów i książek zostają poza PS-171.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Kształt adresu trybu, nazwa zdarzenia GA i dokładne napisy sterowania zostają planowi widoków.

## Definition of Done

- Kryteria 1–15 spełnione. W przeglądarce sprawdzono wejście „Gotuj” na obu trasach (właściciel, zalogowany na explore, gość na publicznym), nawigację kroków z nagłówkami i wskazówkami, ukryte chrome, wyjście i systemowy Wstecz, odświeżenie i własny adres, brak dostępu, brak kroków `item` oraz powrót na ten sam wariant. Szerokość 1280 i 375, bo pełny ekran chowa układ aplikacji.
- Testy Vitest obejmują wejście z obu szczegółów, start od kroku 1, pominięcie nagłówków, nieaktywne Wstecz/Dalej na krańcach, wyjście z `?variant=`, odczyt z `recordVisit: false`, brak pustego trybu przy braku kroków `item`, zdarzenie GA przy udanym pokazaniu oraz zachowanie trybu przy braku zgody.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: zapis wejścia pomija już istniejące `record_visit=false`.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
