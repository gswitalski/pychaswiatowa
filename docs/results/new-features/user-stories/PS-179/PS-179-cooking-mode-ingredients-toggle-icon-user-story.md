# PS-179: Poprawa ukrywania składników

Źródło: [PS-179 — „Poprawa ukrywania składników”](https://gswitalski.atlassian.net/browse/PS-179).

Slug: `cooking-mode-ingredients-toggle-icon`.

Rodzic: [PS-170 — „Tryb gotowania krok po kroku”](https://gswitalski.atlassian.net/browse/PS-170). Typ w Jirze: Story.

## Cel

Jako osoba w trybie gotowania chcę chować i pokazywać panel składników ikoną w stylu bocznego panelu, aby sterowanie było mniejsze, nowocześniejsze i stało przy kolumnie składników albo przy krawędzi kroku.

## Zakres

W zakresie:

- Zamiana dużego przycisku z napisem i ikonami `visibility` / `visibility_off` na samą ikonę pary `left_panel_close` / `left_panel_open`.
- Gdy panel jest widoczny, sterowanie pokazuje `left_panel_close` i klik chowa panel. Gdy panel jest schowany, pokazuje `left_panel_open` i klik pokazuje panel. Stan widać po rysunku, bez napisu na przycisku.
- Od 769 px: przy widocznej kolumnie ikona `left_panel_close` stoi w wierszu nagłówka „Składniki”, po prawej stronie tego nagłówka, przy styku z krokiem. Osobny rząd sterowania nad treścią na tej szerokości znika.
- Od 769 px po schowaniu: ikona `left_panel_open` zostaje przy lewej, górnej krawędzi kroku, tam gdzie wcześniej zaczynała się kolumna. Krok nadal zajmuje zwolnione miejsce.
- Poniżej 769 px: ikona zostaje nad treścią, w obecnym miejscu rzędu sterowania, zarówno przy pokazanym, jak i schowanym panelu. Zmienia się tylko rysunek open/close. Pasek „Składniki” nadal stoi pod krokiem.
- Czytnik ekranu i testy dostają nazwy „Ukryj składniki” / „Pokaż składniki”. Podpowiedź po najechaniu jak przy innych ikonach w aplikacji.
- Tryb doładowuje potrzebny zestaw Material Symbols dla tych dwóch glifów. Reszta aplikacji zostaje przy klasycznych Material Icons.
- Zachowanie ukrywania z PS-178 zostaje: ta sama flaga w przeglądarce, ten sam układ kolumny i paska, pokazanie na telefonie wraca zwinięty pasek, gość i role bez zmian.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Zmiana flagi schowania, zapisu w przeglądarce, układu kolumny i paska albo zwinięcia listy na telefonie (PS-178, PS-172).
- Ukrywanie wskazówek, timerów, utrzymania ekranu albo paska timerów na szczegółach.
- Przeliczanie porcji, zmiana składników, odznaczanie pozycji.
- Zapis na koncie, synchronizacja między urządzeniami, zmiana zapisu kroków i timerów.
- Wejście z planu, listy zakupów i książek. Praca bez sieci.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.
- Wymiana ikon w pozostałej aplikacji na Material Symbols.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171, PS-172, PS-176, PS-177 i PS-178 są zakończone. Tryb jest na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z istniejących GET szczegółów z `record_visit=false`.
- PS-178: flaga `pycha:cooking-mode:ingredients-hidden` w `localStorage`. Schowanie zdejmuje kolumnę od 769 px i pasek „Składniki” poniżej 769 px. Pokazanie na telefonie wraca zwinięty pasek. Druga karta tej przeglądarki odświeża widok po zdarzeniu `storage`.
- Sterowanie ukrywaniem jest dziś rzędem `.ingredients-toggle` nad `.cooking-content` na każdej szerokości: duży `mat-stroked-button` z ikoną `visibility` albo `visibility_off` i widocznym napisem „Ukryj składniki” / „Pokaż składniki”. Testy Vitest szukają przycisku po `aria-label`.
- Od 769 px układ treści to siatka: kolumna składników `minmax(14rem, 22rem)` po lewej, krok po prawej. Nagłówek kolumny to `h2` „Składniki”. Poniżej 769 px panel to `details` z `summary` „Składniki”, pod krokiem.
- Próg mobilny: `matchMedia('(max-width: 768px)')`. Tekst kroku ma `max-width: 46rem`; przy schowanym panelu limit znika.
- `src/index.html` ładuje `https://fonts.googleapis.com/icon?family=Material+Icons`. Aplikacja nie ładuje Material Symbols. Glify `left_panel_open` i `left_panel_close` należą do Material Symbols.
- Inne ikony w aplikacji, m.in. na szczegółach przepisu, używają `mat-icon-button`, `aria-label` i `matTooltip` z tą samą nazwą co dostępność.
- PS-116: RLS na `recipes` — zalogowany czyta nieusunięty własny albo `PUBLIC`; gość tabeli nie czyta. `SHARED` działa jak prywatny.

Zależność: PS-178. PS-172 jest wymagane jako układ panelu. PS-176 i PS-177 nie blokują.

## Kryteria akceptacji (Given–When–Then)

1. **Widoczny panel na szerokim ekranie.** *Given* otwarty tryb na szerokości ≥ 769 px z widoczną kolumną składników, *When* użytkownik patrzy na sterowanie, *Then* widzi ikonę `left_panel_close` w wierszu nagłówka „Składniki”, po prawej stronie tego nagłówka, przy styku z krokiem. Osobnego rzędu sterowania nad treścią nie ma. Na przycisku nie ma napisu.
2. **Schowanie na szerokim ekranie.** *Given* widoczna kolumna od 769 px, *When* użytkownik klika `left_panel_close`, *Then* kolumna znika, krok zajmuje zwolnione miejsce, a ikona `left_panel_open` zostaje przy lewej, górnej krawędzi kroku, tam gdzie wcześniej zaczynała się kolumna.
3. **Pokazanie na szerokim ekranie.** *Given* schowany panel na szerokości ≥ 769 px, *When* użytkownik klika `left_panel_open`, *Then* wraca kolumna z pełną listą tego wariantu, w tym nagłówki sekcji, a ikona `left_panel_close` wraca do wiersza nagłówka „Składniki”.
4. **Telefon.** *Given* otwarty tryb na szerokości < 769 px, *When* panel jest pokazany, *Then* ikona `left_panel_close` stoi nad treścią, w obecnym miejscu rzędu sterowania, a pasek „Składniki” stoi pod krokiem. *When* użytkownik chowa panel, *Then* pasek i lista znikają, ikona `left_panel_open` zostaje nad treścią. *When* pokazuje panel, *Then* wraca zwinięty pasek „Składniki”, jak w PS-178.
5. **Nazwy i podpowiedź.** *Given* sterowanie panelem, *When* czytnik ekranu albo test odczytuje przycisk, *Then* nazwa to „Ukryj składniki” przy widocznym panelu i „Pokaż składniki” przy schowanym. *When* użytkownik najeżdża na ikonę, *Then* widzi podpowiedź jak przy innych ikonach w aplikacji.
6. **Zmiana szerokości.** *Given* otwarty tryb z pokazanym albo schowanym panelem, *When* szerokość przechodzi przez próg 769 px, *Then* ikona przenosi się między układem szerokim a telefonem, rysunek open/close zostaje zgodny ze stanem panelu, a flaga schowania się nie zmienia.
7. **Pusty stan i zachowanie PS-178.** *Given* przepis z pustą listą („Brak elementów”) albo z pełną listą, *When* użytkownik chowa i pokazuje panel, *Then* sterowanie działa tak samo. Flaga, trwałość w tej przeglądarce, gość i role, niezależność od kroku i wskazówek oraz pokazanie zwiniętego paska na telefonie zostają jak w PS-178.
8. **Zestaw ikon.** *Given* otwarty tryb, *When* ekran rysuje sterowanie panelem, *Then* glify `left_panel_close` i `left_panel_open` pochodzą z doładowanego zestawu Material Symbols. Pozostałe ikony aplikacji zostają przy klasycznych Material Icons.

## Przypadki brzegowe

- Zmiana szerokości w trakcie trybu nie kasuje flagi. Schowany panel zostaje schowany po przejściu z telefonu na szeroki ekran i odwrotnie; ikona zmienia miejsce razem z układem.
- Na telefonie zwinięcie i rozwinięcie paska działa tylko przy pokazanym panelu. Ikona open/close nie zastępuje `summary` „Składniki”.
- Pusta lista („Brak elementów”) ma to samo sterowanie co pełna lista, na obu szerokościach.
- Po schowaniu tekst kroku nadal korzysta ze zwolnionej szerokości albo wysokości. Limit `46rem` nie może zniweczyć tego zysku.
- Składniki należą do wariantu otwartego w PS-171. Ikona i flaga nie należą do wariantu: zmiana wariantu nie zdejmuje schowania.
- Inne urządzenie albo inna przeglądarka startują bez zapisu, z układem PS-172 i ikoną schowania przy widocznym panelu.
- Uszkodzony albo niedostępny zapis działa jak brak zapisu. Tryb nadal działa.
- Dwie karty tej samej przeglądarki czytają tę samą flagę. Gdy druga karta odświeży widok, ikona i miejsce sterowania idą za nowym stanem panelu.
- „Zacznij od nowa”, zapis kroku i timerów oraz wyjście z trybu nie pokazują schowanego panelu. Panel wraca tylko po akcji pokazania.
- Stany ładowania, błędu, braku kroków `item` i wyjścia zostają jak w PS-171. Sterowanie panelem pojawia się na udanym ekranie trybu.
- Długa lista, timery i utrzymanie ekranu zostają bez zmian poza miejscem sterowania.
- Historyjka nie woła API, nie zapisuje niczego w bazie i nie zmienia ról, RLS, kredytów AI ani płatności.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Para ikon: Gdy panel jest widoczny, ikona `left_panel_close` (klik chowa); gdy schowany, `left_panel_open` (klik pokazuje). Stan widać po samym rysunku, bez napisu.
2. Miejsce: Na szerokim ekranie ikona stoi przy kolumnie składników, a po schowaniu zostaje przy krawędzi kroku; na telefonie zostaje nad treścią.

Runda 2: brak pytań.

Decyzje z Jiry i z epiku:

- Zamiast dużego przycisku do pokazywania i ukrywania składników użytkownik chce ikonkę w stylu `left_panel_open`, nowocześniejszą i zwyczajowo używaną do pokazywania i ukrywania bocznego panelu.
- Gość na publicznym przepisie ma ten sam tryb co zalogowany. Tryb jest darmowy i nie zużywa kredytów AI.

Założenia z analizy historyjki, włączone do zakresu:

- Gdy panel składników jest widoczny, sterowanie pokazuje `left_panel_close` i klik chowa panel. Gdy panel jest schowany, pokazuje `left_panel_open` i klik pokazuje panel. Stan widać po rysunku, bez napisu na przycisku.
- Na szerokim ekranie (od 769 px) ikona stoi przy kolumnie składników. Po schowaniu zostaje przy krawędzi kroku. Na telefonie (poniżej 769 px) zostaje nad treścią, w obecnym miejscu rzędu sterowania.
- Czytnik ekranu i testy nadal dostają nazwy „Ukryj składniki” / „Pokaż składniki”; podpowiedź po najechaniu jak przy innych ikonach w aplikacji.
- Aplikacja ładuje dziś klasyczne Material Icons, a `left_panel_open` / `left_panel_close` są w Material Symbols. Tryb doładuje potrzebny zestaw symboli; reszta aplikacji zostaje przy obecnych ikonach.
- Zachowanie ukrywania z PS-178 zostaje: ta sama flaga w przeglądarce, ten sam układ kolumny i paska, pokazanie na telefonie wraca zwinięty pasek, gość i role bez zmian.
- Historyjka nie woła API, nie zapisuje niczego w bazie i nie zmienia ról, RLS, kredytów AI ani płatności.
- Na szerokim ekranie przy widocznej kolumnie ikona `left_panel_close` stoi w wierszu nagłówka „Składniki”, po prawej stronie tego nagłówka, przy styku z krokiem. Osobny rząd sterowania nad treścią na tej szerokości znika.
- Po schowaniu na szerokim ekranie ikona `left_panel_open` zostaje przy lewej, górnej krawędzi kroku, tam gdzie wcześniej zaczynała się kolumna. Krok nadal zajmuje zwolnione miejsce.
- Na telefonie ikona zostaje nad treścią zarówno przy pokazanym, jak i schowanym panelu; zmienia się tylko rysunek open/close. Pasek „Składniki” nadal stoi pod krokiem.
- Zmiana szerokości w trakcie trybu przenosi ikonę między układem szerokim a telefonem i nie zmienia flagi schowania.
- Pusta lista („Brak elementów”) ma to samo sterowanie co pełna lista.
- Testy Vitest „ukrywanie składników” szukają sterowania po dotychczasowych nazwach dostępności i sprawdzają obie ikony oraz miejsce na obu szerokościach.
- Dokładny rozmiar przycisku ikony, odstępy w nagłówku kolumny, wyrównanie przy krawędzi kroku oraz ewentualny zapasowy glif przy braku fontu zostają planowi widoków.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Rozmiar przycisku ikony, odstępy w nagłówku kolumny, wyrównanie przy krawędzi kroku oraz ewentualny zapasowy glif przy braku fontu zostają planowi widoków.

## Definition of Done

- Kryteria 1–8 spełnione. W przeglądarce sprawdzono: na 1280 ikonę `left_panel_close` w nagłówku kolumny i brak osobnego rzędu; schowanie, ikonę `left_panel_open` przy krawędzi kroku i zysk miejsca; pokazanie i powrót kolumny; na 375 ikonę nad treścią przy pokazanym i schowanym panelu oraz zwinięty pasek po pokazaniu; zmianę szerokości przy pokazanym i schowanym panelu; nazwy dostępności i podpowiedź; pusty stan. Sprawdzono też gościa na publicznym przepisie i zalogowanego na obu trasach trybu. Zachowanie flagi PS-178 zostaje pokryte istniejącymi testami i nie wymaga osobnego, pełnego powtórzenia ścieżki trwałości, o ile sterowanie nadal ją ustawia.
- Testy Vitest „ukrywanie składników” szukają sterowania po dotychczasowych nazwach dostępności i sprawdzają obie ikony oraz miejsce na obu szerokościach: od 769 px ikona w nagłówku kolumny przy widocznym panelu i przy krawędzi kroku po schowaniu; poniżej 769 px ikona nad treścią w obu stanach; zmianę szerokości bez zmiany flagi; pusty stan.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
