# PS-175: Propozycja czasu z tekstu kroku

Źródło: [PS-175 — „Propozycja czasu z tekstu kroku”](https://gswitalski.atlassian.net/browse/PS-175).

Slug: `cooking-mode-step-time-suggest`.

## Cel

Jako osoba w trybie gotowania chcę dostać propozycję timera, gdy w bieżącym kroku da się rozpoznać czas, abym zatwierdził start zamiast przepisywać minuty ręcznie.

## Zakres

W zakresie:

- Parser tekstu bieżącego kroku `item`: minuty, godziny (także „1,5 godziny”), sekundy, „ok.” / „około”, zakres z myślnikiem, półpauzą albo „do” (także „od 25 do 30 minut” i zakres godzin).
- Czas słowem bez cyfry: „minutę” = 1 minuta, „godzinę” = 1 godzina, „sekundę” = 1 sekunda.
- Zapis „po X minutach” (także godzinach i sekundach, z liczbą albo słowem jednostki) daje jedną propozycję tego czasu.
- Zakres = jedna propozycja z dłuższym końcem. Kilka osobnych czasów = kilka propozycji, każda zatwierdzana osobno.
- Propozycja ma własną kartę z czasem w czytelnej formie. Start dopiero po zatwierdzeniu. Przed startem można zmienić czas i nazwę.
- Nazwa z rozpoznanego fragmentu; gdy fragment jest nieczytelny — „Krok N” z chwili zatwierdzenia.
- Ręczne dodawanie timera zostaje jak w PS-174, z polem czasu w sekundach.
- Propozycje zawsze wynikają z tekstu bieżącego kroku. Zmiana kroku chowa karty poprzedniego; powrót pokazuje je ponownie.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Automatyczny start. Temperatura jako czas. „Kilka sekund” bez liczby. „Pół godziny”, „półtorej godziny”, „kwadrans”. Skróty „min” / „godz.”.
- Parser wskazówek, składników, nagłówków sekcji i szczegółów poza trybem.
- Zapis lokalny, liczenie poza trybem i pasek na szczegółach (PS-176, PS-177).
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171–PS-174 są zakończone. Tryb jest na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`. Bieżący krok to `currentItem()` z listy `item`. Wskazówki są osobną sekcją.
- Timery ręczne: nazwa, czas w sekundach, limit 5, pauza/wznowienie/zatrzymanie, sygnał końca, potwierdzenie wyjścia. Pusta nazwa → „Krok N”. Czas ≤ 0 blokuje start. Parsera czasu z tekstu kroku nie ma.
- Historyjka nie woła API. RLS na `recipes` bez zmian. Odczyt zostaje na istniejących GET szczegółów.

Zależność: PS-174. Ta historyjka nie blokuje PS-176.

## Kryteria akceptacji (Given–When–Then)

1. **Propozycja bez auto-startu.** *Given* bieżący krok z zapisem „10 minut”, *When* krok jest widoczny, *Then* widać kartę propozycji 10 minut i timer nie startuje sam.
2. **Zatwierdzenie.** *Given* karta propozycji, *When* użytkownik zatwierdza start, *Then* powstaje timer z PS-174 (nazwa, czas, limit 5) i od razu liczy.
3. **Zmiana czasu przed startem.** *Given* karta propozycji, *When* użytkownik zmienia czas na karcie i zatwierdza, *Then* timer startuje ze zmienionym czasem. Ręczne pole „Czas w sekundach” zostaje bez zmiany.
4. **Zakres minut.** *Given* krok z „25–30 minut” albo „od 25 do 30 minut”, *When* krok jest widoczny, *Then* jest jedna propozycja 30 minut.
5. **Zakres godzin.** *Given* krok z „1–2 godziny”, *When* krok jest widoczny, *Then* jest jedna propozycja 2 godzin.
6. **Kilka czasów.** *Given* krok z dwoma osobnymi czasami, np. „10 minut” i potem „5 minut”, *When* krok jest widoczny, *Then* są dwie karty, każda do osobnego zatwierdzenia.
7. **Brak propozycji.** *Given* krok z temperaturą albo „kilka sekund” bez liczby, *When* krok jest widoczny, *Then* nie ma karty propozycji; użytkownik może dodać timer ręcznie.
8. **Limit 5.** *Given* 5 timerów już na liście, *When* użytkownik zatwierdza kolejną propozycję, *Then* timer nie powstaje i obowiązuje limit z PS-174. Karta zostaje.
9. **Czas słowem.** *Given* krok „smaż minutę” albo „odstaw na godzinę”, *When* krok jest widoczny, *Then* jest propozycja odpowiednio 1 minuty albo 1 godziny, bez auto-startu.
10. **Zapis „po X”.** *Given* krok „Po 15 minutach dodaj wodę”, *When* krok jest widoczny, *Then* jest jedna propozycja 15 minut. Po sygnale końca użytkownik wykonuje dalszą część kroku.
11. **Powrót na krok.** *Given* krok z propozycją i timer już wystartowany z tej propozycji, *When* użytkownik przechodzi dalej i wraca na ten krok, *Then* karta znowu jest widoczna i można wystartować drugi taki sam timer.
12. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* otwiera „Gotuj” na kroku z czasem, *Then* ma te same propozycje i zatwierdzanie. Rola nie zmienia zachowania.

## Przypadki brzegowe

- „ok. 10 minut” / „około 10 minut”: propozycja 10 minut. „około 3-4 minuty” i „ok. 4-5 minut”: jedna propozycja dłuższego końca.
- „1,5 godziny”: 90 minut. Kropka dziesiętna („1.5 godziny”) działa jak przecinek. „1,5-2 godziny”: jedna propozycja 2 godzin.
- „po 2 godzinach”, „po 30 sekundach”, „po godzinie”, „po minucie”, „po sekundzie”, „po około godzinie”: propozycja odpowiedniego czasu.
- „minimum 2 godziny” / „co najmniej 3 godziny”: propozycja liczby przy jednostce.
- „2 minuty z każdej strony”: propozycja 2 minut; parser nie mnoży przez strony.
- Odmiany z liczbą: minuta/minuty/minut/minutę, godzina/godziny/godzin/godzinę, sekunda/sekundy/sekund/sekundę.
- Temperatura, sama liczba bez jednostki czasu, liczba przy „°C”, „stopniach” albo „kg”: brak propozycji.
- „1 godzina 30 minut” nie jest wzorcem złożonym: jeśli obie części zostaną rozpoznane osobno, są dwie propozycje.
- Parser czyta tylko bieżący krok `item`. Wskazówki, składniki i nagłówki nie dają propozycji.
- Fałszywe albo pominięte rozpoznanie: użytkownik ignoruje kartę albo dodaje timer ręcznie. Ignorowanie nie wymaga osobnej akcji i nie blokuje ręcznego timera.
- Zmiana kroku porzuca niezatwierdzoną zmianę czasu albo nazwy na karcie. Powrót odtwarza karty z tekstu, z pierwotnym czasem i nazwą.
- Zatwierdzenie z karty nie wypełnia i nie czyści ręcznego formularza. Pusta nazwa na karcie → „Krok N”. Czas pusty, zero albo ujemny blokuje start jak w PS-174.
- Już uruchomione timery zostają przy zmianie kroku (PS-174). Odświeżenie kasuje sesję jak w PS-174.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. „minutę” daje 1 minutę, a „godzinę” daje 1 godzinę; użytkownik zatwierdza start jak przy „10 minut”.
2. „po 15 minutach” daje jedną propozycję 15 minut; użytkownik zatwierdza start i po sygnale wykonuje dalszą część kroku.
3. Propozycja ma własną kartę z czasem w czytelnej formie; ręczne dodawanie zostaje w sekundach.
4. Propozycje zawsze wynikają z tekstu bieżącego kroku; po powrocie znowu są widoczne i można wystartować drugi taki sam timer.

Runda 2: brak pytań.

Decyzje z epiku i z Jiry:

- Propozycja tylko gdy da się rozpoznać czas; start po zatwierdzeniu; zakres daje dłuższą wartość; czas można zmienić przed startem.
- Gość na publicznym przepisie ma te same propozycje co zalogowany.

Założenia z analizy historyjki, włączone do zakresu:

- Lista wzorców z analizy plus decyzje rundy 1. Nierozpoznany zapis = tylko timer ręczny. „pół godziny”, „półtorej godziny”, „kwadrans” i skróty „min” / „godz.” nie dają propozycji.
- „sekundę” bez cyfry = 1 sekunda, analogicznie do decyzji o „minutę” i „godzinę”.
- Karta pokazuje czas w jednostce z kroku. Zakres pokazuje dłuższy koniec. Dokładny sposób wpisywania czasu na karcie zostaje w planie widoków.
- Historyjka nie woła API, nie zmienia RLS i nie zapisuje stanu po odświeżeniu. Tryb zostaje darmowy.
- Napisy karty i układ względem kroku oraz listy timerów zostają w planie widoków.
- Miernik zostaje przy PS-171: zdarzenie GA otwarcia trybu. Ta historyjka nie dodaje osobnego zdarzenia propozycji.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Napisy, format edycji na karcie i układ zostają planowi widoków.

## Definition of Done

- Kryteria 1–12 spełnione. W przeglądarce sprawdzono propozycję „10 minut” bez auto-startu, zatwierdzenie, zmianę czasu na karcie, zakres minut i godzin, dwa osobne czasy, brak propozycji przy temperaturze i „kilka sekund”, limit 5, „smaż minutę”, „Po 15 minutach…”, powrót na krok z ponowną kartą oraz ręczny timer w sekundach obok karty. Sprawdzono gościa na publicznym przepisie i zalogowanego na obu trasach trybu. Szerokość 1280 i 375, bo karty propozycji zmieniają układ pełnego ekranu.
- Testy Vitest obejmują rozpoznanie „10 minut”, zakresu z dłuższym końcem, „1,5 godziny”, „ok.” / „około”, dwóch osobnych czasów, „minutę” / „godzinę”, „po 15 minutach”, brak propozycji przy temperaturze i „kilka sekund”, brak auto-startu, start po zatwierdzeniu z limitem 5, zmianę czasu przed startem, nazwę z fragmentu albo z numeru kroku, schowanie kart przy zmianie kroku i ponowne pokazanie po powrocie oraz to, że ręczne dodawanie nadal przyjmuje sekundy.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
