# PS-120: Flaga air fryer przy wariancie przepisu

## Opis

Jako **osoba zapisująca i przeglądająca przepisy**,
chcę **oznaczyć wariant jako danie na air fryer i odfiltrować takie przepisy na Odkrywaj**,
aby **znajdować dania na frytkownicę beztłuszczową tak samo jak dania z grilla**.

## Kontekst

Formularz tworzenia i edycji ma przełączniki „Termorobot (Thermomix/Lidlomix)” i „Grill” z podpowiedzią pod spodem. Zapis wysyła `is_termorobot` i `is_grill`. Kolumna `is_grill` jest `boolean not null default false`.

Odkrywaj (`/explore`) ma przełączniki filtrów. Włączone filtry działają łącznie: lista publiczna nakłada każdy z nich na wiersz wariantu, zanim z grupy powstanie jedna karta. Adres używa `grill=true` i `termorobot=true`. Podpowiedź grilla: „Pokaż przepisy z grilla”, ikona `outdoor_grill`. Poniżej 960 px zostaje ikona, a podpis się chowa. Gdy filtr spełnia tylko niedomyślny wariant, karta pokazuje ten wariant (PS-111).

Wspólna karta rysuje ikonę grilla, gdy dostanie `is_grill`. Nagłówek szczegółów (własnych i Odkrywaj) rysuje nieklikalny chip „Grill”. Własna lista niesie `is_grill` i ma osobny filtr trójstanowy. Lista kolekcji niesie `is_termorobot`, ale nie `is_grill`, więc ikona grilla na karcie kolekcji dziś nie świeci.

Pusty wariant dostaje `is_grill = false`. Kopia bierze flagę źródła. Szkic AI wypełnia grill wartością `draft.is_grill === true`; przy wariancie z instrukcji (PS-119) model może włączyć grill na podstawie tekstu. Zapis wariantu AI wysyła stan przełącznika z formularza.

Chip „Grill” widać na liście wariantów w formularzu. Backend wkłada flagę do chipów tylko wtedy, gdy warianty grupy się nią różnią i jest włączona (PS-110). Przełącznik wariantów na szczegółach pokazuje samą nazwę, bez chipa grilla.

Zapis przepisu przechodzi przez Edge Function i dotyczy właściciela (`user_id`). Gość czyta Odkrywaj. Flaga grilla nie jest funkcją premium. RLS na `recipes` nie rozróżnia kolumn.

## Zakres

1. Pole `is_air_fryer` na konkretnym wariancie: logiczne, wymagane, domyślnie wyłączone.
2. Przełącznik „Air fryer” na tym samym formularzu co grill i termorobot, przy tworzeniu i przy edycji.
3. Zapis tej flagi przy pustym wariancie, kopii i zapisie szkicu AI.
4. Na Odkrywaj: filtr, ikona na karcie wyniku i chip w nagłówku szczegółów.
5. Ta sama ikona karty i ten sam chip nagłówka na własnej liście, w kolekcjach i na prywatnych szczegółach, bez nowego filtra na tych ekranach.
6. Chip „Air fryer” na liście wariantów w formularzu, na tych samych zasadach co „Grill”.
7. Testy jednostkowe zmienianego UI i API.

## Poza zakresem

- Filtr trójstanowy na liście własnych przepisów („tylko / bez”).
- Oznaczenia i filtr w panelu administratora.
- Wykrywanie air fryera w tekście przez AI oraz dopisek o air fryerze w prompcie zdjęcia.
- Osobna strona katalogu pod air fryer.
- Zmiana RLS.
- Nowe uprawnienie administratora do edycji cudzego przepisu.
- Chip flagi na przełączniku wariantów na szczegółach. Ten przełącznik nie rysuje dziś chipa grilla.

## Zależności

PS-96 (filtry Odkrywaj), PS-108, PS-109, PS-110 i PS-111 (wariant, chipy różnicujące, jedna karta grupy), PS-118 i PS-119 (zapis szkicu AI). Wzorzec zachowania: flaga grilla.

## Reguły

- **R1. Pole wariantu.** `is_air_fryer` należy do wiersza `recipes`, nie do grupy. Jest `boolean not null`, domyślnie `false`. Istniejące wiersze, także usunięte, dostają `false` z domyślnej wartości kolumny. Treść przepisu nie włącza flagi wstecz.
- **R2. Niezależność.** Przepis może mieć dowolną kombinację air fryera, grilla i termorobota. Na Odkrywaj włączone filtry nadal muszą być spełnione wszystkie naraz.
- **R3. Napisy.** Przełącznik: „Air fryer”. Podpowiedź pod nim: „Przepis jest na frytkownicę beztłuszczową.” Filtr Odkrywaj: podpis „Air fryer”, podpowiedź „Pokaż przepisy na air fryer”, ikona `mode_fan`. Adres i parametr listy: `air_fryer=true`. Ikona karty i chip nagłówka używają tej samej ikony i napisu „Air fryer”.
- **R4. Kto zapisuje.** Ten, kto już może zapisać przepis (właściciel). Gość filtruje Odkrywaj i nie zapisuje flagi. Brak bramki premium. RLS bez zmian; zapis zostaje po stronie `service_role`.
- **R5. Szkic AI.** Model nie włącza flagi. Zapis szkicu przenosi stan przełącznika z formularza. Wzmianka o frytkownicy w tekście, na zdjęciu, w linku albo w instrukcji nie zmienia przełącznika.
- **R6. Chip wariantu.** Ta sama reguła co dla grilla: chip jest w odpowiedzi tylko wtedy, gdy warianty grupy różnią się tą flagą i przy tym wariancie jest włączona. Widoczny napis „Air fryer” jest na liście wariantów w formularzu.

## Kryteria akceptacji

### Formularz

1. **Nowy przepis.** *Given* właściciel otwiera tworzenie przepisu, *When* patrzy na flagi, *Then* pod termorobotem i grillem jest wyłączony przełącznik „Air fryer” z podpowiedzią z R3. Zapis z włączonym przełącznikiem zapisuje `is_air_fryer = true` przy tym wariancie; zapis z wyłączonym zapisuje `false`. Grill i termorobot zostają takie, jakie ustawił.
2. **Edycja.** *Given* wariant ma air fryer włączony, a grill wyłączony, *When* właściciel otwiera edycję i zapisuje formularz po wyłączeniu przełącznika, *Then* przełącznik na wejściu jest włączony, po zapisie flaga tego wariantu jest wyłączona, a grill i pozostałe warianty grupy bez zmian. Żądanie edycji bez pola `is_air_fryer` nie kasuje zapisanej flagi.
3. **Dowolna kombinacja.** *Given* formularz nowego przepisu, *When* użytkownik włączy sam air fryer, air fryer z grillem albo wszystkie trzy flagi, *Then* zapis utrwala dokładnie tę kombinację.

### Warianty

4. **Pusty wariant.** *Given* otwarty wariant ma air fryer włączony, *When* właściciel dodaje pusty wariant, *Then* nowy wariant startuje z flagą wyłączoną. Gdy potem włączy przełącznik i zapisze formularz, flaga włącza się tylko na tym nowym wariancie.
5. **Kopia.** *Given* źródło ma air fryer włączony, *When* właściciel tworzy kopię, *Then* kopia ma flagę włączoną, a źródło bez zmian. Wyłączenie przełącznika i zapis kopii gasi flagę tylko na kopii.
6. **Szkic AI.** *Given* przegląd szkicu nowego przepisu albo wariantu z tekstu, zdjęć lub linku, *When* model zwróci treść o frytkownicy, *Then* przełącznik „Air fryer” jest wyłączony. *Given* przegląd wariantu z instrukcji (PS-119), *When* szkic się otwiera, *Then* przełącznik startuje z flagi zapisanego wariantu źródłowego, a odpowiedź modelu jej nie włącza ani nie gasi. W obu drogach „Zapisz” utrwala stan przełącznika z formularza. Grill i termorobot szkicu działają jak dotąd.

### Odkrywaj

7. **Filtr.** *Given* gość albo zalogowany użytkownik na Odkrywaj, *When* włącza filtr „Air fryer”, *Then* adres ma `air_fryer=true`, lista pokazuje tylko grupy, których pasujący wariant ma flagę włączoną, a podpis, podpowiedź i ikona są zgodne z R3. Wyłączenie usuwa parametr. Wartość inna niż `true` w adresie nie włącza filtra. Poniżej 960 px zostaje ikona, a podpis chowa się jak przy grillu. Wyczyszczenie filtrów zdejmuje też air fryer.
8. **Filtry łącznie.** *Given* włączone są air fryer i grill, *When* lista się ładuje, *Then* zostają tylko warianty z obiema flagami. Dokładanie termorobota, diety, ulubionych albo „chcę wypróbować” dalej zawęża wynik jak dziś.
9. **Niedomyślny wariant.** *Given* filtr air fryer spełnia tylko niedomyślny wariant grupy, *When* użytkownik otwiera Odkrywaj, *Then* jest jedna karta tej grupy i pokazuje ten wariant, tak jak przy grillu. Wariant usunięty nie wchodzi do wyniku.
10. **Karta i szczegóły.** *Given* wariant z włączoną flagą, *When* widać go na Odkrywaj, *Then* karta ma ikonę `mode_fan` z podpowiedzią „Air fryer”, a nagłówek szczegółów ma nieklikalny chip „Air fryer” z tą ikoną. Wyłączona flaga nie pokazuje ikony ani chipa.

### Poza Odkrywaj i uprawnienia

11. **Wspólne oznaczenie.** *Given* wariant z włączoną flagą, *When* właściciel widzi go na własnej liście, w kolekcji albo na prywatnych szczegółach, *Then* ta sama karta pokazuje ikonę, a nagłówek szczegółów chip. Lista kolekcji zwraca `is_air_fryer`, żeby ikona mogła się zaświecić. Na tych ekranach nie ma nowego filtra air fryera. Filtr trójstanowy grilla na własnej liście zostaje bez zmian.
12. **Chip listy wariantów.** *Given* dwa warianty różnią się flagą air fryera, *When* właściciel otwiera listę wariantów w formularzu, *Then* napis „Air fryer” jest tylko przy wariancie z flagą włączoną. Gdy cała grupa ma tę samą wartość, napisu nie ma. Przełącznik wariantów na szczegółach nadal pokazuje samą nazwę.
13. **Kto może zapisać.** *Given* gość, *When* filtruje Odkrywaj, *Then* filtr działa. *When* żądanie zapisu flagi idzie bez sesji właściciela, *Then* przepis się nie zmienia. Właściciel zapisuje flagę na swoim przepisie niezależnie od planu darmowego albo premium. Administrator zapisuje ją tylko na przepisie, który już może zapisać tak jak grill.
14. **Błędna wartość i regresja.** *Given* ciało zapisu ma `is_air_fryer` inne niż logiczne, *When* właściciel zapisuje, *Then* przepis się nie zmienia, a błąd jest tej samej klasy co przy złym `is_grill`. Grill, termorobot, ich filtry, ikony i chipy działają jak przed tą historyjką.

## Przypadki brzegowe

- Zmiana nazwy wariantu, kolejności i wariantu domyślnego nie zmienia flagi.
- Usunięcie wariantu zabiera tylko jego flagę. Grupa `PRIVATE` albo `SHARED` cudzego właściciela nadal nie wchodzi na Odkrywaj.
- Włączenie przełącznika brudzi formularz i korzysta z dotychczasowego pytania o niezapisane zmiany.
- Stany ładowania, pustej listy i błędu na Odkrywaj zostają. Pusta lista po filtrze ma dotychczasowe „Wyczyść filtry”.
- Limit 10 wariantów, unikalna nazwa i brak kopiowania ocen, kolekcji, planu oraz notatek zostają.
- Lista publiczna przyjmuje `air_fryer` tak jak `grill`, łącznie z aliasem `filter[air_fryer]`. Strona Odkrywaj wysyła parametr tylko jako `true`.

## Decyzje i założenia

1. Nowe pole `is_air_fryer` jest logiczne, wymagane i domyślnie wyłączone. Istniejące przepisy zostają bez tej flagi: kolumna dostaje `false`, bez uzupełniania wstecz z treści.
2. Flaga jest niezależna od grilla i termorobota. Na Odkrywaj włączone filtry działają łącznie.
3. Flaga należy do wariantu, nie do grupy przepisu.
4. Widoczne napisy, podpowiedzi, parametr `air_fryer=true` i ikona `mode_fan` są takie jak w R3.
5. Przełącznik jest na formularzu tworzenia i edycji. Pusty wariant startuje wyłączony, kopia przejmuje źródło, a zapis szkicu AI przenosi przełącznik. Model sam flagi nie włącza. Przy wariancie z instrukcji przełącznik startuje z flagi źródła, bo szkic tej drogi opiera metadane na zapisanym wariancie; model tej flagi nie przepisuje.
6. Na Odkrywaj flaga działa jak grill: filtr, ikona karty i chip nagłówka. Te same komponenty pokazują ikonę i chip na własnej liście, w kolekcjach i na prywatnych szczegółach. Lista kolekcji musi pole zwrócić, bo dziś nie niesie `is_grill` i ikona grilla tam nie świeci. Nowego filtra na tych ekranach nie ma.
7. Gdy filtr pasuje tylko do niedomyślnego wariantu, karta pokazuje ten wariant.
8. Chip „Air fryer” pojawia się na liście wariantów w formularzu, tam gdzie widać chip grilla. Przełącznik szczegółów chipa grilla nie rysuje, więc nie dostaje osobnego chipa air fryera; pole i tak wchodzi do chipów różnicujących.
9. Flagę zapisuje ten, kto już edytuje przepis. Gość filtruje i nie zapisuje. Flaga nie jest premium.
10. Poza historyjką zostają: filtr trójstanowy własnej listy, panel administratora, wykrywanie w tekście przez AI, osobna strona katalogu i zmiana RLS.

## Definition of Done

- Scenariusze 1–14 mają testy jednostkowe Vitest (przełącznik, filtr Odkrywaj i adres, ikona karty, chip nagłówka, chip listy wariantów, start pustego wariantu, kopii i szkicu) oraz `deno test` tam, gdzie zapis, odczyt listy albo chipy wariantów dostają nowe pole. Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji bez nowych błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
