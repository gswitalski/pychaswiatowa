# PS-139: Uproszczenie wprowadzania nowego przepisu

## Opis

Jako **zalogowany użytkownik** (rola `user`, `premium` albo `admin`),
chcę **po „Dodaj przepis” od razu wkleić tekst albo zdjęcia i mieć obok pusty formularz**,
aby **system sam wybrał sposób odczytu i otworzył dotychczasowy formularz przepisu**.

Zgłoszenie: dziś po „Dodaj przepis” są dwie karty, a na asyście AI osobny przełącznik źródeł. Docelowo na jednym ekranie widać edytor i strefę zdjęć. Tekst przy zdjęciach jest wskazówką dla modelu. Adres jest rozpoznawany z edytora. Wyszukiwanie w internecie zostaje świadomą akcją administratora.

---

## Kontekst

- Wejścia „Dodaj przepis” (menu boczne, lista przepisów, strona główna, górny pasek, strona po płatności) prowadzą na `/recipes/new/start`: karty „Pusty formularz” i „Z tekstu lub zdjęcia (AI)”. Na telefonie górny pasek pomija karty i otwiera `/recipes/new/assist?source=image`.
- `/recipes/new/assist`: przełącznik „Tekst”, „Obraz”, „Link URL” oraz u administratora „Wyszukaj w internecie”. Widać pola tylko jednego trybu. „Dalej” przy pustym wejściu otwiera pusty formularz. Trasa wymaga zalogowania i uzupełnionej nazwy; osobnego guardu roli nie ma.
- Odczyt tekstu, zdjęć i adresu woła `POST /ai/recipes/draft` i otwiera `/recipes/new` jako **Prywatny**. Jeden kredyt `draft` u `user` i `premium`. Administrator kredytów nie zużywa. Wyczerpana pula blokuje „Dalej” i pokazuje dotychczasowy baner.
- Zdjęcia: 1–5, PNG, JPEG albo WebP, 10 MB na plik, 15 MB łącznie. Wklejenie, plik, aparat, przeciąganie. Tekst do 50 000 znaków. Adres: cały wpis `http://` albo `https://`, poprawna składnia, do 2048 znaków.
- Wyszukiwanie (`POST /ai/recipes/web-search-draft`) jest tylko dla `admin`. Instrukcja po obcięciu spacji: 3–500 znaków i co najmniej jedna litera. Sukces otwiera formularz jako **Publiczny**, bez ruchu kredytów, z notatką adresu źródła i ewentualnym zdjęciem ze strony. Inna rola dostaje odmowę, bez treści i bez ruchu kredytów.
- `/recipes/:id/edit/assist` (wariant) ma przełącznik z „Opis AI” i bez wyszukiwania. Import Markdown jest na `/recipes/import`.

---

## Zakres

### W zakresie

Jeden ekran zamiast kart i przełącznika źródeł. Edytor, pełna strefa zdjęć i przycisk pustego formularza naraz. Sam wybór trybu przy „Dalej”: zdjęcia, pojedynczy adres albo odczyt tekstu. Tekst przy zdjęciach jako wskazówka analizy obrazu. Przycisk „Wyszukaj w internecie” tylko dla administratora, na tym samym edytorze. Odmowa szukania dla pozostałych ról. Testy jednostkowe.

### Poza zakresem

Asysta wariantu, import Markdown, zmiana treści znalezionego przepisu, widoczności po szukaniu, notatki źródła, limitów zdjęć i kredytów, lista kandydatów, automatyczny zapis, książka kucharska, nowy rodzaj kredytów, testy E2E.

### Zależności

Ekran asysty, formularz `/recipes/new`, pule `draft`, kontrakt draftu (tekst, obraz, adres) i wyszukiwanie administratora z PS-138. Analiza obrazu dostaje opcjonalną wskazówkę tekstową. Dotychczasowe wywołania bez wskazówki nadal działają.

---

## Reguły

- **R1. Wejście.** „Dodaj przepis” z menu bocznego, listy przepisów, strony głównej, górnego paska (komputer i telefon) oraz strony po płatności otwiera jeden ekran. Kart dwóch trybów nie ma. Przełącznika Tekst / Obraz / Link / Wyszukaj nie ma. Parametr `source` nie wybiera trybu. Tytuł ekranu: „Dodaj przepis”. Gość trafia na logowanie.
- **R2. Kontrolki.** Naraz widać edytor tekstu, pełną strefę zdjęć (wklejenie, plik, aparat, przeciąganie, do pięciu zdjęć, te same formaty i limity) oraz przycisk „Pusty formularz”. Na wąskim ekranie te same kontrolki są jedna pod drugą.
- **R3. „Dalej”.** Gotowe zdjęcia: analiza obrazu. Brak zdjęć i cały tekst po obcięciu spacji jest jednym poprawnym adresem `http://` albo `https://`: import strony. Inny niepusty tekst: odczyt przepisu. Pusty tekst i brak zdjęć: nic nie jest wysyłane i formularz się nie otwiera. „Dalej” nie uruchamia wyszukiwania.
- **R4. Wskazówka.** Tekst przy gotowych zdjęciach idzie do modelu tylko jako wskazówka analizy obrazu, także gdy wygląda jak adres albo prośba o szukanie i także u administratora. Puste po obcięciu spacji nie dodaje wskazówki. Jedno wywołanie. Osobny odczyt tekstu, import strony i wyszukiwanie wtedy nie startują.
- **R5. Pusty formularz.** Przycisk czyści szkic i otwiera dotychczasowy pusty formularz `/recipes/new`. Działa przy wypełnionym edytorze, przy zdjęciach i przy wyczerpanych kredytach `draft`.
- **R6. Wyszukiwanie.** Przycisk „Wyszukaj w internecie” widzi tylko administrator, obok edytora tego ekranu. Bierze treść tego samego edytora. Po obcięciu spacji działa przy 3–500 znakach i co najmniej jednej literze; poza tym zostaje na stronie z dotychczasowym komunikatem i nic nie szuka. Przy gotowych albo przetwarzanych zdjęciach przycisk jest nieaktywny. Wynik jak w PS-138: publiczny formularz, bez ruchu kredytów, notatka adresu, ewentualne zdjęcie ze strony. Na wariancie przycisku nie ma. Serwer odrzuca wywołanie osoby, która nie jest administratorem: bez treści i bez ruchu kredytów.
- **R7. Formularz, kredyty, błędy.** Odczyt tekstu, import adresu i analiza obrazu otwierają formularz jako Prywatny. U `user` i `premium` zużywają jeden kredyt `draft`. Administrator kredytów nie zużywa. Wyszukiwanie zostaje bez ruchu kredytów. Baner wyczerpanej puli zostaje i blokuje „Dalej”, gdy wywołanie zużyłoby kredyt. Komunikaty błędu zostają, w tym odmowa treści, która nie jest jednym przepisem. Przepis nie zapisuje się sam.

---

## Scenariusze

1. **Wejście.** *Given* zalogowany użytkownik, *When* wybiera „Dodaj przepis” z menu, listy, strony głównej albo górnego paska na komputerze lub telefonie, *Then* widzi edytor, pełną strefę zdjęć i „Pusty formularz”, bez kart i bez przełącznika źródeł (R1, R2).
2. **Pusty formularz.** *Given* ekran z tekstem, ze zdjęciami albo z wyczerpanymi kredytami `draft`, *When* klika „Pusty formularz”, *Then* szkic znika i otwiera się pusty formularz (R5).
3. **Puste „Dalej”.** *Given* edytor pusty albo sam biały znak i brak zdjęć, *When* klika „Dalej”, *Then* zostaje na ekranie, nic nie jest wysyłane i formularz się nie otwiera (R3).
4. **Tekst.** *Given* tekst, który nie jest jednym adresem `http://` albo `https://`, i brak zdjęć, *When* klika „Dalej”, *Then* powstaje odczyt przepisu i formularz prywatny. U `user` i `premium` schodzi jeden kredyt `draft` (R3, R7).
5. **Adres.** *Given* cały tekst to jeden poprawny adres `http://` albo `https://`, brak zdjęć, dowolna rola zalogowana, *When* klika „Dalej”, *Then* idzie import strony i formularz prywatny. Wyszukiwanie nie startuje (R3, R7).
6. **Zdjęcia.** *Given* od jednego do pięciu gotowych zdjęć, *When* klika „Dalej” z pustym edytorem albo z tekstem (adres, prośba o szukanie albo wskazanie przepisu, także jako administrator), *Then* idzie jedna analiza obrazu, tekst jest tylko wskazówką, a formularz jest prywatny (R3, R4, R7).
7. **Szukanie.** *Given* administrator, brak zdjęć i tekst „oryginalny przepis na szakszukę po arabsku”, *When* klika „Wyszukaj w internecie”, *Then* serwer szuka jak w PS-138 i po sukcesie otwiera publiczny formularz, bez ruchu kredytów, z notatką adresu (R6).
8. **„Dalej” nie szuka.** *Given* administrator, brak zdjęć i ten sam tekst o szakszuce, *When* klika „Dalej”, *Then* idzie odczyt przepisu i formularz prywatny albo dotychczasowy komunikat, że to nie jest jeden przepis. Publiczny formularz się nie otwiera (R3, R6, R7).
9. **Zakres szukania.** *Given* administrator i tekst poza 3–500 znakami z literą, *When* klika „Wyszukaj w internecie”, *Then* zostaje na ekranie, widzi dotychczasowy komunikat i wyszukiwanie nie startuje (R6).
10. **Dostęp do szukania.** *Given* `user`, `premium`, gość albo asysta wariantu, *When* szuka przycisku albo woła wyszukiwanie na serwerze, *Then* przycisku nie ma, serwer odmawia osobie spoza roli administratora, a odczyt tekstu, zdjęć i adresu działa (R6).
11. **Kredyty.** *Given* `user` albo `premium` bez kredytu `draft` oraz tekst albo zdjęcia, *When* klika „Dalej”, *Then* baner blokuje wywołanie. „Pusty formularz” nadal otwiera pusty formularz (R5, R7).
12. **Nieprzepis.** *Given* krótki tekst, który nie jest przepisem ani adresem, i brak zdjęć, *When* klika „Dalej”, *Then* zostaje na ekranie i widzi dotychczasowy komunikat, że treści nie da się uznać za jeden przepis (R7).

---

## Przypadki brzegowe

- Tekst z adresem i dodatkowymi słowami albo z wieloma adresami jest odczytem przepisu. Sam niepoprawny adres `http://` albo `https://` zostawia na ekranie dotychczasowy komunikat linku.
- W trakcie przetwarzania zdjęć „Dalej” jest nieaktywne. Szóste zdjęcie, zły format i przekroczenie 10 MB albo 15 MB dają dotychczasowe komunikaty.
- Wskazówka i odczyt tekstu mają dotychczasowy limit 50 000 znaków. Przekroczenie zostawia na ekranie dotychczasowy komunikat i nic nie wysyła.
- W trakcie wywołania przyciski są nieaktywne, a drugie kliknięcie nic nie wysyła. Wygasła sesja nie otwiera formularza.
- Przy zdjęciach „Wyszukaj w internecie” jest nieaktywne. Na asyście wariantu zostaje dotychczasowy przełącznik, w tym „Opis AI”, bez tego przycisku i bez zmiany pustego formularza. Import Markdown zostaje na swojej ścieżce.
- Wywołanie obrazu bez wskazówki nadal działa. Odmowa wyszukiwania osobie spoza roli administratora nie zwraca treści i nie rusza kredytów.

---

## Decyzje i założenia

### Odpowiedzi użytkownika

1. **Układ.** Edytor tekstu i pełna strefa zdjęć (wklejenie, plik, aparat, przeciąganie, do pięciu zdjęć) widoczne naraz. „Pusty formularz” jest trzecią kontrolką. Adres jest rozpoznawany z treści edytora. Zrzuty z Jiry nie zmieniają tego układu.
2. **Kto szuka.** Wyszukiwanie zostaje tylko u administratora. Użytkownik i premium wysyłają tekst jako odczyt przepisu albo, gdy cały tekst jest jednym adresem `http://` albo `https://`, jako import strony. Serwer nadal odmawia wyszukiwania osobie, która nie jest administratorem.
3. **Jak szuka.** Przycisk „Wyszukaj w internecie” widzi tylko administrator. „Dalej” nigdy nie uruchamia szukania. Przycisk bierze treść tego samego edytora i działa przy 3–500 znakach z co najmniej jedną literą. „Oryginalny przepis na szakszukę” wymaga tego przycisku. Pomyłkowe „Dalej” otwiera prywatny formularz albo komunikat, że to nie jest jeden przepis.

### Założenia

1. Ekran dwóch kart wypada ze ścieżki „Dodaj przepis”. Wymienione wejścia otwierają ten sam ekran. Na telefonie skrót nie otwiera już samego trybu zdjęcia.
2. Są gotowe zdjęcia: analiza obrazu, a tekst jest tylko wskazówką. Sam adres: import strony, formularz prywatny, jeden kredyt `draft` u `user` i `premium`. Inny tekst: odczyt przepisu na tych samych zasadach. Administrator na tych drogach też dostaje formularz prywatny i kredytów nie zużywa, jak dziś.
3. Limity zdjęć bez zmian. Jedno wywołanie analizy obrazu zużywa jeden kredyt `draft` u `user` i `premium`.
4. „Pusty formularz” czyści szkic i otwiera dotychczasowy pusty formularz. „Dalej” bez tekstu i bez zdjęcia nic nie wysyła. Przycisk pustego formularza działa przy wyczerpanych kredytach.
5. Po sukcesie zostaje dotychczasowy formularz, zapis i komunikaty. Baner braku kredytów blokuje „Dalej”, gdy wywołanie zużyłoby kredyt. Wynik wyszukiwania zostaje publiczny, bez kredytu, z notatką adresu i ewentualnym zdjęciem ze strony.
6. Asysta wariantu zostaje jak dziś. Import Markdown zostaje osobną ścieżką. Dodawanie przepisu wymaga zalogowania i uzupełnionego profilu.
7. Dotychczasowe wywołania tekstu, obrazu, linku, wariantu i wyszukiwania administratora nadal działają. Analiza obrazu dostaje opcjonalną wskazówkę.
8. Krótki tekst, który nie jest przepisem ani adresem, u osób bez wyszukiwania idzie w odczyt tekstu i może skończyć się dotychczasowym komunikatem, że treści nie da się uznać za jeden przepis.

### Otwarte kwestie

Brak.

---

## Definition of Done

- Scenariusze 1–12 mają testy Vitest ekranu dodawania: wspólne wejście, trzy kontrolki, puste „Dalej”, wybór tekstu, adresu i zdjęć, wskazówka zamiast szukania, przycisk tylko dla administratora, zakres 3–500, „Dalej” administratora bez szukania, baner kredytów, brak przycisku na wariancie. `deno test`: opcjonalna wskazówka przy obrazie, wywołanie obrazu bez wskazówki, odmowa wyszukiwania osobie spoza roli administratora bez ruchu kredytów. Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji przechodzą bez nowych błędów.
- Weryfikacja w przeglądarce: zwykły użytkownik przechodzi scenariusze 1, 2, 3 i 5 oraz brak przycisku szukania; administrator scenariusze 7 i 9. Szerokość 1280 i 375. Gość otwierający dodawanie trafia na logowanie. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
