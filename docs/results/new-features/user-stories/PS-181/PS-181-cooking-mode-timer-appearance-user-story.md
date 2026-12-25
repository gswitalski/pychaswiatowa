# PS-181: Poprawa wyglądu timera

Źródło: [PS-181 — „Poprawa wyglądu timera”](https://gswitalski.atlassian.net/browse/PS-181).

Slug: `cooking-mode-timer-appearance`.

Rodzic: [PS-170 — „Tryb gotowania krok po kroku”](https://gswitalski.atlassian.net/browse/PS-170). Typ w Jirze: Story.

## Cel

Jako osoba w trybie gotowania chcę ustawiać timer w pełnym oknie i potem widzieć mały prostokąt z odliczaniem, pauzą i resetem, abym sterował czasem bez formularza z nazwą i sekundami.

## Zakres

W zakresie:

- Gdy nie ma timera, pod tekstem kroku jest tylko ikona. Klik otwiera pełne okno ustawiania na całe okno trybu.
- Układ okna jak na wzorcu: duży czas, `+0:30` / `+1:00` / `+5:00`, play na dole. Kolory z jasnego motywu. Ciemne tło ze wzorca nie wchodzi.
- Nowe okno z ikony: `5:00`. Stuknięcie w duży czas: wpis minut i sekund. Godziny jako minuty, np. `90:00`. Przyciski dokładają czas. Minusa nie ma.
- Play przy czasie > 0 uruchamia timer. Timer staje się małym prostokątem z pozostałym czasem, pauzą i resetem. Pauza na działającym staje się wznowieniem. Klik w czas znowu otwiera pełne okno.
- Ikona zostaje i dodaje kolejny timer, do limitu 5. Każdy timer to osobny prostokąt. Reset zdejmuje timer; przy braku innych wraca sama ikona.
- Karta propozycji z kroku zostaje. Zatwierdzenie otwiera pełne okno z czasem z kroku. Start po play.
- Zmiana czasu po starcie przez pełne okno (nadpisuje zakaz z PS-174). Zamknięcie bez play nie startuje nowego i nie zmienia działającego.
- Zapis lokalny, liczenie poza trybem, sygnał końca, limit 5, „Zacznij od nowa” i pasek na szczegółach bez zmiany zachowania. Pasek tylko pokazuje timery i wejście do Gotuj.
- Dostęp jak PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Sterowanie z paska na szczegółach. Globalny pasek. Powiadomienia systemowe. Pole nazwy w pełnym oknie.
- Ciemny motyw ze wzorca. Zmiana parsera (PS-175), zapisu postępu (PS-176) i paska (PS-177).
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171–PS-180 zakończone. Tryb: `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z istniejących GET z `record_visit=false`.
- Dziś: formularz „Nazwa timera” i „Czas w sekundach”, start od razu. Karta propozycji ma pola nazwy i sekund oraz „Uruchom timer”. Lista: nazwa, czas `MM:SS` (minuty mogą przekroczyć 59), Pauza/Wznów, Zatrzymaj albo Zamknij przy zakończonym.
- Limit 5, komunikat „Możesz mieć maksymalnie 5 timerów.” Zakończone liczą się do limitu. Pusta nazwa → „Krok N”. Czas pusty, zero albo niepoprawny blokuje start.
- `CookingProgressService` trzyma krok i timery w `localStorage` (`pycha:cooking-mode:progress:v1`). Stany `running` / `paused` / `finished`. Liczenie według zegara poza trybem. Sygnał tylko na wierzchu. Wyjście bez pytania. „Zacznij od nowa” czyści timery wariantu.
- Pasek PS-177 pokazuje timery i wejście do Gotuj, bez sterowania. Systemowy Wstecz z kroku > 1 cofa krok; z kroku 1 wychodzi. Motyw jasny (`color-scheme: light`). Historyjka nie woła API. RLS `recipes` bez zmian.

Zależności: PS-174, PS-175, PS-176. PS-177 nie blokuje. Ta historyjka nadpisuje PS-174/PS-175: formularz ręczny, pola na karcie, start od razu z karty, zakaz zmiany czasu po starcie oraz osobne Zamknij przy zakończonym.

## Kryteria akceptacji (Given–When–Then)

1. **Ikona bez timera.** *Given* tryb bez timerów, *When* użytkownik patrzy pod tekst kroku, *Then* widzi tylko ikonę timera. Formularza z nazwą i sekundami nie ma.
2. **Pełne okno z ikony.** *Given* ikona i mniej niż 5 timerów, *When* klika ikonę, *Then* pełne okno na całe okno trybu: `5:00`, `+0:30` / `+1:00` / `+5:00` i play. Układ jak na wzorcu, kolory z jasnego motywu. Timer jeszcze nie liczy.
3. **Ustawienie i start.** *Given* pełne okno nowego timera, *When* dokłada czas przyciskami albo wpisuje minuty i sekundy, *Then* duży czas się zmienia. *When* play przy czasie > 0, *Then* okno znika i widać mały prostokąt z pozostałym czasem, pauzą i resetem. Ikona zostaje.
4. **Pauza, wznowienie i reset.** *Given* działający prostokąt, *When* pauza, *Then* odliczanie staje, a przycisk staje się wznowieniem. *When* wznowienie, *Then* liczy od pozostałego. *When* reset, *Then* timer znika. Gdy innych nie ma, zostaje sama ikona.
5. **Klik w czas.** *Given* działający albo wstrzymany timer, *When* klik w czas, *Then* pełne okno z bieżącym pozostałym. *When* zmiana czasu i play, *Then* ten sam timer liczy od czasu z okna. *When* zamknięcie bez play, *Then* zostaje dotychczasowy bieg albo pauza.
6. **Zakończony timer.** *Given* timer na zerze, *Then* prostokąt zostaje zakończony, bez osobnego Zamknij. *When* klik w czas i play z czasem > 0, *Then* ten sam timer startuje od nowa, bez dodatkowego miejsca w limicie. *When* reset, *Then* znika.
7. **Propozycja z kroku.** *Given* karta z rozpoznanym czasem, *Then* nie ma pól nazwy i sekund i timer nie startuje sam. *When* zatwierdzenie, *Then* pełne okno z czasem z kroku; czas można zmienić przed play. *When* play, *Then* timer startuje, a karta zostaje jak w PS-175.
8. **Limit 5.** *Given* 5 timerów, w tym zakończone, *When* ikona albo zatwierdzenie propozycji, *Then* okno nowego timera się nie otwiera i widać informację o limicie. Po resecie można dodać kolejny.
9. **Zły czas.** *Given* pełne okno, *When* czas pusty, zerowy albo niepoprawny, albo sekundy poza `0–59`, *Then* play nie startuje.
10. **Zamknięcie okna.** *Given* otwarte pełne okno, *When* systemowy Wstecz, Escape albo inna akcja zamknięcia, *Then* najpierw znika to okno, bez startu i bez zmiany działającego. Wyjście z trybu jak dziś.
11. **Okno nie pauzuje.** *Given* działający timer i otwarte okno, *When* czas dochodzi do zera, *Then* zwykły koniec: sygnał na wierzchu i stan zakończony.
12. **Trwałość.** *Given* małe prostokąty, *When* zmiana kroku, odświeżenie albo ponowne „Gotuj”, *Then* prostokąty zostają z czasem z zapisu. „Zacznij od nowa” nadal czyści timery wariantu.
13. **Pasek na szczegółach.** *Given* timery w zapisie, *When* szczegóły tego wariantu, *Then* pasek tylko pokazuje timery i wejście do Gotuj.
14. **Gość i role.** *Given* gość na publicznym przepisie albo `user`, `premium` albo `admin` z dostępem, *When* „Gotuj”, *Then* ten sam wygląd, limit, sterowanie i sygnał. Gość bez osobnego logowania.
15. **Pomiar GA.** *Given* udane pokazanie trybu i zgoda na pomiar, *Then* zdarzenie GA otwarcia trybu jak w PS-171. Ta historyjka nie dodaje zdarzenia timerów.

## Przypadki brzegowe

- Nowy timer z ikony: nazwa „Krok N” z chwili startu. Z propozycji: rozpoznany fragment albo „Krok N”. Nazwa zostaje w zapisie. Przy kilku timerach prostokąt pokazuje nazwę. Duplikaty nazw dozwolone. Zmiana kroku nazwy nie zmienia.
- Godziny z kroku, np. 1,5 godziny: `90:00`. Format odliczania `MM:SS`. Przyciski dokładają czas także powyżej godziny. Krótszy czas ustawia się wpisem.
- Zamknięcie okna nowego timera bez play nie zajmuje miejsca w limicie. Play na oknie działającego albo wstrzymanego zapisuje czas z okna jako pozostały i uruchamia ten sam timer.
- Ikona przy limicie zostaje widoczna, ale nie otwiera okna nowego timera. Reset zwalnia miejsce.
- Dźwięk, wibracja i brak sygnału w tle jak dziś. Zakończony prostokąt zostaje do resetu albo „Zacznij od nowa”.
- Składniki, utrzymanie ekranu, Wstecz/Dalej, wskazówki i wyjście bez pytania bez zmian. Pełne okno zasłania tryb, łącznie z przyklejonymi Wstecz/Dalej.
- Dwie karty czytają ten sam zapis. Pasek pokazuje skutek startu, pauzy, zmiany czasu i resetu po powrocie na szczegóły.
- Uszkodzony zapis: pod krokiem sama ikona. Historyjka nie woła API i nie zmienia RLS.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Do 5 timerów; ikona pod krokiem dodaje kolejny i zostaje widoczna; każdy timer to osobny mały prostokąt.
2. Reset zdejmuje timer; przy braku innych timerów wraca ikona.
3. Przyciski `+0:30` / `+1:00` / `+5:00` plus stuknięcie w duży czas, wpis minut i sekund; godziny jako minuty, np. `90:00`.
4. Propozycja z kroku zostaje; zatwierdzenie otwiera pełne okno z czasem z kroku; start po play.
5. Układ jak na obrazku, kolory z jasnego motywu aplikacji; ciemne tło z obrazka nie wchodzi.

Runda 2: `BRAK_PYTAŃ`.

Decyzje z Jiry i z epiku:

- Gdy nie ma timera, pod tekstem kroku jest tylko ikonka. Naciśnięcie otwiera interfejs na całe okno. Po starcie timer staje się małym prostokątem z odliczaniem, pauzą i resetem. Klik w czas znowu otwiera pełne okno.
- Kilka timerów naraz, limit 5, start po geście użytkownika. Gość na publicznym przepisie ma ten sam tryb co zalogowany.

Założenia z analizy historyjki, włączone do zakresu:

- Dostęp jak w trybie Gotuj: user, premium, admin oraz gość na publicznym przepisie. Bez API, RLS, kontraktów, ról, kredytów, płatności.
- Zapis lokalny, liczenie według zegara poza trybem, sygnał końca, limit 5, „Zacznij od nowa” i pasek timerów na szczegółach bez zmiany zachowania. Pasek nadal tylko pokazuje timery i wejście do Gotuj.
- Ikona pod tekstem kroku. Pełne okno zasłania tryb. Po starcie mały prostokąt z pozostałym czasem, pauzą i resetem. Pauza na działającym timerze staje się wznowieniem. Kliknięcie w czas otwiera pełne okno.
- Zmiana czasu po starcie dozwolona przez to okno (nadpisuje zakaz z PS-174). Zamknięcie okna bez play nie startuje nowego timera i nie zmienia już działającego.
- Nazwa timera zostaje w zapisie. Przy kilku timerach mały prostokąt pokazuje nazwę. Pusta nazwa: „Krok N”.
- Zakończony timer zostaje małym prostokątem do resetu. Osobnego Zamknij przy zakończonym nie ma. Dźwięk, wibracja i brak sygnału w tle jak dziś.
- Domyślny czas na nowym oknie z ikony: `5:00`. Czas zero nie startuje. Format odliczania `MM:SS`.
- Składniki, utrzymanie ekranu, Wstecz/Dalej, wskazówki i wyjście bez pytania bez zmian. Gość ma ten sam wygląd.
- Stary formularz ręczny (nazwa i czas w sekundach) znika. Nowy timer z ikony dostaje nazwę „Krok N” z chwili startu, bo pełne okno nie ma pola nazwy.
- Karta propozycji zostaje bez pól nazwy i sekund oraz bez natychmiastowego startu. Zatwierdzenie otwiera pełne okno z czasem z kroku. Nazwa z rozpoznanego fragmentu; gdy nieczytelny — „Krok N”. Czas na oknie można zmienić przed play. Karta zostaje po starcie, jak w PS-175.
- Przy limicie 5 ikona i zatwierdzenie propozycji nie otwierają okna nowego timera; widać informację o limicie. Zakończone timery liczą się do limitu. Po resecie można dodać kolejny.
- Przyciski dokładają czas. Nie ma minusa: krótszy czas ustawia się wpisem. Sekundy we wpisie `0–59`. Pusty, zerowy albo niepoprawny wpis nie startuje.
- Kliknięcie w czas działającego albo wstrzymanego timera otwiera pełne okno z bieżącym pozostałym czasem. Play zapisuje czas z okna jako pozostały i uruchamia ten sam timer. Zamknięcie bez play zostawia dotychczasowy bieg albo pauzę.
- Kliknięcie w czas zakończonego timera też otwiera pełne okno. Play z czasem > 0 uruchamia ten sam timer od nowa, bez dodatkowego miejsca w limicie. Reset zdejmuje zakończony timer.
- Otwarcie pełnego okna nie pauzuje działającego timera. Jeśli w trakcie okna czas dojdzie do zera, zwykły koniec: sygnał na wierzchu i stan zakończony.
- Systemowy Wstecz, Escape albo inna akcja zamknięcia pełnego okna zamyka najpierw to okno, bez startu i bez zmiany działającego timera. Wyjście z trybu jak dziś.
- Małe prostokąty zostają przy zmianie kroku, po odświeżeniu i po ponownym Gotuj. Kolejność, dokładna ikona, napisy, układ prostokąta, sposób wpisu `MM:SS` i przycisk zamknięcia pełnego okna zostają w planie widoków.
- Miernik zostaje przy PS-171: zdarzenie GA otwarcia trybu. Ta historyjka nie dodaje osobnego zdarzenia timerów.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Kolejność, ikona, napisy, układ prostokąta, wpis `MM:SS` i przycisk zamknięcia okna zostają planowi widoków.

## Definition of Done

- Kryteria 1–15 spełnione. W przeglądarce sprawdzono: samą ikonę; pełne okno z `5:00` i play; start i prostokąt; drugi timer przy widocznej ikonie; pauzę, wznowienie i reset; klik w czas i zmianę czasu; zamknięcie bez play; kartę propozycji bez startu przed play; limit 5; zły czas; Wstecz przy otwartym oknie; zakończony bez Zamknij i ponowny start; zmianę kroku, odświeżenie i ponowne „Gotuj”; pasek bez sterowania. Gość i zalogowany na obu trasach. Szerokość 1280 i 375. Dźwięk, wibracja i zgaszony ekran: jeśli przeglądarka ich nie oddaje, `NIE_WYKONANO` z powodem.
- Testy Vitest obejmują ikonę bez timera, okno z `5:00`, dokładanie i wpis czasu, start po play, prostokąt z pauzą i resetem, ikonę przy istniejących timerach, limit 5 z zakończonymi, klik w czas i nadpisanie pozostałego, zamknięcie bez play, kartę bez natychmiastowego startu, blokadę przy czasie ≤ 0 i sekundach poza `0–59`, reset zakończonego, brak pauzy przy otwartym oknie, Wstecz zamykający okno bez wyjścia z trybu, trwałość po zmianie kroku i zapisie oraz pasek bez sterowania.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
