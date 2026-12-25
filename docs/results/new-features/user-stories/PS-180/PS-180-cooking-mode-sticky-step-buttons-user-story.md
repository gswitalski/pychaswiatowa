# PS-180: Widoczność przycisków Wstecz i Dalej

Źródło: [PS-180 — „widocznośc przycisków wstecz i dalej.”](https://gswitalski.atlassian.net/browse/PS-180).

Slug: `cooking-mode-sticky-step-buttons`.

Rodzic: [PS-170 — „Tryb gotowania krok po kroku”](https://gswitalski.atlassian.net/browse/PS-170). Typ w Jirze: Story.

## Cel

Jako osoba w trybie gotowania chcę mieć Wstecz i Dalej zawsze na dole ekranu, także gdy treść nie mieści się w oknie, abym zmieniał krok bez przewijania do końca strony.

## Zakres

W zakresie:

- Przyklejenie wyłącznie przycisków Wstecz i Dalej do dolnej krawędzi okna trybu. Przyciski zostają widoczne i nie jadą z pionowym przewijaniem treści.
- Przyciski są na dole także wtedy, gdy treść mieści się bez przewijania.
- Nagłówek z „Wyjdź do przepisu” i „Zacznij od nowa”, tekst kroku, składniki, propozycje timerów, lista timerów i wskazówki nadal przewijają się razem.
- Pasek przycisków ma nieprzezroczyste tło i zapas, żeby ostatnia treść dała się w całości odczytać nad przyciskami. Dolny `safe-area` zostaje.
- Po Wstecz albo Dalej treść wraca na górę, do tekstu nowego kroku. Timery zostają na stronie niżej i nadal liczą.
- Powrót na górę dotyczy każdej zmiany kroku w tej karcie: przyciski na ekranie, systemowy albo przeglądarkowy Wstecz między krokami, przeglądarkowy Dalej oraz „Zacznij od nowa”.
- Gdy klawiatura na telefonie zasłoni przyciski, zostają przy dolnej krawędzi trybu; użytkownik zamyka klawiaturę, żeby zmienić krok.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Przyklejenie nagłówka, tekstu kroku, składników, timerów albo wskazówek.
- Chowowanie albo unoszenie przycisków nad klawiaturą ekranową.
- Przewijanie tej karty przy zmianie kroku z innej karty.
- Zmiana nawigacji kroków, historii, zapisu postępu, timerów, ukrywania składników, utrzymania ekranu i paska timerów na szczegółach (PS-177).
- Wejście z planu, listy zakupów i książek. Praca bez sieci.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171–PS-179 są zakończone. Tryb jest na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`, poza layoutami. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z istniejących GET szczegółów z `record_visit=false`.
- Ekran trybu to `main.cooking-mode`: `position: fixed; inset: 0; overflow: auto`. Gdy treść nie mieści się w oknie, przewija się cała strona, łącznie z `nav.step-actions` (Wstecz i Dalej) na końcu. Przy krótkiej treści siatka z wierszem `1fr` i tak kładzie przyciski przy dole.
- Kolejność treści: nagłówek, opcjonalny komunikat utrzymania ekranu, krok i składniki, propozycje timerów, lista timerów, wskazówki, Wstecz/Dalej. Padding dolny uwzględnia `env(safe-area-inset-bottom)`.
- Przycisk Wstecz na pierwszym kroku woła `history.back()` tylko poza krokiem 1; na kroku 1 jest nieaktywny i nic nie robi. Dalej na ostatnim kroku jest nieaktywny. Systemowy Wstecz z kroku dalszego niż pierwszy cofa o krok; z kroku 1 wychodzi do szczegółów. Przeglądarkowy Dalej przywraca kolejny krok tylko po wcześniejszym cofnięciu.
- Zmiana kroku zwija wskazówki. Na telefonie rozwinięte składniki zostają otwarte (PS-172). Tekst kroku ma `tabindex="-1"`; kod nie przewija strony i nie ustawia na nim fokusu po zmianie kroku.
- Od PS-176 singleton `CookingProgressService` trzyma krok i timery wariantu w `localStorage` (`pycha:cooking-mode:progress:v1`). Druga karta tej przeglądarki odświeża krok i timery po zdarzeniu `storage`. „Zacznij od nowa” po potwierdzeniu wraca na krok 1 i czyści timery tego wariantu.
- PS-172 zapisało wprost, że przyciski nie są przyklejane do dołu; długa lista wydłuża stronę i użytkownik przewija do wskazówek i przycisków. Ta historyjka to zmienia.
- Stany ładowania, błędu i braku kroków `item` nie pokazują Wstecz/Dalej.
- PS-116: RLS na `recipes` — zalogowany czyta nieusunięty własny albo `PUBLIC`; gość tabeli nie czyta. Historyjka nie woła API.

Zależności: PS-171, PS-172. PS-174–PS-179 nie blokują; pasek ma nie zasłaniać ich treści.

## Kryteria akceptacji (Given–When–Then)

1. **Długa treść.** *Given* otwarty tryb, w którym krok, składniki, timery albo wskazówki nie mieszczą się w oknie, *When* użytkownik przewija treść w pionie, *Then* Wstecz i Dalej zostają przy dolnej krawędzi okna trybu i nie jadą z przewijaniem. Nagłówek, krok, składniki, timery i wskazówki przewijają się.
2. **Krótka treść.** *Given* otwarty tryb, w którym cała treść mieści się w oknie, *When* użytkownik patrzy na ekran, *Then* Wstecz i Dalej są przy dolnej krawędzi okna trybu.
3. **Ostatnia treść.** *Given* przewinięcie do wskazówek, timerów albo rozwiniętych składników, *When* użytkownik czyta ostatni element, *Then* widać go w całości nad paskiem przycisków; pasek ma nieprzezroczyste tło i nie zasłania tej treści na stałe. Dolny `safe-area` zostaje.
4. **Dalej z przycisku.** *Given* treść przewinięta poniżej tekstu kroku i krok inny niż ostatni, *When* użytkownik klika Dalej, *Then* widać następny krok, treść wraca na górę do tekstu nowego kroku, a timery zostają na stronie niżej i liczą dalej.
5. **Wstecz z przycisku.** *Given* treść przewinięta poniżej tekstu kroku i krok dalszy niż pierwszy, *When* użytkownik klika Wstecz, *Then* widać poprzedni krok i treść wraca na górę do tekstu tego kroku. Timery zostają na stronie niżej i liczą dalej.
6. **Systemowy Wstecz i przeglądarkowy Dalej.** *Given* sesja trybu bez odświeżenia, treść przewinięta w dół i krok dalszy niż pierwszy, *When* użytkownik używa systemowego albo przeglądarkowego Wstecz, *Then* wraca o jeden krok i treść wraca na górę do tekstu tego kroku. *When* potem używa przeglądarkowego Dalej, o ile wcześniej cofnął się i nie poszedł inną ścieżką, *Then* wraca kolejny krok i treść znów jest na górze przy tekście kroku.
7. **Zacznij od nowa.** *Given* tryb na kroku dalszym niż pierwszy, z treścią przewiniętą w dół, *When* użytkownik potwierdza „Zacznij od nowa”, *Then* wraca krok 1, timery tego wariantu znikają, a treść jest na górze przy tekście pierwszego kroku. Anulowanie zostawia krok, timery i przewinięcie.
8. **Krańce bez przewijania.** *Given* pierwszy krok, *When* użytkownik klika nieaktywne Wstecz, *Then* krok i przewinięcie zostają. *Given* ostatni krok, *When* klika nieaktywne Dalej, *Then* krok i przewinięcie zostają. Na obu krańcach przyciski nadal są przyklejone na dole.
9. **Klawiatura na telefonie.** *Given* otwarty tryb na telefonie i fokus w polu timera, *When* klawiatura ekranowa zasłania dół, *Then* Wstecz i Dalej zostają przy dolnej krawędzi trybu, bez chowania i bez unoszenia nad klawiaturą. *When* użytkownik zamyka klawiaturę, *Then* przyciski znów są widoczne na dole i można zmienić krok.
10. **Inna karta.** *Given* dwie karty tego samego wariantu w trybie i treść przewinięta w dół w drugiej karcie, *When* pierwsza karta zmienia krok, *Then* druga karta pokazuje nowy krok i zwija wskazówki jak dziś, ale nie przewija swojej treści na górę.
11. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* otwiera „Gotuj” na `/recipes/…/cooking` albo `/explore/…/cooking`, *Then* ma to samo przyklejenie i ten sam powrót na górę. Rola nie zmienia układu. Gość nie dostaje osobnego logowania w trybie.
12. **Stany bez nawigacji kroków.** *Given* ładowanie, błąd wczytania albo brak kroków `item`, *When* użytkownik widzi ten stan, *Then* nie ma paska Wstecz/Dalej. Wyjście i komunikaty zostają jak w PS-171.

## Przypadki brzegowe

- Otwarcie trybu i odświeżenie pokazują treść od góry, jak dziś. Samo rozwinięcie składników, wskazówek albo dodanie timera nie przewija na górę.
- Systemowy Wstecz z kroku 1 nadal wychodzi do szczegółów tego wariantu; pasek przycisków znika razem z trybem.
- Na telefonie rozwinięte składniki zostają otwarte przy zmianie kroku; po powrocie na górę użytkownik widzi tekst kroku, a listę niżej.
- Ukrycie i pokazanie składników (PS-178, PS-179) nie zdejmuje przyklejenia. Zmiana szerokości przez próg 769 px zostawia przyciski na dole.
- Komunikat „Ekran może zgasnąć podczas gotowania.” przewija się z treścią; nie wchodzi na pasek przycisków.
- Dialog „Zacząć od nowa?” zostaje nad trybem. Przyklejenie wraca po zamknięciu dialogu.
- Dwa przyciski zostają obok siebie, także na telefonie. Nieaktywne Wstecz i Dalej zostają na pasku.
- Pasek timerów na szczegółach (PS-177) zostaje bez zmian. Historyjka nie woła API, nie zapisuje niczego w bazie i nie zmienia ról, RLS, kredytów AI ani płatności.
- Bardzo niskie okno nadal pokazuje przyciski na dole; treść przewija się w pozostałej wysokości.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Po Wstecz albo Dalej treść wraca na górę, do tekstu nowego kroku; timery zostają na stronie niżej i nadal liczą.
2. Przyciski zostają przy dolnej krawędzi trybu; gdy klawiatura na telefonie je zasłoni, użytkownik zamyka klawiaturę, żeby zmienić krok.

Runda 2: `BRAK_PYTAŃ`.

Decyzje z Jiry:

- W trybie gotowania, gdy treść nie mieści się w oknie i całość przewija się w pionie, Wstecz i Dalej mają być cały czas na dole, przyklejone, bez przewijania.
- Gość na publicznym przepisie ma ten sam tryb co zalogowany. Tryb jest darmowy i nie zużywa kredytów AI.

Założenia z analizy historyjki, włączone do zakresu:

- Zmiana dotyczy wyłącznie widoku trybu Gotuj na obu trasach. Role nie zmieniają układu. API, migracje, RLS i kontrakty zostają bez zmian.
- Przyklejane są tylko Wstecz i Dalej. Nagłówek, tekst kroku, składniki, propozycje timerów, lista timerów i wskazówki nadal przewijają się razem.
- Przyciski są zawsze przy dolnej krawędzi okna trybu, także gdy treść mieści się bez przewijania. PS-172 celowo ich nie przyklejało; ta historyjka to zmienia.
- Pasek ma nieprzezroczyste tło i zapas, żeby ostatnia treść dała się odczytać nad przyciskami. Dolny `safe-area` zostaje.
- Wstecz na pierwszym kroku i Dalej na ostatnim zostają nieaktywne i nic nie robią, więc nie przewijają treści. Dwa przyciski zostają obok siebie.
- Powrót na górę dotyczy każdej zmiany kroku w tej karcie: przyciski, systemowy albo przeglądarkowy Wstecz między krokami, przeglądarkowy Dalej oraz „Zacznij od nowa”.
- Zmiana kroku z innej karty nie przewija tej karty: użytkownik nie naciskał tu Wstecz ani Dalej i może patrzeć na timery. Wskazówki zwijają się jak dziś.
- Otwarcie trybu i odświeżenie pokazują treść od góry. Rozwinięcie składników, wskazówek albo dodanie timera nie przewija na górę.
- Nawigacja, historia kroków, zapis postępu, timery, ukrywanie składników i utrzymanie ekranu działają jak dziś. Rozwinięte składniki na telefonie zostają otwarte przy zmianie kroku.
- Stany ładowania, błędu i braku kroków nie pokazują Wstecz/Dalej. Pasek timerów na szczegółach zostaje bez zmian.
- Dokładna technika CSS (osobny obszar przewijania albo `sticky`), sposób przewinięcia na górę oraz ewentualne ustawienie fokusu na tekście kroku zostają planowi widoków.
- Weryfikacja w przeglądarce: szerokość 1280 i 375, bo zmienia się układ pełnego ekranu.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Cień albo kreska nad przyklejonym paskiem, dokładne odstępy, zachowanie przy bardzo niskim oknie oraz to, czy przewinięcie na górę jest natychmiastowe przy `prefers-reduced-motion`, zostają planowi widoków.

## Definition of Done

- Kryteria 1–12 spełnione. W przeglądarce sprawdzono: na 1280 i 375 przyklejenie przy długiej treści (długi krok, rozwinięte składniki albo kilka timerów i wskazówki); przyciski na dole przy krótkiej treści; ostatnią treść czytelną nad paskiem; powrót na górę po Dalej, Wstecz, systemowym Wstecz między krokami i po „Zacznij od nowa”; nieaktywne krańce bez zmiany przewinięcia; gościa na publicznym przepisie i zalogowanego na obu trasach trybu. Klawiatura: jeśli automatyczna przeglądarka jej nie oddaje, `NIE_WYKONANO` z powodem. Zmiana kroku z innej karty: jeśli dwie karty nie są dostępne w tej sesji, pokrycie Vitest i `NIE_WYKONANO` w przeglądarce z powodem.
- Testy Vitest obejmują: obecność Wstecz/Dalej na udanym ekranie; nieaktywne krańce; powrót przewinięcia na górę po zmianie kroku z przycisku, z `popstate` między krokami i po potwierdzonym resecie; brak przewijania przy nieaktywnym Wstecz/Dalej, przy anulowanym resecie i przy zmianie kroku z zdarzenia `storage`; brak paska na ładowaniu, błędzie i braku kroków. Przyklejenie układu sprawdza przeglądarka; Vitest nie zastępuje pomiaru pozycji na ekranie.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| | | | |
