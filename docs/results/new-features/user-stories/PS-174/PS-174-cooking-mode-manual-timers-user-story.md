# PS-174: Ręczne timery w trybie gotowania

Źródło: [PS-174 — „Ręczne timery w trybie gotowania”](https://gswitalski.atlassian.net/browse/PS-174).

Slug: `cooking-mode-manual-timers`.

## Cel

Jako osoba w trybie gotowania chcę ustawić kilka nazwanych timerów i sterować nimi przy zmianie kroków, aby odmierzać czas bez wychodzenia z przepisu.

## Zakres

W zakresie:

- Kilka timerów naraz w otwartym trybie, każdy z własną nazwą i czasem; widoczne przy Wstecz/Dalej.
- Limit 5 timerów na liście tego wariantu w tej karcie, łącznie z zakończonymi.
- Pauza, wznowienie i zatrzymanie. Pauza zatrzymuje odliczanie; po wznowieniu liczy od pozostałego czasu.
- Start od razu po dodaniu. Pusta nazwa dostaje nazwę zastępczą z numeru bieżącego kroku. Czas pusty, zero albo ujemny blokuje start.
- Koniec na karcie trybu na wierzchu: krótki dźwięk i próba wibracji; gdy jedno nie zadziała, zostaje drugie i oznaczenie na liście. Zakończony timer zostaje do zamknięcia albo zatrzymania.
- Karta w tle i zgaszony ekran: timer liczy według zegara; sygnału nie ma; po powrocie widać aktualny albo zakończony stan, bez spóźnionego dźwięku.
- Wyjście przy timerze na liście pyta o potwierdzenie: przycisk wyjścia i systemowy Wstecz z kroku 1. Anulowanie zostawia ten sam krok i te same timery.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Parser czasu z tekstu kroku, automatyczny start, zapis po odświeżeniu, liczenie poza trybem, pasek na szczegółach.
- Powiadomienia systemowe. Zmiana nazwy albo czasu po starcie.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171, PS-172 i PS-173 są zakończone. Tryb jest na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`, poza layoutami. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z istniejących GET szczegółów z `record_visit=false`.
- Ekran: ładowanie, błąd, brak kroków `item` z powrotem na szczegóły, krok, składniki, wskazówki, Wstecz/Dalej, wyjście. „Wyjdź do przepisu” i systemowy Wstecz z kroku 1 wracają od razu na szczegóły. Przycisk Wstecz na kroku 1 nic nie robi. Odświeżenie zostawia tryb na kroku 1.
- Przełącznik wariantów zostaje na szczegółach. W trybie nie da się zmienić wariantu.
- W aplikacji nie ma timerów gotowania, `navigator.vibrate` ani odtwarzania dźwięku końca. `visibilitychange` obsługuje tylko ponowienie utrzymania ekranu.
- PS-116: RLS na `recipes` bez zmian. Historyjka nie woła API.

Zależność: PS-171. PS-172 i PS-173 nie blokują tej historyjki. Ta historyjka blokuje PS-175, PS-176 i PS-177.

## Kryteria akceptacji (Given–When–Then)

1. **Dodanie i start.** *Given* otwarty tryb z krokami, *When* użytkownik dodaje timer z nazwą i czasem większym od zera, *Then* timer od razu startuje i na liście widać nazwę oraz pozostały czas.
2. **Zmiana kroku.** *Given* działający timer, *When* użytkownik przechodzi Wstecz albo Dalej na ekranie albo systemowym albo przeglądarkowym Wstecz albo Dalej między krokami, *Then* timer zostaje widoczny i liczy dalej.
3. **Pauza i wznowienie.** *Given* działający timer, *When* użytkownik pauzuje, *Then* odliczanie staje. *When* wznawia, *Then* liczy od pozostałego czasu.
4. **Zatrzymanie.** *Given* timer na liście (działający, wstrzymany albo zakończony), *When* użytkownik go zatrzymuje albo zamyka, *Then* timer znika z listy trybu, bez osobnego pytania.
5. **Limit 5.** *Given* 5 timerów na liście tego wariantu, w tym zakończone, *When* użytkownik próbuje dodać szósty, *Then* timer nie powstaje i widać informację o limicie. Po zdjęciu któregoś z listy można dodać kolejny.
6. **Koniec na wierzchu.** *Given* karta trybu jest na wierzchu, *When* timer dochodzi do zera, *Then* aplikacja odtwarza krótki dźwięk i próbuje zawibrować, a timer jest oznaczony jako zakończony do zamknięcia. Gdy dźwięk albo wibracja nie zadziała, zostaje drugie i oznaczenie na liście.
7. **Karta w tle.** *Given* działający timer i karta trybu w tle, *When* mija czas, *Then* timer liczy według zegara i sygnału nie ma. *When* użytkownik wraca, *Then* widzi aktualny pozostały czas albo timer oznaczony jako zakończony, bez spóźnionego dźwięku.
8. **Zgaszony ekran.** *Given* działający timer i zgaszony ekran przy otwartej karcie trybu, *When* mija czas, *Then* zachowanie jest takie jak przy karcie w tle: liczenie według zegara, bez sygnału, po odblokowaniu zakończony timer bez spóźnionego dźwięku.
9. **Wyjście z potwierdzeniem.** *Given* na liście jest choć jeden timer, *When* użytkownik używa „Wyjdź do przepisu” albo systemowego Wstecz z kroku 1, *Then* widać pytanie o potwierdzenie. Anulowanie zostawia tryb na tym samym kroku z tymi samymi timerami. Potwierdzenie wraca na szczegóły tego wariantu i kasuje timery tej karty.
10. **Wyjście i ponowne „Gotuj”.** *Given* tryb wariantu A z timerem, *When* użytkownik wychodzi do szczegółów i ponownie otwiera „Gotuj”, *Then* lista timerów jest pusta i tryb zaczyna od pierwszego kroku.
11. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* otwiera „Gotuj”, *Then* ma te same timery, limit, sterowanie i sygnał. Rola nie zmienia zachowania. Gość nie dostaje osobnego logowania w trybie.
12. **Pusta nazwa i zły czas.** *Given* otwarty tryb, *When* użytkownik dodaje timer z pustą nazwą albo samymi spacjami i poprawnym czasem, *Then* timer startuje z nazwą zastępczą z numeru bieżącego kroku. *When* czas jest pusty, zero albo ujemny, *Then* start jest zablokowany.
13. **Odświeżenie.** *Given* timery na liście, *When* użytkownik odświeża kartę, *Then* nie ma pytania o timery, lista jest pusta i tryb wraca na krok 1, zgodnie z PS-171.

## Przypadki brzegowe

- Pusta lista timerów: wyjście i systemowy Wstecz z kroku 1 zostają natychmiastowe jak dziś. Przycisk Wstecz na kroku 1 nadal nic nie robi i nie pyta o wyjście.
- W trakcie pytania o wyjście timery liczą dalej. Koniec przy karcie na wierzchu daje sygnał mimo otwartego pytania.
- Utrata dostępu, błąd wczytania i brak kroków `item` kończą tryb bez pytania o timery.
- Nazwa zastępcza bierze numer kroku z chwili startu, np. „Krok 3”. Późniejsza zmiana kroku jej nie zmienia. Duplikaty nazw są dozwolone.
- Po starcie nie da się zmienić nazwy ani czasu. Pauza i wznowienie nie dotyczą timera zakończonego.
- Kilka timerów może skończyć się naraz: każdy dostaje oznaczenie; sygnały mogą zabrzmieć osobno albo nachodzić.
- Sygnał gra raz przy dojściu do zera na karcie na wierzchu i nie powtarza się do zamknięcia.
- Brak dźwięku i wibracji nie blokuje końca wizualnego. Start timera jest gestem użytkownika.
- Dwie karty tego samego wariantu są niezależne. W trybie nie da się przełączyć wariantu; limit 5 dotyczy wczytanego wariantu tej sesji.
- Timery zostają widoczne i sterowalne przy wskazówkach i na ostatnim kroku.
- Stany ładowania, błędu, braku dostępu, składników i utrzymania ekranu zostają jak w PS-171, PS-172 i PS-173. Baner Clickio nie blokuje timerów.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Przy końcu aplikacja odtwarza krótki dźwięk i próbuje zawibrować; gdy jedno nie zadziała, zostaje drugie i oznaczenie na liście.
2. W tle timer liczy według zegara; po powrocie widać aktualny czas. Sygnał gra tylko wtedy, gdy karta trybu jest na wierzchu. Timer skończony w tle po powrocie jest zakończony, bez spóźnionego dźwięku.
3. Gdy na liście jest choć jeden timer (działający, wstrzymany albo zakończony), wyjście pyta o potwierdzenie; anulowanie zostawia użytkownika w trybie.
4. Limit 5 liczy wszystkie timery na liście, także zakończone; szósty nie powstanie, dopóki użytkownik nie zamknie albo nie zatrzyma któregoś.

Runda 2 — odpowiedzi użytkownika:

1. Potwierdzenie jest przy każdym zejściu z trybu, gdy na liście jest timer: przycisk wyjścia i systemowy Wstecz z pierwszego kroku. Anulowanie zostawia użytkownika w trybie na tym samym kroku, z tymi samymi timerami.
2. Zgaszony ekran działa jak karta w tle: timer liczy dalej, sygnału nie ma, po odblokowaniu widać zakończony timer bez spóźnionego dźwięku.

Decyzje z epiku i z Jiry:

- Kilka timerów ręcznych naraz, każdy z własną nazwą i czasem, widocznych przy przechodzeniu między krokami. Aplikacja nie uruchamia timera sama.
- Gość na publicznym przepisie ma te same timery co zalogowany.
- Pauza zatrzymuje odliczanie; po wznowieniu liczy od pozostałego czasu.
- W tej historyjce timery żyją tylko w bieżącym pobycie w trybie tej karty. Ciągłość poza trybem i po odświeżeniu daje późniejszy zapis lokalny.

Założenia z analizy historyjki, włączone do zakresu:

- Limit 5 dotyczy jednego wariantu w tej karcie. Timery różnych przepisów i wariantów są niezależne. Dwie karty nie dzielą listy.
- Historyjka nie woła API, nie zmienia RLS i nie zapisuje timerów w bazie. Tryb zostaje darmowy.
- Pusta lista: wyjście bez pytania. Odświeżenie nie pyta o timery.
- Zakończony timer zdejmuje się tą samą akcją co zatrzymanie.
- Kolejność timerów na liście, dokładny tekst potwierdzenia, „koniec” i limitu, format wpisywania czasu, maksymalny czas i układ listy względem kroku zostają w planie widoków.
- Miernik zostaje przy PS-171: zdarzenie GA otwarcia trybu. Ta historyjka nie dodaje osobnego zdarzenia timerów.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Napisy, format czasu i układ listy zostają planowi widoków.

## Definition of Done

- Kryteria 1–13 spełnione. W przeglądarce sprawdzono dodanie timera, zmianę kroku, pauzę i wznowienie, zatrzymanie, limit 5 z zakończonym na liście, koniec z oznaczeniem, kartę w tle, potwierdzenie wyjścia przyciskiem i systemowym Wstecz z kroku 1 (anulowanie i potwierdzenie), pustą listę bez pytania, ponowne „Gotuj” z pustą listą, pustą nazwę, zablokowany start przy złym czasie oraz odświeżenie. Sprawdzono gościa na publicznym przepisie i zalogowanego na obu trasach trybu. Szerokość 1280 i 375, bo lista timerów zmienia układ pełnego ekranu. Dźwięk, wibracja i zgaszony ekran: jeśli automatyczna przeglądarka ich nie oddaje, `NIE_WYKONANO` z powodem, bez zmiany zakresu.
- Testy Vitest obejmują start z nazwą i czasem, nazwę zastępczą, blokadę startu przy czasie ≤ 0, pauzę i wznowienie od pozostałego czasu, zatrzymanie, limit 5 łącznie z zakończonymi, widoczność przy zmianie kroku, oznaczenie końca, brak sygnału gdy karta nie jest na wierzchu, liczenie według zegara po powrocie, potwierdzenie wyjścia i anulowanie, natychmiastowe wyjście przy pustej liście oraz pustą listę po ponownym wejściu.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
