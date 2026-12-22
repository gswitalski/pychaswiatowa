# Analiza epiku: tryb gotowania krok po kroku

Obszar: `cooking-mode`. Data: 22 grudnia 2026.

Źródła: brief, punktowo PRD i referencja, kod szczegółów przepisu, migracje i RLS, pomysł K1 z odkrywania funkcji oraz trzy rundy pytań (runda 3 bez pytań). Analiza opisuje funkcje. Nie tworzy historyjek, nie zapisuje ich w Jirze i nie zmienia zapisu przepisów.

## Cel i wartość

Osoba gotująca otwiera przepis na pełnym ekranie, idzie krok po kroku, widzi składniki, utrzymuje włączony ekran i korzysta z kilku timerów. Gość na publicznym przepisie ma ten sam tryb co zalogowany.

Wartość: mniej wracania do zwykłych szczegółów z mokrymi rękami, mniej gasnącego ekranu i mniej ręcznego ustawiania czasu z tekstu kroku. Tryb jest darmowy, nie jest wyróżnikiem Premium i nie zużywa kredytów AI.

Miernik: zdarzenie Google Analytics przy otwarciu trybu. Dziś w aplikacji nie ma własnych zdarzeń trybów; `recipe_detail_visits` liczy wejścia na szczegóły, nie otwarcia „Gotuj”. Clickio może ograniczyć pomiar GA i nie blokuje funkcji.

## Stan obecny

- Szczegóły przepisu są na dwóch trasach: zalogowany właściciel na `/recipes/:id-:slug`, treść publiczna (gość i zalogowany) na `/explore/recipes/:id-:slug`. Gość z `/recipes/:id` trafia na explore. Obie strony rysują ten sam `RecipeDetailViewComponent`.
- Kroki, składniki i wskazówki są już w DTO szczegółów (`steps`, `ingredients`, `tips`) jako lista `{ type: 'header' | 'item', content }`. Na szczegółach kroki są numerowane ciągle; nagłówek sekcji nie dostaje numeru. Pusta lista pokazuje „Brak elementów”. Formularz wymaga składników i kroków przy generowaniu zdjęcia AI; zapis przepisu bez kroków nie jest w tym epiku zmieniany.
- Każdy wariant to osobny rekord `recipes` z własnym `id`. Przełącznik wariantów jest na szczegółach.
- Układ szczegółów: dwie kolumny składniki/kroki od 769 px, jedna kolumna poniżej. App Shell zalogowanego ma pasek boczny na ścieżkach prywatnych i dolny pasek poniżej 960 px. Gość ma nagłówek publiczny i stopkę.
- RLS na `recipes` (PS-116): zalogowany czyta nieusunięty własny przepis albo `PUBLIC`. Gość tabeli nie czyta. Widoczność `SHARED` w RLS i w odczycie explore działa jak prywatna: dostęp ma tylko autor. Usunięty przepis (`deleted_at`) nie jest czytany.
- W kodzie nie ma Screen Wake Lock, timerów ani lokalnego zapisu postępu gotowania. `localStorage` nie jest używany do stanu aplikacji; `sessionStorage` służy tylko przekierowaniu po logowaniu.
- Service worker PWA buforuje pliki aplikacji i obrazy, nie odpowiedzi API. Tryb wymaga sieci do wczytania przepisu.
- Plan, lista zakupów i książka publiczna prowadzą dziś do szczegółów przepisu, nie do osobnego trybu gotowania.
- Clickio Consent Manager i `gtag` są w `index.html`. Zgoda na cookies steruje pomiarem GA.

## Zakres

W epiku jest tryb „Gotuj” na istniejących szczegółach przepisu: pełny ekran, nawigacja kroków, składniki, utrzymanie ekranu, kilka timerów z propozycją czasu z tekstu kroku, lokalny zapis w tej przeglądarce oraz pasek timerów na szczegółach tego samego wariantu.

Przycisk „Gotuj” jest na `/recipes/…` i `/explore/recipes/…`. Dostęp pokrywa się z dostępem do przepisu.

## Zakres wyłączony

- Wejście z planu, listy zakupów i książek. Na później.
- Przeliczanie porcji.
- Głos, historia ugotowanych dań, dziennik gotowania w bazie.
- Powiadomienia systemowe przy zgaszonym ekranie.
- Praca bez sieci.
- Globalny pasek timerów na innych stronach.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności i RLS na `recipes`.
- Osobny ekran logowania w trybie dla gościa.
- Automatyczny start timera bez zatwierdzenia użytkownika.

## Klasyfikacja funkcji

### Niezbędne

1. **Wejście i dostęp.** Przycisk „Gotuj” na obu trasach szczegółów. User, premium, admin oraz gość na publicznym przepisie. Przepis prywatny albo usunięty: ten sam brak dostępu co szczegóły. Gość nie dostaje dodatkowego ekranu logowania.
2. **Pełny ekran i nawigacja kroków.** Jeden krok, duży tekst, Wstecz/Dalej, numer kroku, nazwa bieżącej sekcji, wyjście do szczegółów. Nagłówki sekcji nie są osobnymi krokami. Wskazówki jako dodatkowa sekcja, bez osobnej nawigacji. Ukryte: pasek boczny, dolny pasek i zwykły nagłówek szczegółów.
3. **Składniki w trybie.** Pełna lista składników przepisu: obok na szerokim ekranie, rozwijana sekcja na telefonie (domyślnie zwinięta). Bez przeliczania porcji.
4. **Utrzymanie ekranu.** Włączenie przy wejściu do trybu, wyłączenie przy wyjściu. Brak obsługi: tryb działa, krótka informacja że ekran może zgasnąć. Utrzymanie tylko w trybie gotowania.
5. **Timery ręczne.** Kilka timerów naraz, każdy z własną nazwą i czasem, widocznych przy przechodzeniu między krokami. Limit 5 na wariant w tej przeglądarce. W trybie: pauza, wznowienie, zatrzymanie. Pauza zatrzymuje odliczanie; po wznowieniu liczy od pozostałego czasu.
6. **Propozycja czasu z kroku.** Gdy w bieżącym kroku da się rozpoznać zapis czasu, aplikacja proponuje timer. Użytkownik zatwierdza start. Przy zakresie jedna propozycja z dłuższym końcem; przed startem można zmienić czas ręcznie.
7. **Zapis lokalny.** Jeden wspólny zapis na wariant w tej przeglądarce, bez przypisania do konta. Po odświeżeniu albo ponownym „Gotuj” wraca ten sam krok i pozostały czas. Na innym urządzeniu start od początku. Po zalogowaniu albo wylogowaniu ten sam krok i te same timery. Timery liczą dalej według zegara także poza trybem.
8. **Pasek na szczegółach.** Na szczegółach tego samego wariantu krótki pasek z działającymi timerami (nazwa i pozostały czas) i wejściem z powrotem do „Gotuj”. Timer zakończony poza trybem zostaje na pasku jako zakończony, dopóki użytkownik nie wejdzie w „Gotuj” i go nie zamknie albo nie użyje „Zacznij od nowa”.
9. **Sygnał końca.** Dźwięk albo wibracja w otwartej karcie, także poza trybem. Na innej stronie sygnał działa, jeśli karta jest otwarta; powrót zwykłą nawigacją.
10. **Zdarzenie GA przy otwarciu trybu.**

### Rekomendowane

Brak. Wszystkie funkcje powyżej wynikają z decyzji użytkownika albo z założeń zamykających zakres po rundach.

## Zależności

- Nawigacja i pełny ekran blokują składniki, utrzymanie ekranu, timery i zapis kroku.
- Timery ręczne blokują propozycje z parsera, zapis timerów i pasek na szczegółach.
- Parser zależy od timerów: propozycja tylko wypełnia i zatwierdza start istniejącego timera.
- Zapis lokalny zależy od nawigacji (krok) i od timerów (pozostały czas, pauza, zakończenie).
- Pasek na szczegółach zależy od timerów i zapisu lokalnego: bez zapisu pasek nie ma czego pokazać po wyjściu z trybu.
- Odczyt przepisu zostaje na istniejących `GET` szczegółów. Nowe tabele, migracje i zmiana RLS nie są potrzebne.
- Płatności, pule kredytów i role JWT zostają bez zmian.

Kolejność: najpierw wejście i nawigacja, potem równolegle składniki i utrzymanie ekranu, następnie timery ręczne, parser, zapis lokalny, na końcu pasek na szczegółach. Zdarzenie GA można dodać przy pierwszej historyjce z przyciskiem „Gotuj”.

## Ryzyka

- **Screen Wake Lock na iPhonie.** Safari i PWA mogą nie utrzymać ekranu. Założenie: sprawdzić na urządzeniu przed implementacją. Brak obsługi nie zmienia decyzji produktowych: tryb działa z krótką informacją.
- **Parser czasu.** Polskie zapisy są różnorodne. Fałszywa propozycja albo pominięty czas zostawia użytkownikowi ręczny timer. Temperatura i „kilka sekund” bez liczby nie dają propozycji.
- **Wspólny zapis w przeglądarce.** Ktokolwiek w tej przeglądarce otworzy ten sam wariant i ma dostęp, widzi ten sam krok i te same timery. To świadomy skutek zapisu bez konta.
- **Dwie karty.** Ten sam zapis lokalny. Pozostały czas z zegara; sygnał może zabrzmieć w każdej otwartej karcie.
- **Zmiana przepisu.** Zapisany krok może zniknąć po edycji. Tryb startuje od pierwszego kroku; timery, które da się pokazać, zostają.
- **Utrata dostępu.** Po wylogowaniu z przepisu prywatnego gość traci dostęp; zapis zostaje i wraca po ponownym zalogowaniu z dostępem.
- **Karta w tle i zgaszony ekran.** Sygnał końca działa, dopóki karta aplikacji jest otwarta. Powiadomienia systemowe są poza epikiem. Przeglądarka może ograniczyć dźwięk w tle.
- **Clickio.** Brak zgody może uciąć zdarzenie GA. Funkcja trybu zostaje.
- **Pełny ekran a App Shell.** Tryb musi schować pasek boczny, dolny pasek i nagłówek szczegółów na obu layoutach (zalogowany i gość) oraz na obu trasach szczegółów.

## Wstępny podział na historyjki

Tytuły robocze, bez numerów PS. Podział jest propozycją do bramki epiku. Granice są rozłączne.

1. **Wejście „Gotuj” i nawigacja kroków.** Przycisk na `/recipes/…` i `/explore/recipes/…`. Dostęp jak do przepisu, w tym gość na publicznym. Pełny ekran: jeden krok, Wstecz/Dalej, numer, nazwa sekcji, wskazówki jako dodatkowa sekcja, wyjście do szczegółów. Nagłówki nie są krokami. Ukryty pasek boczny, dolny pasek i zwykły nagłówek. Zdarzenie GA przy otwarciu. Bez składników w trybie, bez utrzymania ekranu, bez timerów i bez zapisu lokalnego: każde wejście zaczyna od pierwszego kroku.
2. **Składniki w trybie gotowania.** Pełna lista składników: obok na szerokim ekranie, rozwijana sekcja na telefonie, domyślnie zwinięta. Bez przeliczania porcji. Wymaga historyjki 1.
3. **Utrzymanie ekranu w trybie gotowania.** Wake Lock przy wejściu, zwolnienie przy wyjściu. Brak obsługi: tryb działa i krótka informacja. Tylko w trybie. Sprawdzenie iPhone Safari/PWA przed implementacją. Wymaga historyjki 1.
4. **Ręczne timery w trybie gotowania.** Kilka timerów, nazwa i czas, limit 5 na wariant, widoczne przy zmianie kroku. Pauza, wznowienie, zatrzymanie. Sygnał końca w otwartej karcie. Bez parsera, bez zapisu po odświeżeniu i bez paska na szczegółach. Wymaga historyjki 1.
5. **Propozycja czasu z tekstu kroku.** Parser uzgodnionych zapisów, w tym zakres z dłuższym końcem i kilka osobnych czasów jako osobne propozycje. Start dopiero po zatwierdzeniu; czas można zmienić przed startem. Nazwa z rozpoznanego fragmentu albo z numeru kroku. Brak rozpoznanego czasu: tylko ręczny timer. Wymaga historyjki 4.
6. **Lokalny zapis kroku i timerów.** Jeden zapis na wariant w tej przeglądarce, wspólny po logowaniu i wylogowaniu. Odświeżenie i ponowne „Gotuj” wracają do kroku i pozostałego czasu. Timery liczą według zegara także poza trybem i po zamknięciu karty. Zmiana wariantu: pierwszy krok nowego wariantu; timery poprzedniego zostają w jego zapisie. „Zacznij od nowa” wraca do pierwszego kroku i czyści timery wariantu. Brak zapisanego kroku po zmianie przepisu: od pierwszego kroku, możliwe timery zostają. Wyjście z trybu nie pauzuje i nie kasuje zapisu. Wymaga historyjek 1 i 4.
7. **Pasek timerów na szczegółach przepisu.** Tylko szczegóły tego samego wariantu. Nazwa i pozostały czas działających timerów, zakończony timer do zamknięcia w „Gotuj” albo przez „Zacznij od nowa”, wejście do trybu. Pauza, stop, zmiana czasu i start nowego timera zostają w trybie. Bez globalnego paska. Wymaga historyjek 4 i 6.

## Decyzje i założenia

### Decyzje użytkownika

Runda 1:

1. Gość uruchamia tryb gotowania na publicznym przepisie tak samo jak zalogowany: ten sam pełny ekran, nawigacja kroków, utrzymanie ekranu i timery.
2. Kilka timerów ręcznych naraz, każdy z własną nazwą i czasem, widocznych podczas przechodzenia między krokami, oraz propozycja czasu, gdy w bieżącym kroku da się rozpoznać zapis typu „10 minut”; użytkownik zatwierdza start, aplikacja nie uruchamia timera sama.
3. Bieżący krok i działające timery zostają w tej samej przeglądarce dla tego przepisu: po odświeżeniu albo ponownym wejściu w „Gotuj” wraca ten sam krok i pozostały czas; na innym urządzeniu start od początku.
4. Tryb pokazuje jeden krok oraz pełną listę składników przepisu (obok na szerokim ekranie, jako rozwijana sekcja na telefonie), bez przeliczania porcji.

Runda 2:

1. Timery liczą dalej według zegara także poza trybem; po powrocie widać aktualny pozostały czas, a sygnał końca (dźwięk/wibracja) działa, dopóki karta aplikacji jest otwarta. Na szczegółach tego przepisu widać krótki pasek z działającymi timerami i wejściem z powrotem do „Gotuj”.
2. Przy zakresie, np. „25–30 minut”, jedna propozycja z dłuższym końcem (30 minut); przed startem można zmienić czas ręcznie.
3. Jeden wspólny zapis na przepis w tej przeglądarce: po zalogowaniu albo wylogowaniu wraca ten sam krok i te same timery.

Runda 3: brak pytań.

### Założenia

Poniższe punkty nie były osobnymi decyzjami użytkownika. Zamykają zakres po rundach.

**Dostęp, role i dane**

- Epik nie zmienia zapisu przepisów, ról, kredytów AI ani płatności. Kroki, składniki i wskazówki są już w szczegółach. RLS na `recipes` zostaje bez zmian: zalogowany czyta nieusunięty własny albo `PUBLIC`; gość nie czyta tabeli i korzysta z dotychczasowego odczytu publicznego.
- Przycisk „Gotuj” na szczegółach `/recipes/…` i `/explore/recipes/…`. Wejście z planu, listy zakupów i książek na później.
- Dostęp pokrywa się z dostępem do przepisu: user, premium, admin oraz gość na publicznym przepisie. Przepis prywatny albo usunięty = ten sam brak dostępu co szczegóły. Widoczność „Współdzielony” w praktyce działa jak prywatna. Gość nie dostaje dodatkowego ekranu logowania w trybie.
- Tryb darmowy. Nie jest wyróżnikiem Premium i nie zużywa kredytów.
- Tryb wymaga sieci. Głos, historia ugotowanych dań, dziennik w bazie poza epikiem.

**Ekran trybu**

- Pełny ekran chowa pasek boczny, dolny pasek i zwykły nagłówek szczegółów. Duży tekst kroku, Wstecz/Dalej, numer kroku, wyjście do szczegółów.
- Utrzymanie ekranu przy wejściu, wyłączenie przy wyjściu. Brak obsługi: tryb działa, krótka informacja że ekran może zgasnąć. Utrzymanie ekranu tylko w trybie gotowania.
- Nagłówki sekcji nie są osobnymi krokami. Przy kroku widać nazwę bieżącej sekcji. Wskazówki jako dodatkowa sekcja, bez osobnej nawigacji.
- Na telefonie sekcja składników domyślnie zwinięta.
- Screen Wake Lock na iPhonie w Safari i PWA: sprawdzić na urządzeniu przed implementacją; nie zmienia decyzji produktowych.

**Timery i parser**

- Limit 5 timerów na wariant przepisu w tej przeglądarce. Nazwa proponowanego timera z rozpoznanego fragmentu kroku albo z numeru kroku.
- Parser: minuty, godziny (także „1,5 godziny”), sekundy, „ok.” / „około” oraz zakres z myślnikiem, półpauzą albo „do” (także „od 25 do 30 minut” i zakres godzin, np. „1–2 godziny” → 2 godziny). Temperatura nie jest czasem. „Kilka sekund” bez liczby nie daje propozycji. Kilka osobnych czasów w kroku = kilka propozycji, każda zatwierdzana osobno. Zakres = jedna propozycja. Brak rozpoznanego czasu = tylko ręczny timer.
- W trybie timer można pauzować, wznawiać i zatrzymać. Pauza zatrzymuje odliczanie; po wznowieniu liczy od pozostałego czasu.
- Timery różnych przepisów i wariantów są niezależne. Otwarcie innego przepisu nie zatrzymuje timerów poprzedniego. Limit 5 dotyczy jednego wariantu.
- Sygnał końca: dźwięk/wibracja w otwartej karcie, także poza trybem. Powiadomienia systemowe przy zgaszonym ekranie poza epikiem.

**Zapis lokalny i pasek**

- Stan lokalny przypisany do konkretnego wariantu przepisu. Zmiana wariantu zaczyna od pierwszego kroku nowego wariantu; timery poprzedniego wariantu zostają w zapisie tego wariantu i liczą dalej według zegara.
- Odświeżenie i zamknięcie karty liczą pozostały czas według zegara. Akcja „Zacznij od nowa” wraca do pierwszego kroku i czyści timery tego wariantu.
- Gdy przepis zmieniony i zapisany krok nie istnieje: tryb od pierwszego kroku, timery które da się pokazać zostają.
- Wyjście z trybu nie pauzuje timerów i nie kasuje zapisu. Ponowne „Gotuj” wraca do zapamiętanego kroku.
- Wspólny zapis nie jest przypisany do konta. Ktokolwiek w tej przeglądarce otworzy ten sam wariant i ma dostęp, widzi ten sam krok i te same timery. Po wylogowaniu z przepisu prywatnego gość traci dostęp; zapis zostaje i wraca po ponownym zalogowaniu z dostępem.
- Dwie karty tej samej przeglądarki czytają ten sam zapis lokalny. Pozostały czas z zegara; sygnał może zabrzmieć w każdej otwartej karcie.
- Pasek timerów tylko na szczegółach tego samego wariantu przepisu. Bez globalnego paska. Na innej stronie sygnał końca jeśli karta otwarta; powrót zwykłą nawigacją.
- Pasek pokazuje nazwę i pozostały czas działających timerów oraz wejście do „Gotuj”. Pauza, zatrzymanie, zmiana czasu i start nowego timera są w trybie gotowania, nie na pasku.
- Timer zakończony poza trybem zostaje na pasku jako zakończony, dopóki użytkownik nie wejdzie w „Gotuj” i go nie zamknie albo nie użyje „Zacznij od nowa”.

**Pomiar i UX implementacyjny**

- Miernik: zdarzenie GA przy otwarciu trybu.
- Clickio może ograniczyć pomiar GA; nie blokuje funkcji.
- Drobne reguły UX (kolejność timerów na pasku, dokładny tekst „koniec”, format edycji czasu) zostają założeniami implementacyjnymi w planach widoków.
