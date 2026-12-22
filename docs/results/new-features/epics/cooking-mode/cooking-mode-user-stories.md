# Historyjki epiku: Tryb gotowania krok po kroku

- Epik: [PS-170](https://gswitalski.atlassian.net/browse/PS-170) — Tryb gotowania krok po kroku
- Obszar: `cooking-mode`
- Analiza: `docs/results/new-features/epics/cooking-mode/cooking-mode-analysis.md`
- Data listy: 22 grudnia 2026

Kolejność implementacji jest kolejnością kluczy. PS-171 blokuje pozostałe historyjki. PS-172 i PS-173 można robić równolegle po PS-171. PS-174 wymaga PS-171. PS-175 wymaga PS-174. PS-176 wymaga PS-171 i PS-174; PS-175 nie jest wymagane. PS-177 wymaga PS-174 i PS-176. Zdarzenie GA przy otwarciu trybu wchodzi z PS-171.

| Klucz | Slug | Zależności |
|---|---|---|
| PS-171 | `cooking-mode-step-navigation` | PS-110, PS-116 |
| PS-172 | `cooking-mode-ingredients-panel` | PS-171 |
| PS-173 | `cooking-mode-screen-wake-lock` | PS-171 |
| PS-174 | `cooking-mode-manual-timers` | PS-171 |
| PS-175 | `cooking-mode-step-time-suggest` | PS-174 |
| PS-176 | `cooking-mode-local-progress-save` | PS-171, PS-174 |
| PS-177 | `cooking-mode-detail-timer-bar` | PS-174, PS-176 |

---

### PS-171: Wejście „Gotuj” i nawigacja kroków

**Slug:** `cooking-mode-step-navigation`

**Zależności:** PS-110, PS-116

**Opis:**

Jako osoba gotująca (zalogowana albo gość na publicznym przepisie) chcę otworzyć przepis na pełnym ekranie i iść krok po kroku, aby czytać jeden duży krok bez wracania do zwykłych szczegółów z mokrymi rękami.

**Zakres:**

- Przycisk „Gotuj” na `/recipes/…` i `/explore/recipes/…` dla bieżącego wariantu.
- Dostęp jak do przepisu: user, premium, admin oraz gość na publicznym.
- Pełny ekran: jeden krok `item`, duży tekst, Wstecz/Dalej, numer, nazwa sekcji, wyjście do szczegółów tego wariantu.
- Nagłówki nie są krokami. Wskazówki jako dodatkowa sekcja.
- Ukryte: pasek boczny, dolny pasek, topbar, nagłówek publiczny, zwykły nagłówek szczegółów, stopka i FAB planu.
- Zdarzenie GA przy otwarciu. Odczyt z istniejących GET. Tryb darmowy.

**Zakres wyłączony:**

- Składniki w trybie, utrzymanie ekranu, timery, zapis lokalny, pasek na szczegółach.
- Wejście z planu, zakupów i książek.
- Przeliczanie porcji, praca bez sieci, zmiana zapisu i RLS.

**Kryteria akceptacji:**

1. Given zalogowany właściciel na `/recipes/:id-:slug` z co najmniej jednym krokiem `item`, When klika „Gotuj”, Then pełny ekran z pierwszym krokiem, numerem 1 i wyjściem do szczegółów.
2. Given gość na publicznym `/explore/recipes/:id-:slug`, When klika „Gotuj”, Then ten sam pełny ekran i nawigacja co zalogowany, bez dodatkowego logowania.
3. Given zalogowany user/premium/admin na publicznym przepisie w explore, When otwiera „Gotuj”, Then tryb na tym samym wariancie co szczegóły.
4. Given przepis z nagłówkami sekcji, When Dalej, Then nagłówek nie dostaje numeru i nie jest osobnym krokiem, przy kroku widać nazwę sekcji.
5. Given pierwszy krok, When sterowanie, Then Wstecz nieaktywne; na ostatnim Dalej nieaktywne, wyjście dostępne.
6. Given wskazówki, When tryb otwarty, Then wskazówki jako dodatkowa sekcja bez własnej nawigacji.
7. Given otwarty tryb, When patrzy na ekran, Then brak paska bocznego, dolnego paska, topbaru/nagłówka publicznego, zwykłego nagłówka, stopki i FAB planu.
8. Given otwarty tryb, When wychodzi, Then szczegóły tego samego wariantu (ta sama trasa i `?variant=`).
9. Given brak dostępu do prywatnego/współdzielonego/usuniętego, When próba szczegółów albo trybu, Then ten sam brak dostępu co dziś.
10. Given udane otwarcie i zgoda na pomiar, When tryb się pokazuje, Then zdarzenie GA; bez zgody tryb działa.
11. Given otwarcie trybu, When `recipe_detail_visits` już zapisał wejście, Then samo „Gotuj” nie dopisuje kolejnego wejścia na szczegóły.

**Przypadki brzegowe:**

- Brak kroku `item` → „Gotuj” niedostępne z informacją.
- Kroki przed pierwszym nagłówkiem → numeracja od 1.
- Gość z `/recipes/:id` trafia na explore.
- Błąd wczytania = stan szczegółów.
- Brak sieci → tryb się nie otwiera.
- Każde wejście w PS-171 zaczyna od kroku 1 (zapis w PS-176).

**Decyzje i założenia:**

- Decyzja: gość uruchamia tryb na publicznym przepisie tak samo jak zalogowany: ten sam pełny ekran i nawigacja kroków, bez osobnego ekranu logowania.
- Decyzja: tryb jest darmowy, nie jest wyróżnikiem Premium i nie zużywa kredytów AI.
- Założenie: odczyt zostaje na istniejących GET szczegółów (`/recipes/{id}` i `/explore/recipes/{id}`). Nowe tabele, migracje i zmiana RLS nie są potrzebne. PS-110 daje wariant z `?variant=`; PS-116 zostawia dotychczasowy dostęp do przepisu.
- Założenie: widoczność `SHARED` działa jak prywatna: dostęp ma tylko autor. Usunięty przepis (`deleted_at`) nie jest czytany.
- Założenie: Clickio może ograniczyć pomiar GA i nie blokuje funkcji.
- Założenie: dokładne napisy sterowania i informacja przy braku kroku `item` zostają założeniami implementacyjnymi w planie widoków.

---

### PS-172: Składniki w trybie gotowania

**Slug:** `cooking-mode-ingredients-panel`

**Zależności:** PS-171

**Opis:**

Jako osoba w trybie gotowania chcę widzieć pełną listę składników przepisu, aby nie wracać do szczegółów po ilość i nazwę składnika.

**Zakres:**

- Pełna lista składników bieżącego wariantu.
- Od 769 px lista obok kroku.
- Poniżej 769 px rozwijana sekcja, domyślnie zwinięta.

**Zakres wyłączony:**

- Przeliczanie porcji i zmiana składników.
- Timery, utrzymanie ekranu i zapis lokalny.

**Kryteria akceptacji:**

1. Given tryb ≥ 769 px, Then krok i pełna lista składników obok.
2. Given tryb < 769 px, When otwarcie, Then sekcja składników zwinięta.
3. Given zwinięta sekcja na telefonie, When rozwija, Then pełna lista wariantu z nagłówkami.
4. Given pusta lista składników, Then ten sam pusty stan co szczegóły („Brak elementów”).

**Przypadki brzegowe:**

- Zmiana szerokości przełącza układ.
- Zwinięcie wraca do domyślnego przy ponownym wejściu.
- Składniki należą do wariantu z PS-171.

**Decyzje i założenia:**

- Decyzja: tryb pokazuje pełną listę składników przepisu (obok na szerokim ekranie, jako rozwijana sekcja na telefonie), bez przeliczania porcji.
- Założenie: próg 769 px pokrywa się z układem dwóch kolumn na zwykłych szczegółach.
- Założenie: nagłówki sekcji składników są w pełnej liście tak jak na szczegółach.
- Założenie: składniki pochodzą z tego samego GET szczegółów co kroki w PS-171.

---

### PS-173: Utrzymanie ekranu w trybie gotowania

**Slug:** `cooking-mode-screen-wake-lock`

**Zależności:** PS-171

**Opis:**

Jako osoba gotująca chcę, żeby ekran nie gasł w trakcie trybu, abym mógł czytać kroki bez ciągłego budzenia telefonu.

**Zakres:**

- Włączenie utrzymania ekranu przy wejściu do trybu, zwolnienie przy wyjściu.
- Utrzymanie tylko w trybie gotowania.
- Brak API albo odmowa: tryb działa i krótka informacja, że ekran może zgasnąć.

**Zakres wyłączony:**

- Utrzymanie ekranu na szczegółach i innych stronach.
- Powiadomienia systemowe.

**Kryteria akceptacji:**

1. Given obsługa wake lock, When wejście w „Gotuj”, Then ekran utrzymywany.
2. Given aktywne utrzymanie, When wyjście do szczegółów, Then zwolnione.
3. Given brak obsługi albo odmowa, When „Gotuj”, Then tryb działa i informacja że ekran może zgasnąć.
4. Given poza trybem, Then aplikacja nie utrzymuje ekranu.

**Przypadki brzegowe:**

- Utrata utrzymania w tle → ponowna próba po powrocie.
- iPhone Safari/PWA sprawdzić na urządzeniu przed implementacją.

**Decyzje i założenia:**

- Decyzja: gość na publicznym przepisie ma to samo utrzymanie ekranu co zalogowany.
- Założenie: Screen Wake Lock na iPhonie w Safari i PWA może nie utrzymać ekranu. Brak obsługi nie zmienia decyzji produktowych: tryb działa z krótką informacją.
- Założenie: dokładny tekst informacji o gasnącym ekranie zostaje założeniem implementacyjnym w planie widoków.

---

### PS-174: Ręczne timery w trybie gotowania

**Slug:** `cooking-mode-manual-timers`

**Zależności:** PS-171

**Opis:**

Jako osoba w trybie gotowania chcę ustawić kilka nazwanych timerów i sterować nimi przy zmianie kroków, aby odmierzać czas bez wychodzenia z przepisu.

**Zakres:**

- Kilka timerów z nazwą i czasem, widoczne przy zmianie kroków.
- Limit 5 na wariant w tej karcie.
- Pauza, wznowienie i zatrzymanie.
- Sygnał końca w otwartej karcie w trybie.

**Zakres wyłączony:**

- Parser czasu z tekstu kroku.
- Zapis po odświeżeniu, liczenie poza trybem i pasek na szczegółach.
- Powiadomienia systemowe i automatyczny start.

**Kryteria akceptacji:**

1. Given otwarty tryb, When dodaje timer z nazwą i czasem, Then start i widać nazwę oraz pozostały czas.
2. Given działający timer, When Wstecz/Dalej, Then timer widoczny i liczy dalej.
3. Given działający timer, When pauza, Then staje; When wznowienie, Then od pozostałego czasu.
4. Given timer na liście, When zatrzymanie, Then znika z listy trybu.
5. Given 5 timerów, When szósty, Then nie powstaje i informacja o limicie.
6. Given timer do zera w trybie, Then sygnał dźwięk/wibracja i oznaczenie zakończony do zamknięcia.
7. Given tryb wariantu A z timerem, When wyjście i ponowne „Gotuj”, Then w PS-174 lista pusta i start od kroku 1 (ciągłość daje PS-176).

**Przypadki brzegowe:**

- Pusta nazwa → nazwa z numeru kroku.
- Czas ≤ 0 → start zablokowany.
- Brak dźwięku/wibracji → koniec wizualny.
- Wyjście kończy sesję timerów tej karty.
- Odświeżenie kasuje timery zgodnie z PS-171.

**Decyzje i założenia:**

- Decyzja: kilka timerów ręcznych naraz, każdy z własną nazwą i czasem, widocznych podczas przechodzenia między krokami. Aplikacja nie uruchamia timera sama.
- Decyzja: gość na publicznym przepisie ma te same timery co zalogowany.
- Założenie: limit 5 dotyczy jednego wariantu. Timery różnych przepisów i wariantów są niezależne.
- Założenie: pauza zatrzymuje odliczanie; po wznowieniu liczy od pozostałego czasu.
- Założenie: kolejność timerów na liście, dokładny tekst „koniec” i format edycji czasu zostają założeniami implementacyjnymi w planie widoków.

---

### PS-175: Propozycja czasu z tekstu kroku

**Slug:** `cooking-mode-step-time-suggest`

**Zależności:** PS-174

**Opis:**

Jako osoba w trybie gotowania chcę dostać propozycję timera, gdy w bieżącym kroku da się rozpoznać czas, abym zatwierdził start zamiast przepisywać minuty ręcznie.

**Zakres:**

- Parser minut, godzin (także „1,5 godziny”), sekund, „ok.” / „około” oraz zakresu z myślnikiem, półpauzą albo „do”.
- Zakres = jedna propozycja z dłuższym końcem.
- Kilka osobnych czasów = kilka propozycji.
- Start po zatwierdzeniu; czas można zmienić przed startem.
- Nazwa z rozpoznanego fragmentu albo z numeru kroku.

**Zakres wyłączony:**

- Automatyczny start timera.
- Temperatura jako czas i „kilka sekund” bez liczby.
- Parser poza trybem, zapis lokalny i pasek na szczegółach.

**Kryteria akceptacji:**

1. Given „10 minut”, Then propozycja 10 minut, bez auto-startu.
2. Given propozycja, When zatwierdza, Then timer z PS-174.
3. Given propozycja, When zmienia czas i zatwierdza, Then start ze zmienionym czasem.
4. Given „25–30 minut” albo „od 25 do 30 minut”, Then jedna propozycja 30 minut.
5. Given „1–2 godziny”, Then jedna propozycja 2 godzin.
6. Given dwa osobne czasy, Then dwie propozycje do osobnego zatwierdzenia.
7. Given temperatura albo „kilka sekund” bez liczby, Then brak propozycji.
8. Given 5 timerów, When zatwierdza kolejną propozycję, Then limit z PS-174.

**Przypadki brzegowe:**

- „ok.” / „około 10 minut” → 10 minut.
- „1,5 godziny” → 90 minut.
- Fałszywe rozpoznanie → ignoruj albo ręczny timer.
- Zmiana kroku chowa propozycje.
- Odrzucenie nie blokuje ręcznego timera.

**Decyzje i założenia:**

- Decyzja: gdy w bieżącym kroku da się rozpoznać zapis czasu, aplikacja proponuje timer; użytkownik zatwierdza start.
- Decyzja: przy zakresie, np. „25–30 minut”, jedna propozycja z dłuższym końcem (30 minut); przed startem można zmienić czas ręcznie.
- Założenie: polskie zapisy czasu są różnorodne. Fałszywa propozycja albo pominięty czas zostawia użytkownikowi ręczny timer.
- Założenie: brak rozpoznanego czasu = tylko ręczny timer z PS-174.
- Założenie: dokładne napisy propozycji i sterowania zatwierdzeniem zostają założeniami implementacyjnymi w planie widoków.

---

### PS-176: Lokalny zapis kroku i timerów

**Slug:** `cooking-mode-local-progress-save`

**Zależności:** PS-171, PS-174

**Opis:**

Jako osoba gotująca chcę, żeby w tej przeglądarce wracał ten sam krok i pozostały czas timerów, abym po odświeżeniu albo ponownym „Gotuj” nie zaczynał przepisu od zera.

**Zakres:**

- Jeden wspólny zapis na wariant w przeglądarce, bez przypisania do konta.
- Po odświeżeniu albo ponownym „Gotuj” wraca krok i pozostały czas.
- Timery liczą według zegara poza trybem i po zamknięciu karty.
- Wyjście z trybu nie pauzuje timerów.
- Po zalogowaniu albo wylogowaniu ten sam stan przy zachowanym dostępie.
- Zmiana wariantu → krok 1 nowego; timery starego zostają w zapisie starego.
- Akcja „Zacznij od nowa”.
- Sygnał końca poza trybem przy otwartej karcie.
- Dwie karty czytają ten sam zapis.

**Zakres wyłączony:**

- Pasek timerów na szczegółach (PS-177).
- Zapis na koncie i na innym urządzeniu.
- Praca bez sieci przy pierwszym wczytaniu.
- Powiadomienia systemowe i dziennik gotowania w bazie.

**Kryteria akceptacji:**

1. Given krok 3 i działający timer, When odświeżenie i ponowne Gotuj, Then krok 3 i pozostały czas z zegara.
2. Given działający timer, When wyjście do szczegółów i czekanie, Then nie pauzuje; po powrocie aktualny pozostały czas.
3. Given działający timer, When zamknięcie karty i późniejsze otwarcie, Then czas z zegara; po czasie timer zakończony.
4. Given zapisany postęp, When login albo logout i nadal dostęp, Then ten sam krok i timery.
5. Given postęp wariantu A, When wariant B i Gotuj, Then B od kroku 1; timery A w zapisie A.
6. Given zapisany krok i timery, When „Zacznij od nowa”, Then krok 1 i wyczyszczone timery wariantu.
7. Given timer kończy się poza trybem przy otwartej karcie, Then sygnał w tej karcie.
8. Given dwie karty, When w jednej zmiana kroku albo timera, Then druga czyta ten sam zapis; sygnał może zabrzmieć w każdej.

**Przypadki brzegowe:**

- Inne urządzenie → start od zera.
- Zmieniony przepis i brak zapisanego kroku → krok 1; możliwe timery zostają.
- Utrata dostępu → tryb niedostępny; zapis wraca po zalogowaniu.
- Inny przepis nie zatrzymuje timerów.
- Uszkodzony zapis → jak bez zapisu.
- Wspólny zapis dla każdego z dostępem w tej przeglądarce.

**Decyzje i założenia:**

- Decyzja: bieżący krok i działające timery zostają w tej samej przeglądarce dla tego przepisu: po odświeżeniu albo ponownym wejściu w „Gotuj” wraca ten sam krok i pozostały czas; na innym urządzeniu start od początku.
- Decyzja: timery liczą dalej według zegara także poza trybem; po powrocie widać aktualny pozostały czas, a sygnał końca (dźwięk/wibracja) działa, dopóki karta aplikacji jest otwarta.
- Decyzja: jeden wspólny zapis na przepis w tej przeglądarce: po zalogowaniu albo wylogowaniu wraca ten sam krok i te same timery.
- Założenie: stan lokalny jest przypisany do konkretnego wariantu. Otwarcie innego przepisu nie zatrzymuje timerów poprzedniego.
- Założenie: wspólny zapis nie jest przypisany do konta. Ktokolwiek w tej przeglądarce otworzy ten sam wariant i ma dostęp, widzi ten sam krok i te same timery.
- Założenie: po wylogowaniu z przepisu prywatnego gość traci dostęp; zapis zostaje i wraca po ponownym zalogowaniu z dostępem.
- Założenie: PS-175 nie jest wymagane. Zapis obejmuje timery ręczne z PS-174, także gdy propozycja z tekstu kroku jeszcze nie działa.
- Założenie: przeglądarka może ograniczyć dźwięk w tle. Powiadomienia systemowe przy zgaszonym ekranie zostają poza epikiem.
- Założenie: technika zapisu w przeglądarce należy do planu implementacji.

---

### PS-177: Pasek timerów na szczegółach przepisu

**Slug:** `cooking-mode-detail-timer-bar`

**Zależności:** PS-174, PS-176

**Opis:**

Jako osoba, która wyszła z trybu gotowania, chcę na szczegółach tego samego wariantu widzieć działające timery i wrócić do „Gotuj”, abym pilnował czasu bez zostawania na pełnym ekranie.

**Zakres:**

- Pasek tylko na szczegółach tego wariantu.
- Nazwa i pozostały czas oraz wejście do „Gotuj”.
- Zakończony timer zostaje do zamknięcia w „Gotuj” albo przez „Zacznij od nowa”.
- Pauza, zatrzymanie, zmiana czasu i start nowego timera tylko w trybie.

**Zakres wyłączony:**

- Globalny pasek na innych stronach.
- Sterowanie timerem z paska.
- Pasek na planie, zakupach i książkach.

**Kryteria akceptacji:**

1. Given działający timer w zapisie, When szczegóły tego wariantu, Then pasek z nazwą, czasem i wejściem do Gotuj.
2. Given pasek, When klik wejścia, Then Gotuj na zapamiętanym kroku.
3. Given timer zakończony poza trybem, When szczegóły, Then pasek pokazuje zakończony.
4. Given zakończony na pasku, When Gotuj i zamknięcie albo „Zacznij od nowa”, Then po powrocie timera nie ma na pasku.
5. Given szczegóły innego wariantu albo przepisu, Then pasek tych timerów się nie pokazuje.
6. Given pasek, When szuka pauzy/stop/zmiany/startu, Then tych akcji na pasku nie ma.
7. Given inna strona, When wariant ma timery, Then brak globalnego paska; sygnał działa przy otwartej karcie (PS-176).

**Przypadki brzegowe:**

- Brak timerów → brak paska.
- Same zakończone niezamknięte → pasek zostaje.
- Gość na publicznym widzi pasek.
- Utrata dostępu → brak szczegółów i paska; zapis zostaje.
- Odświeżenie szczegółów → aktualny czas z zapisu i zegara.

**Decyzje i założenia:**

- Decyzja: na szczegółach tego przepisu widać krótki pasek z działającymi timerami i wejściem z powrotem do „Gotuj”.
- Założenie: pasek pokazuje nazwę i pozostały czas. Pauza, zatrzymanie, zmiana czasu i start nowego timera są w trybie gotowania.
- Założenie: timer zakończony poza trybem zostaje na pasku jako zakończony, dopóki użytkownik nie wejdzie w „Gotuj” i go nie zamknie albo nie użyje „Zacznij od nowa”.
- Założenie: kolejność timerów na pasku i dokładny tekst „koniec” zostają założeniami implementacyjnymi w planie widoków.
- Założenie: na innej stronie sygnał końca działa, jeśli karta jest otwarta; powrót do przepisu zwykłą nawigacją.
