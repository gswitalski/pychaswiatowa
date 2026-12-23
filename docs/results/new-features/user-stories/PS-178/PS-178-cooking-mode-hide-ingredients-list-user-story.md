# PS-178: Możliwość ukrycia listy składników

Źródło: [PS-178 — „Możliwość ukrycia listy składników”](https://gswitalski.atlassian.net/browse/PS-178).

Slug: `cooking-mode-hide-ingredients-list`.

Rodzic: [PS-170 — „Tryb gotowania krok po kroku”](https://gswitalski.atlassian.net/browse/PS-170). Typ w Jirze: Zadanie; w procesie traktowane jak historyjka.

## Cel

Jako osoba w trybie gotowania chcę móc ukryć listę składników, aby zrobić więcej miejsca na opis kroków i nadal móc listę z powrotem pokazać.

## Zakres

W zakresie:

- Ukrywanie i ponowne pokazanie panelu składników bieżącego wariantu na każdej szerokości trybu.
- Od 769 px: ukrycie zdejmuje kolumnę składników; krok zajmuje zwolnione miejsce. Pokazanie przywraca kolumnę z pełną listą, składniki po lewej, krok po prawej.
- Poniżej 769 px: ukrycie zdejmuje także zwinięty pasek „Składniki”. Pokazanie przywraca zwinięty pasek; pełną listę użytkownik rozwija jak w PS-172.
- Jedna flaga w tej przeglądarce: panel schowany albo pokazany. Zapis nie jest przypisany do konta, przepisu ani wariantu. Kolejne „Gotuj”, także w innym przepisie, czyta tę samą flagę, dopóki użytkownik znowu nie pokaże panelu.
- Brak zapisu: dzisiejszy układ PS-172 (od 769 px kolumna widoczna, poniżej 769 px pasek zwinięty).
- Po ukryciu zostaje czytelne sterowanie, żeby panel pokazać. Na telefonie to sterowanie nie znika razem z paskiem.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Zapamiętanie zwinięcia albo rozwinięcia listy na telefonie między sesjami.
- Przeliczanie porcji, zmiana składników, odznaczanie pozycji.
- Ukrywanie wskazówek, timerów, utrzymania ekranu albo paska timerów na szczegółach.
- Zapis kroku i timerów (PS-176), zapis na koncie, synchronizacja między urządzeniami.
- Wejście z planu, listy zakupów i książek. Praca bez sieci.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171, PS-172, PS-173 i PS-174 są zakończone. Tryb jest na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z istniejących GET szczegółów z `record_visit=false`.
- PS-172: od 769 px pełna lista składników stoi zawsze w lewej kolumnie obok kroku, bez zwijania. Poniżej 769 px sekcja „Składniki” jest zwinięta przy otwarciu, stoi pod krokiem i nad wskazówkami; rozwinięcie nie przechodzi do nowej sesji. Pusty stan: „Brak elementów”.
- Tekst kroku ma `max-width: 46rem`. Układ treści od 769 px to siatka z kolumną składników `minmax(14rem, 22rem)`.
- Tryb nie zapisuje układu w `localStorage`. W aplikacji `localStorage` nie trzyma stanu funkcji; `sessionStorage` służy przekierowaniu po logowaniu i szkicowi checkout.
- PS-176 nie jest zaimplementowane. Wyjście z timerami nadal je kasuje. Planowany zapis PS-176 dotyczy kroku i timerów jednego wariantu, bez widoku składników.
- PS-116: RLS na `recipes` — zalogowany czyta nieusunięty własny albo `PUBLIC`; gość tabeli nie czyta. `SHARED` działa jak prywatny.

Zależność: PS-172 (panel składników). PS-173 i PS-174 nie blokują. PS-176 nie jest wymagane.

## Kryteria akceptacji (Given–When–Then)

1. **Domyślny układ bez zapisu.** *Given* brak zapisanej flagi ukrycia, *When* użytkownik otwiera tryb, *Then* od 769 px widzi kolumnę składników obok kroku, a poniżej 769 px zwinięty pasek „Składniki” pod krokiem, jak w PS-172.
2. **Ukrycie na szerokim ekranie.** *Given* otwarty tryb na szerokości ≥ 769 px z widoczną kolumną, *When* użytkownik ukrywa składniki, *Then* kolumna znika, krok zajmuje zwolnione miejsce, a zostaje sterowanie do pokazania panelu.
3. **Ukrycie na telefonie.** *Given* otwarty tryb na szerokości < 769 px, ze zwiniętym albo rozwiniętym paskiem „Składniki”, *When* użytkownik ukrywa składniki, *Then* pasek i lista znikają, krok zyskuje wysokość, a zostaje sterowanie do pokazania panelu.
4. **Pokazanie na szerokim ekranie.** *Given* schowany panel na szerokości ≥ 769 px, *When* użytkownik pokazuje składniki, *Then* wraca kolumna z pełną listą tego wariantu, w tym nagłówki sekcji.
5. **Pokazanie na telefonie.** *Given* schowany panel na szerokości < 769 px, *When* użytkownik pokazuje składniki, *Then* wraca zwinięty pasek „Składniki”. Pełną listę rozwija osobno, jak w PS-172.
6. **Trwały zapis w przeglądarce.** *Given* schowany panel, *When* użytkownik wychodzi z trybu, odświeża kartę albo ponownie otwiera „Gotuj” tego albo innego przepisu w tej przeglądarce, *Then* panel zostaje schowany. *When* pokazuje panel i ponownie wchodzi w „Gotuj”, *Then* wraca układ z kryterium 1, a na telefonie pasek jest zwinięty.
7. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* ukrywa albo pokazuje składniki, *Then* sterowanie działa tak samo, bez osobnego logowania w trybie. Logowanie albo wylogowanie w tej przeglądarce nie resetuje flagi.
8. **Niezależność od kroku i wskazówek.** *Given* schowany panel, *When* użytkownik używa Wstecz albo Dalej na ekranie albo systemowego albo przeglądarkowego Wstecz albo Dalej, *Then* panel zostaje schowany. Ukrycie i pokazanie nie zwija i nie rozwija wskazówek. Wskazówki nadal zwijają się przy zmianie kroku, jak w PS-171.

## Przypadki brzegowe

- Zmiana szerokości w trakcie trybu nie kasuje flagi. Schowany panel zostaje schowany po przejściu z telefonu na szeroki ekran i odwrotnie. Gdy panel jest pokazany, układ przełącza się jak w PS-172; w tej samej sesji powrót na telefon przywraca ostatnie zwinięcie z telefonu.
- Na telefonie zwinięcie i rozwinięcie działa tylko przy pokazanym panelu. Rozwinięcie nie jest zapisywane między sesjami.
- Pusta lista („Brak elementów”) da się ukryć i pokazać tak samo jak pełna lista.
- Po ukryciu tekst kroku korzysta ze zwolnionej szerokości albo wysokości. Limit `46rem` nie może zniweczyć tego zysku. Czy krok jest wyśrodkowany, czy zostaje w dotychczasowej kolumnie, należy do planu widoków.
- Składniki należą do wariantu otwartego w PS-171. Flaga ukrycia nie należy do wariantu: zmiana wariantu jej nie zdejmuje.
- Inne urządzenie albo inna przeglądarka startują bez zapisu, czyli z układem kryterium 1.
- Uszkodzony albo niedostępny zapis działa jak brak zapisu: układ kryterium 1, tryb nadal działa.
- Utrata dostępu do przepisu nie kasuje flagi. Po odzyskaniu dostępu i ponownym „Gotuj” panel zostaje schowany, jeśli tak zapisano.
- Dwie karty tej samej przeglądarki czytają tę samą flagę. Czy druga już otwarta karta odświeża widok od razu, należy do planu widoków.
- Gdy powstanie PS-176, „Zacznij od nowa”, zapis kroku i timerów oraz wyjście z trybu nie pokazują schowanego panelu. Panel wraca tylko po akcji pokazania.
- Stany ładowania, błędu, braku kroków `item` i wyjścia zostają jak w PS-171. Sterowanie panelem pojawia się na udanym ekranie trybu.
- Długa lista, timery i utrzymanie ekranu zostają bez zmian poza miejscem, które zwalnia schowany panel.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Ukrywanie działa na każdej szerokości: na szerokim ekranie znika kolumna składników, a krok zajmuje zwolnione miejsce; na telefonie da się schować także zwinięty pasek „Składniki”.
2. Ukrycie zostaje w tej przeglądarce przy kolejnych wejściach w „Gotuj”, także dla innego przepisu, dopóki użytkownik znowu nie pokaże listy.

Runda 2 — odpowiedź użytkownika:

1. Pokazanie na telefonie przywraca zwinięty pasek „Składniki”. Pełną listę użytkownik rozwija jak dziś.

Decyzje z Jiry i z epiku:

- W trybie gotowania użytkownik chce móc ukryć listę składników, żeby zrobić więcej miejsca na opis kroków.
- Gość na publicznym przepisie ma ten sam tryb co zalogowany. Tryb jest darmowy i nie zużywa kredytów AI.

Założenia z analizy historyjki, włączone do zakresu:

- Zapamiętujemy tylko flagę schowania panelu, nie zwinięcie ani rozwinięcie na telefonie.
- Schowanie albo pokazanie na dowolnej szerokości ustawia albo zdejmuje tę samą flagę dla całej przeglądarki.
- Domyślny układ przy braku zapisu zostaje jak w PS-172. Ukrycie jest świadomą akcją.
- Zapis należy do przeglądarki. Gość i zalogowany w tej samej przeglądarce dzielą stan. Rola nie zmienia sterowania.
- Dostęp, trasy i odczyt zostają jak w PS-171. Nowe tabele, migracje, RLS i kontrakty nie są potrzebne.
- PS-176 nie jest wymagane i nie koliduje: osobny zapis widoku składników, nie per wariant.
- Dokładne napisy sterowania, ikona i miejsce przycisku zostają planowi widoków.
- Próg 769 px zostaje ten sam co w PS-172.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Napisy, miejsce sterowania, wyśrodkowanie kroku po ukryciu oraz ewentualny nasłuch zapisu w drugiej karcie zostają planowi widoków.

## Definition of Done

- Kryteria 1–8 spełnione. W przeglądarce sprawdzono: układ bez zapisu na 1280 i 375; ukrycie i pokazanie na obu szerokościach; zysk miejsca na krok; na telefonie po pokazaniu zwinięty pasek i osobne rozwinięcie listy; trwałość ukrycia po wyjściu, odświeżeniu i „Gotuj” innego przepisu; zdjęcie flagi po pokazaniu; zmianę szerokości przy schowanym panelu; niezależność od Wstecz/Dalej i wskazówek; pusty stan. Sprawdzono też gościa na publicznym przepisie i zalogowanego na obu trasach trybu oraz utrzymanie flagi po logowaniu albo wylogowaniu w tej samej przeglądarce.
- Testy Vitest obejmują układ bez zapisu na obu szerokościach, ukrycie i pokazanie od 769 px, ukrycie paska i pokazanie zwiniętego paska poniżej 769 px, odczyt i zapis flagi przy ponownym utworzeniu komponentu, ten sam stan dla innego przepisu, brak zapisu zwinięcia między sesjami, utrzymanie ukrycia przy zmianie kroku, zmianę szerokości przy schowanym panelu, pusty stan oraz zachowanie przy uszkodzonym zapisie.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
