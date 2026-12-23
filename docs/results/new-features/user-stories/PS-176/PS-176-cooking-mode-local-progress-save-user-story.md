# PS-176: Lokalny zapis kroku i timerów

Źródło: [PS-176 — „Lokalny zapis kroku i timerów”](https://gswitalski.atlassian.net/browse/PS-176).

Slug: `cooking-mode-local-progress-save`.

Rodzic: [PS-170 — „Tryb gotowania krok po kroku”](https://gswitalski.atlassian.net/browse/PS-170).

## Cel

Jako osoba gotująca chcę, żeby w tej przeglądarce wracał ten sam krok i pozostały czas timerów, abym po odświeżeniu albo ponownym „Gotuj” nie zaczynał przepisu od zera.

## Zakres

W zakresie:

- Jeden wspólny zapis na wariant w tej przeglądarce, bez przypisania do konta.
- Po odświeżeniu albo ponownym „Gotuj” wraca zapisany krok i pozostały czas.
- Timery liczą według zegara także poza trybem, po zamknięciu karty i po wyjściu z trybu. Wyjście nie pauzuje i nie kasuje zapisu.
- Po zalogowaniu albo wylogowaniu ten sam krok i te same timery, o ile jest dostęp do przepisu.
- Zmiana wariantu: „Gotuj” B przywraca zapis B albo start od kroku 1. Timery A zostają w zapisie A.
- „Zacznij od nowa”: pierwszy krok i wyczyszczone timery tego wariantu.
- Sygnał końca w otwartej karcie także poza trybem. Na innej stronie powrót zwykłą nawigacją.
- Dwie karty czytają ten sam zapis; pozostały czas z zegara.
- Wyjście przy timerach od razu, bez dialogu z PS-174. Wstrzymany timer zostaje wstrzymany. Sygnał tylko gdy karta jest na wierzchu. „Zacznij od nowa” pyta o potwierdzenie.
- Ten sam dostęp co PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Pasek na szczegółach (PS-177), zapis na koncie i na innym urządzeniu, praca bez sieci przy pierwszym wczytaniu przepisu, powiadomienia systemowe, dziennik w bazie.
- Sterowanie timerem poza trybem. Ukrycie składników zostaje osobną preferencją z PS-178.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171–PS-175 i PS-178 są zakończone. Tryb: `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Odczyt z istniejących GET z `record_visit=false`. Adres trybu nie zawiera numeru kroku.
- Odświeżenie i ponowne „Gotuj” startują od kroku 1 z pustą listą. Timery żyją w pamięci karty (`running` / `paused` / `finished`, limit 5). Wyjście przy timerach pyta i kasuje listę. Sygnał gra, gdy karta trybu jest na wierzchu.
- PS-178 zapisuje flagę ukrycia składników w `localStorage`. Postępu kroku i timerów aplikacja nie zapisuje. RLS `recipes` bez zmian. Historyjka nie woła API.

Zależności: PS-171, PS-174. PS-175 nie jest wymagane: zapis obejmuje każdy timer z PS-174, także uruchomiony z propozycji. Ta historyjka blokuje PS-177 i nadpisuje PS-171/PS-174: każde wejście od kroku 1, pusta lista po odświeżeniu, kasowanie timerów przy wyjściu, pytanie o wyjście i niezależne karty.

## Kryteria akceptacji (Given–When–Then)

1. **Odświeżenie i ponowne „Gotuj”.** *Given* tryb na kroku 3 z działającym timerem, *When* użytkownik odświeża kartę albo ponownie otwiera „Gotuj” tego wariantu, albo wkleja adres trybu, *Then* zostaje w trybie (przy odświeżeniu), wraca krok 3 i pozostały czas liczony z zegara. Adres nie zawiera numeru kroku.
2. **Wyjście bez pytania.** *Given* na liście jest choć jeden timer, *When* użytkownik używa „Wyjdź do przepisu” albo systemowego Wstecz z kroku 1, *Then* od razu wraca na szczegóły tego wariantu, bez dialogu z PS-174. Krok i timery zostają w zapisie.
3. **Powrót po wyjściu.** *Given* działający timer, *When* użytkownik wychodzi do szczegółów, czeka i ponownie otwiera „Gotuj”, *Then* timer nie pauzował; widać zapisany krok i aktualny pozostały czas.
4. **Zamknięcie karty.** *Given* działający timer, *When* użytkownik zamyka kartę i później otwiera ten sam wariant w tej przeglądarce, *Then* pozostały czas wynika z zegara; jeśli czas minął, timer jest zakończony, bez spóźnionego dźwięku.
5. **Wstrzymany timer.** *Given* wstrzymany timer, *When* odświeżenie, wyjście albo zamknięcie karty i ponowne „Gotuj”, *Then* timer zostaje wstrzymany z tym samym pozostałym czasem, dopóki użytkownik go nie wznowi.
6. **Login i logout z dostępem.** *Given* zapisany postęp na publicznym przepisie, *When* użytkownik loguje się albo wylogowuje i nadal ma dostęp, *Then* widzi ten sam krok i te same timery.
7. **Zmiana wariantu.** *Given* postęp wariantu A, *When* na szczegółach wybiera wariant B i otwiera „Gotuj”, *Then* tryb B przywraca zapis B, jeśli istnieje; gdy B nie ma zapisu, start od kroku 1. Timery A zostają w zapisie A.
8. **Zacznij od nowa.** *Given* tryb pokazuje kroki, *When* użytkownik wybiera „Zacznij od nowa” i potwierdza, *Then* tryb wraca do pierwszego kroku i czyści timery tylko tego wariantu. Anulowanie zostawia ten sam krok i te same timery. Przycisk jest dostępny także na kroku 1 bez timerów.
9. **Sygnał poza trybem.** *Given* karta aplikacji jest na wierzchu poza trybem, *When* zapisany działający timer tej przeglądarki dochodzi do zera, *Then* sygnał gra w tej karcie, także gdy otwarty jest inny przepis.
10. **Tło i zgaszony ekran.** *Given* karta w tle albo zgaszony ekran, *When* mija czas, *Then* sygnału nie ma. Po powrocie widać zakończony timer bez spóźnionego dźwięku.
11. **Dwie karty.** *Given* dwie karty tej samej przeglądarki z tym samym wariantem, *When* w jednej zmienia się krok albo timer, *Then* druga czyta ten sam zapis bez ręcznego odświeżenia. Sygnał może zabrzmieć w każdej otwartej karcie na wierzchu.
12. **Systemowy Wstecz po przywróceniu.** *Given* przywrócony krok dalszy niż pierwszy, *When* systemowy Wstecz, *Then* cofa o jeden krok. Na pierwszym kroku wychodzi do szczegółów bez pytania.
13. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* otwiera „Gotuj”, *Then* ma ten sam zapis, odczyt i sygnał. Gość nie dostaje osobnego logowania w trybie.
14. **Pomiar GA.** *Given* udane pokazanie trybu i zgoda na pomiar, *When* tryb się pokazuje, *Then* zdarzenie GA otwarcia trybu zostaje jak w PS-171, także przy powrocie do zapisanego kroku.

## Przypadki brzegowe

- Inne urządzenie albo inna przeglądarka: start od pierwszego kroku, bez timerów.
- Przepis zmieniony i zapisany krok już nie istnieje: tryb od pierwszego kroku; timery zostają. Gdy numer nadal istnieje, wraca ten numer, nawet jeśli treść kroku się zmieniła.
- Utrata dostępu (wylogowanie z przepisu prywatnego): tryb niedostępny; zapis zostaje i wraca po ponownym zalogowaniu z dostępem.
- Otwarcie innego przepisu nie zatrzymuje timerów poprzedniego wariantu.
- Uszkodzony albo nieczytelny zapis lokalny: start jak bez zapisu (pierwszy krok, brak timerów).
- Ktokolwiek w tej przeglądarce otworzy ten sam wariant i ma dostęp, widzi ten sam krok i te same timery.
- W trakcie pytania o reset działające timery liczą dalej; koniec przy karcie na wierzchu daje sygnał. Druga karta po potwierdzonym resecie czyta wyczyszczony zapis.
- Pauza i wznowienie tylko w trybie. Zakończony timer zostaje na liście trybu do zamknięcia albo „Zacznij od nowa”.
- Reset nie jest na szczegółach. Flaga ukrycia składników z PS-178 nie wchodzi do zapisu postępu.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Wyjście z trybu przy timerach: od razu, bez pytania. Krok i timery zostają w zapisie i liczą dalej. Dialog z PS-174 znika.
2. Wstrzymany timer zostaje wstrzymany z tym samym pozostałym czasem po odświeżeniu, wyjściu i zamknięciu karty, dopóki użytkownik go nie wznowi.
3. Sygnał końca gra tylko wtedy, gdy karta aplikacji jest na wierzchu, także poza trybem; w tle i przy zgaszonym ekranie po powrocie widać zakończony timer bez spóźnionego dźwięku.
4. „Zacznij od nowa” jest w trybie „Gotuj” i pyta o potwierdzenie, bo kasuje krok i timery wariantu.

Runda 2: `BRAK_PYTAŃ`.

Decyzje z epiku i z Jiry:

- Zapis w tej przeglądarce; po odświeżeniu albo ponownym „Gotuj” ten sam krok i pozostały czas; na innym urządzeniu start od początku.
- Jeden wspólny zapis na przepis/wariant; po logowaniu i wylogowaniu ten sam stan.
- Timery liczą dalej według zegara poza trybem; sygnał działa, dopóki karta jest otwarta.
- Zapis jest przypisany do `id` wariantu, nie do konta.
- Ta historyjka nadpisuje zachowanie PS-171/PS-174 „każde wejście od pierwszego kroku / timery tylko w jednym pobycie”.
- Mechanizm zapisu jest wyborem implementacji.

Założenia z analizy historyjki, włączone do zakresu:

- Dostęp jak w PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie. RLS `recipes` bez zmian. Brak nowego API i zapisu postępu w bazie.
- Zapis przypisany do `id` wczytanego wariantu (`recipe.id` po `?variant=`), nie do konta i nie do trasy `/recipes` vs `/explore`. Ten sam wariant na obu trasach dzieli jeden zapis.
- Zapis obejmuje numer kroku `item` oraz listę timerów: nazwę, stan (działa / wstrzymany / zakończony), pozostały czas albo znacznik końca według zegara, oraz czy sygnał końca już wybrzmiał w tej przeglądarce. Limit 5 liczy wszystkie timery zapisu tego wariantu, także zakończone i wstrzymane.
- Technika zapisu w przeglądarce zostaje w planie implementacji. Uszkodzony, nieczytelny albo niedostępny zapis działa jak brak zapisu: krok 1, brak timerów. Bieżąca sesja trybu nadal działa w pamięci karty.
- Zapis nie wygasa sam. Znika przez „Zacznij od nowa”, ręczne zamknięcie timerów przy pozostawieniu kroku albo wyczyszczenie danych przeglądarki.
- „Wyjdź do przepisu” i systemowy Wstecz z kroku 1 wychodzą od razu, także gdy na liście są timery. Wyjście nie pauzuje i nie kasuje zapisu.
- Wstrzymany timer nie liczy według zegara. Po odświeżeniu, wyjściu, zamknięciu karty i ponownym „Gotuj” zostaje wstrzymany z tym samym pozostałym czasem.
- Działający timer liczy według zegara także poza trybem, po zamknięciu karty i po wyjściu. Zakończony zostaje na liście trybu do zamknięcia albo „Zacznij od nowa”.
- Pauza i wznowienie nadal są tylko w trybie. Poza trybem użytkownik nie steruje timerem; pasek na szczegółach zostaje w PS-177.
- Sygnał gra tylko gdy karta aplikacji jest na wierzchu, także poza trybem. Jeśli czas minął przy zamkniętej karcie, timer jest zakończony bez spóźnionego dźwięku.
- Sygnał gra raz na timer w tej przeglądarce. Przy dwóch otwartych kartach na wierzchu może zabrzmieć w każdej, zanim zapis oznaczy, że już wybrzmiał. Karta w tle nie dostaje spóźnionego dźwięku po powrocie.
- Sygnał w otwartej karcie na wierzchu dotyczy każdego zapisanego działającego timera tej przeglądarki, nie tylko bieżącego przepisu. Otwarcie innego przepisu nie zatrzymuje timerów poprzednich wariantów.
- Na innej stronie powrót zostaje zwykłą nawigacją. Pasek timerów na szczegółach poza tą historyjką.
- „Zacznij od nowa” pyta o potwierdzenie. Potwierdzenie wraca do pierwszego kroku i czyści timery tylko tego wariantu. Anulowanie zostawia ten sam krok i te same timery.
- Przycisk dostępny zawsze, gdy tryb pokazuje kroki, także na kroku 1 bez timerów.
- W trakcie pytania o reset działające timery liczą dalej. Koniec przy karcie na wierzchu daje sygnał mimo otwartego pytania.
- Druga karta po potwierdzonym resecie czyta wyczyszczony zapis tego wariantu.
- Reset nie jest na szczegółach; pasek z PS-177 może później odwołać się do tej samej akcji w „Gotuj”.
- Odświeżenie adresu trybu zostawia użytkownika w trybie i przywraca zapisany krok oraz timery. Ponowne „Gotuj” i wklejony adres trybu też wracają do zapisu. Adres nadal nie zawiera numeru kroku.
- Po przywróceniu kroku dalszego niż pierwszy systemowy Wstecz cofa o jeden krok, a na pierwszym wychodzi do szczegółów bez pytania.
- Każdy wariant ma własny zapis. Wejście w „Gotuj” wariantu B przywraca zapis B, jeśli istnieje; gdy B nie ma zapisu, start od kroku 1. Timery A zostają w zapisie A.
- Zapisany krok to numer na liście kroków `item`. Gdy po edycji ten numer już nie istnieje, tryb startuje od kroku 1; timery zostają. Gdy numer nadal istnieje, wraca ten numer, nawet jeśli treść kroku się zmieniła.
- Druga karta czyta ten sam zapis: zmiana kroku albo timera w jednej jest widoczna w drugiej bez ręcznego odświeżenia. Pozostały czas zawsze z zegara. Przy równoczesnej zmianie wygrywa ostatni zapis.
- Po zalogowaniu albo wylogowaniu zapis zostaje. Na publicznym przepisie użytkownik widzi ten sam krok i te same timery. Po wylogowaniu z przepisu prywatnego tryb jest niedostępny; zapis wraca po ponownym zalogowaniu z dostępem. Sygnał w otwartej karcie na wierzchu może zabrzmieć także wtedy, gdy użytkownik chwilowo nie ma dostępu do przepisu.
- Ktokolwiek w tej przeglądarce otworzy ten sam wariant i ma dostęp, widzi ten sam krok i te same timery. Inna przeglądarka, profil albo urządzenie startuje od kroku 1 bez timerów.
- Ukrycie składników zostaje osobną preferencją z PS-178 i nie wchodzi do zapisu postępu wariantu.
- Pasek na szczegółach, zapis na koncie, praca bez sieci przy pierwszym wczytaniu, powiadomienia systemowe i dziennik w bazie zostają poza zakresem. PS-175 nie jest wymagane.
- Ta historyjka nadpisuje PS-171/PS-174: każde wejście od kroku 1, pusta lista po odświeżeniu, kasowanie timerów przy wyjściu, pytanie o wyjście i niezależne karty.
- Zdarzenie GA otwarcia trybu zostaje jak w PS-171, także przy powrocie do zapisanego kroku.
- Dokładne napisy „Zacznij od nowa”, potwierdzenia resetu i komunikatu uszkodzonego zapisu zostają w planie widoków.
- Miernik sukcesu: po odświeżeniu albo ponownym „Gotuj” użytkownik widzi zapisany krok i pozostały czas; wyjście nie kasuje timerów; wstrzymany timer zostaje wstrzymany; „Zacznij od nowa” po potwierdzeniu czyści tylko ten wariant.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Technika zapisu, napisy resetu i komunikat uszkodzonego zapisu zostają planom implementacji.

## Definition of Done

- Kryteria 1–14 spełnione. W przeglądarce sprawdzono odświeżenie i ponowne „Gotuj”, wyjście bez pytania, wstrzymany timer, login/logout, zmianę wariantu, reset z potwierdzeniem i anulowaniem, sygnał poza trybem, kartę w tle, dwie karty oraz gościa na obu trasach. Szerokość 1280 i 375. Dźwięk, wibracja i zgaszony ekran: jeśli automatyczna przeglądarka ich nie oddaje, `NIE_WYKONANO` z powodem.
- Testy Vitest obejmują przywrócenie kroku i timerów, liczenie z zegara, wstrzymany timer, limit 5, wyjście bez kasowania zapisu, reset, uszkodzony zapis, osobny zapis wariantu, dwie karty, sygnał tylko na wierzchu oraz to, że flaga ukrycia składników nie wchodzi do zapisu postępu.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
