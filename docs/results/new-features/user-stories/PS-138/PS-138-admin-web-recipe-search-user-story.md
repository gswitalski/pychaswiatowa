# PS-138: Wyszukiwanie przepisu w internecie dla administratora

## Opis

Jako **administrator** (rola `admin`),
chcę **na stronie dodawania nowego przepisu z asystą podać krótką instrukcję i dostać jeden przepis znaleziony w internecie**,
aby **szybko otworzyć gotowy formularz i jednym zapisem umieścić przepis na portalu**.

Zgłoszenie: opcja tylko dla administratora. Po instrukcji (np. „oryginalny przepis na szakszukę po arabsku”) system szuka wśród dobrze ocenianych przepisów, tłumaczy na polski i dostosowuje do polskich warunków. Obowiązują te same zasady generowania treści co przy pozostałych opcjach automatycznych. Brakujące porcje, czasy i flagi model uzupełnia. Formularz zawiera też zdjęcie dania.

---

## Kontekst

- `/recipes/new/assist` (zalogowany użytkownik z uzupełnioną nazwą; trasa bez osobnego guardu roli): przełącznik „Tekst”, „Obraz”, „Link URL”. „Dalej” woła generowanie draftu i otwiera ten sam formularz nowego przepisu (`/recipes/new`). Pusty tekst, obraz lub link nie woła modelu i otwiera pusty formularz. Widoczność startuje jako **Prywatny**. Przepis nie zapisuje się sam.
- `/recipes/:id/edit/assist`: dodatkowo „Opis AI” (po obcięciu 3–500 znaków i co najmniej jedna litera). Powstaje wariant istniejącego przepisu, nie nowy przepis.
- Przy tekście, obrazie i linku nowego przepisu flaga frytkownicy jest wyłączona. Przy opisie wariantu może być włączona. Grill i Thermomix wynikają z treści.
- Kredyty: pule `draft` (treść) i `image` (ilustracja). Administrator ich nie zużywa. Przycisk ilustracji na formularzu jest osobną operacją. Fotografia przepisu: JPEG, PNG albo WebP, do 10 MB, dotychczasowe pole.
- Widoczność w tym samym polu: Prywatny, Współdzielony, Publiczny. Właścicielem jest zalogowany użytkownik. Publiczny widać na portalu. Książka kucharska to osobna operacja.

---

## Zakres

### W zakresie

Opcja tylko dla administratora na `/recipes/new/assist`. Pole instrukcji, wyszukanie jednego przepisu, treść po polsku, metadane i flagi (w tym szacunek frytkownicy), kopia jednej fotografii dania, formularz otwarty jako Publiczny, notatka z adresem strony przed zapisem, odmowa wywołania osoby, która nie jest administratorem. Testy jednostkowe.

### Poza zakresem

Asysta wariantu, zmiana działania tekstu, obrazu i linku, lista kandydatów, osobne pole źródła, automatyczny zapis, dodanie do książki kucharskiej, kolejka akceptacji, dodatkowe potwierdzenie publikacji, uruchamianie ilustracji AI, nowy rodzaj kredytów, testy E2E.

### Zależności

Asysta nowego przepisu, formularz `/recipes/new`, pole fotografii i limit 10 MB, pule kredytów (bez nowej), widoczność Publiczny / Prywatny / Współdzielony. Kontrakt w `shared/contracts/types.ts`; ścieżkę HTTP ustala plan.

---

## Reguły

- **R1. Kto i gdzie.** Opcja jest tylko na `/recipes/new/assist` i tylko przy roli `admin`, obok tekstu, obrazu i linku. Na asyście wariantu jej nie ma. Gość, użytkownik i premium jej nie widzą i nie uruchamiają. Serwer odrzuca wywołanie osoby, która nie jest administratorem: bez treści, bez pliku i bez ruchu kredytów. Tekst, obraz, link i asysta wariantu działają jak dziś.
- **R2. Instrukcja.** Okienko z polem tekstu. Po obcięciu brzegów od 3 do 500 znaków i co najmniej jedna litera — jak opis wariantu. Puste pole, sam biały znak i tekst poza tym zakresem nie uruchamiają wyszukiwania; administrator zostaje na stronie asysty. W trakcie szukania przycisk jest nieaktywny, drugie kliknięcie nic nie wysyła. Wskaźnik oczekiwania jak przy pozostałych opcjach.
- **R3. Wyszukanie.** Szukanie na serwerze. Model ma dostęp do internetu i wybiera jeden przepis, który źródło przedstawia jako wysoko oceniany lub popularny. Bez listy kandydatów. Gdy wiarygodnego przepisu nie ma, administrator zostaje na stronie asysty i widzi komunikat w stylu nieudanego odczytu tekstu, zdjęcia albo linku. Formularz się nie otwiera.
- **R4. Treść.** Te same zasady składników, kroków, wskazówek i metadanych co przy pozostałych generowaniach treści. Język polski, jednostki metryczne. Składnik trudno dostępny w Polsce zamieniany na bliski odpowiednik, sprzęt na typową kuchnię domową, chyba że instrukcja albo przepis wyraźnie używa grilla, frytkownicy beztłuszczowej albo Thermomixa. Zamiany krótko w opisie przepisu.
- **R5. Metadane i flagi.** Porcje, czas przygotowania, czas całkowity, dieta, kuchnia, trudność oraz flagi grilla, Thermomixa i frytkownicy: wartość ze źródła ma pierwszeństwo, brak model szacuje. Dla tej opcji flaga frytkownicy też podlega szacunkowi. Przy tekście, obrazie i linku nowego przepisu zostaje wyłączona.
- **R6. Rozliczenie.** Jak przy innych generowaniach treści. Administrator nie zużywa kredytów. Nowy rodzaj kredytów nie powstaje. Pobranie fotografii nie zużywa kredytów na ilustrację. Nieudane szukanie też ich nie zużywa.
- **R7. Formularz.** Po sukcesie ten sam formularz nowego przepisu co po tekście, obrazie i linku. Przepis nie zapisuje się sam i nie trafia do książki kucharskiej. Właścicielem jest zalogowany administrator. Tylko ta opcja otwiera formularz jako **Publiczny**. Tekst, obraz i link dalej jako Prywatny. To samo pole widoczności: przed zapisem można przełączyć na Prywatny albo Współdzielony. Jedno zapisanie przy Publicznym umieszcza przepis na portalu. Brak dodatkowego potwierdzenia i kolejki akceptacji.
- **R8. Fotografia.** Serwer pobiera jedną fotografię dania z wybranej strony: zdjęcie przypisane do przepisu, a gdy go nie ma, główne zdjęcie potrawy. Logo, ikona i portret autora nie wchodzą. Plik jest kopią w magazynie portalu, w dotychczasowym polu (JPEG, PNG albo WebP, do 10 MB). Administrator może usunąć albo podmienić plik przed zapisem. Przycisk ilustracji zostaje i działa jak dziś; ta opcja go nie uruchamia.
- **R9. Brak zdjęcia.** Gdy strona blokuje pobranie, nie ma pliku albo format lub rozmiar jest poza limitem: formularz się otwiera, pole fotografii puste, krótka informacja, że zdjęcia nie udało się dołączyć. Brak zdjęcia nie cofa treści, nie zmienia widoczności i nie blokuje zapisu.
- **R10. Adres i prawa.** Formularz pokazuje adres strony w notatce przed zapisem, także gdy zdjęcia nie ma. Notatka nie jest zapisywana. Adres pojawia się w treści przepisu dopiero, gdy administrator wpisze go w opisie. Przepisu nie dostaje osobnego pola źródła. Publikacja cudzej fotografii to świadome ryzyko praw autorskich.

---

## Scenariusze

1. **Szukanie.** *Given* administrator na `/recipes/new/assist` i instrukcja „oryginalny przepis na szakszukę po arabsku”, *When* uruchamia opcję, *Then* serwer szuka jednego przepisu przedstawionego jako wysoko oceniany lub popularny, bez listy kandydatów, a po sukcesie otwiera formularz nowego przepisu (R1–R3, R7).
2. **Treść.** *Given* znaleziony przepis, *When* formularz się otwiera, *Then* nazwa, opis, składniki, kroki i wskazówki są po polsku, w jednostkach metrycznych; trudno dostępny składnik i nietypowy sprzęt są zastąpione, a zamiana jest krótko w opisie. Grill, frytkownica albo Thermomix zostają, gdy instrukcja lub przepis ich używa (R4).
3. **Metadane.** *Given* źródło podaje porcje i czas, a nie podaje diety, *When* draft powstaje, *Then* porcje i czas są ze źródła, dieta jest oszacowana, a flaga frytkownicy może być włączona, gdy danie jej wymaga. Przy tekście, obrazie i linku ta flaga zostaje wyłączona (R5).
4. **Publiczny.** *Given* sukces tej opcji, *When* administrator widzi formularz, *Then* widoczność to Publiczny, właścicielem jest on, a jedno zapisanie umieszcza przepis na portalu. Przed zapisem może wybrać Prywatny albo Współdzielony. Potwierdzenia i kolejki nie ma. Tekst, obraz i link dalej otwierają Prywatny (R7).
5. **Zdjęcie.** *Given* strona ma fotografię dania w limicie, *When* formularz się otwiera, *Then* w dotychczasowym polu jest kopia (JPEG, PNG albo WebP, do 10 MB). Logo, ikona i portret autora nie wchodzą. Administrator może plik usunąć albo podmienić. Przycisk ilustracji działa jak dziś i nie został uruchomiony tą opcją (R8).
6. **Brak zdjęcia.** *Given* pobranie jest zablokowane, pliku nie ma albo format lub rozmiar jest poza limitem, *When* treść się udała, *Then* formularz jest Publiczny, pole fotografii puste, widać krótką informację, a zapis jest możliwy (R9).
7. **Notatka.** *Given* formularz po tej opcji, także bez zdjęcia, *When* administrator go ogląda przed zapisem, *Then* widzi adres strony w notatce. Zapis nie utrwala notatki. Adres jest w przepisie dopiero, gdy administrator wpisze go w opisie. Osobnego pola źródła nie ma (R10).
8. **Instrukcja.** *Given* puste pole, sam biały znak albo tekst poza zakresem 3–500 znaków z literą, *When* administrator klika dalej, *Then* wyszukiwanie się nie uruchamia i zostaje na stronie asysty (R2).
9. **Brak przepisu.** *Given* model nie znajduje wiarygodnego przepisu, *When* szukanie się kończy, *Then* administrator zostaje na stronie asysty, widzi komunikat w stylu nieudanego odczytu tekstu, zdjęcia albo linku, a formularz się nie otwiera (R3).
10. **Dostęp.** *Given* gość, użytkownik, premium albo asysta wariantu, *When* ktoś szuka tej opcji albo woła ją na serwerze, *Then* w interfejsie jej nie ma, serwer odrzuca osobę, która nie jest administratorem, a tekst, obraz i link działają jak dziś (R1).
11. **Kredyty i zapis.** *Given* administrator, *When* generowanie, pobranie zdjęcia, błąd szukania albo późniejsze kliknięcie ilustracji, *Then* nie powstaje nowy rodzaj kredytów, ta opcja i pobranie zdjęcia kredytów nie zużywają, przepis nie zapisuje się sam i nie trafia do książki kucharskiej (R6, R7).

---

## Przypadki brzegowe

- Drugie kliknięcie w trakcie szukania nic nie wysyła. Wygasła sesja nie otwiera formularza.
- Brak zdjęcia nie cofa treści ani Publicznego. Usunięcie pliku przed zapisem zostawia przepis bez fotografii.
- Wartość ze źródła ma pierwszeństwo przed szacunkiem, także gdy wyłącza flagę.
- Publikacja cudzej fotografii jest świadomym ryzykiem. Adres z notatki nie wchodzi do zapisu sam.

---

## Decyzje i założenia

### Odpowiedzi użytkownika

1. **Zdjęcie.** Formularz pokazuje fotografię dania ze znalezionej strony. Użytkownik odrzucił automatyczną ilustrację. Świadomie przyjęte ryzyko praw autorskich.
2. **Widoczność.** Formularz tej opcji otwiera się jako Publiczny. Jedno zapisanie umieszcza przepis na portalu. Przed zapisem można przełączyć na Prywatny albo Współdzielony.

Runda 2: brak pytań.

### Założenia

1. Opcja tylko dla administratora, tylko na stronie dodawania nowego przepisu z asystą. Nie ma jej przy wariancie ani u pozostałych ról. Serwer odrzuca wywołanie osoby, która nie jest administratorem.
2. Okienko z polem instrukcji. Tekst wymagany, do 500 znaków (jak opis wariantu). Puste pole nie uruchamia wyszukiwania. Po obcięciu brzegów obowiązuje ten sam zakres co opis wariantu: od 3 do 500 znaków i co najmniej jedna litera.
3. Wyszukiwanie na serwerze. Model ma dostęp do internetu, wybiera jeden przepis, który źródło przedstawia jako wysoko oceniany lub popularny, bez listy kandydatów. Gdy nie znajdzie wiarygodnego przepisu, administrator zostaje na stronie asysty i widzi komunikat w stylu nieudanego odczytu tekstu, zdjęcia lub linku.
4. Treść po polsku, jednostki metryczne. Składniki trudno dostępne w Polsce zamieniane na bliskie odpowiedniki, sprzęt na typową kuchnię domową, chyba że instrukcja albo przepis wyraźnie używa grilla, frytkownicy beztłuszczowej albo Thermomixa. Zamiany krótko w opisie przepisu.
5. Porcje, czas przygotowania, czas całkowity, dieta, kuchnia, trudność oraz flagi grilla, Thermomixa i frytkownicy: wartość ze źródła ma pierwszeństwo, brak model szacuje. Dla tej opcji flaga frytkownicy też podlega szacunkowi (przy tekście, zdjęciu i linku nowego przepisu jest dziś zawsze wyłączona).
6. Rozliczenie jak przy innych generowaniach treści. Administrator nie zużywa kredytów. Nowy rodzaj kredytów nie powstaje. Pobranie fotografii też nie zużywa kredytów na ilustrację.
7. Po sukcesie ten sam formularz nowego przepisu co po tekście, zdjęciu i linku. Przepis nie zapisuje się sam i nie trafia do książki kucharskiej.
8. Opcje tekst, obraz i link oraz asysta wariantu działają bez zmian.
9. Serwer pobiera jedną fotografię dania z wybranej strony: zdjęcie przypisane do przepisu, a gdy go nie ma, główne zdjęcie potrawy. Logo, ikona i portret autora nie wchodzą.
10. Plik jest kopią w magazynie portalu, w dotychczasowym polu fotografii (JPEG, PNG albo WebP, do 10 MB). Administrator może usunąć albo podmienić plik przed zapisem. Przycisk ilustracji zostaje i działa jak dziś; ta opcja go nie uruchamia.
11. Gdy strona blokuje pobranie, nie ma pliku albo format lub rozmiar jest poza limitem: formularz się otwiera, pole fotografii puste, krótka informacja, że zdjęcia nie udało się dołączyć. Brak zdjęcia nie cofa treści ani nie zmienia widoczności. Brak zdjęcia nie blokuje zapisu.
12. Publikacja cudzej fotografii to świadome ryzyko praw autorskich. Przepis nie dostaje osobnego pola źródła.
13. Tylko ta opcja otwiera formularz jako Publiczny. Tekst, obraz i link dalej jako Prywatny. To samo pole widoczności. Właścicielem jest zalogowany administrator. Brak dodatkowego potwierdzenia i kolejki akceptacji.
14. Formularz pokazuje adres strony w notatce przed zapisem, także gdy zdjęcia nie ma. Notatka nie jest zapisywana. Adres pojawia się w treści przepisu dopiero, gdy administrator wpisze go w opisie.

### Otwarte kwestie

Nie blokują. Skutek dla użytkownika jest ustalony.

- Brzmienie etykiety opcji, komunikatu braku przepisu, informacji o niedołączonym zdjęciu i notatki z adresem.
- Kolejność techniczna wyboru pliku na stronie (który element strony jest czytany pierwszy). Widoczny wynik: jedna fotografia dania albo puste pole z krótką informacją.

---

## Definition of Done

- Scenariusze 1–11 mają testy Vitest asysty (opcja tylko dla administratora, walidacja instrukcji, pozostanie przy błędzie, brak opcji przy wariancie) i formularza (Publiczny tylko dla tej opcji, Prywatny dla tekstu, obrazu i linku, puste zdjęcie nie blokuje zapisu, notatka nie wchodzi do zapisu). `deno test`: odrzucenie osoby spoza roli administratora, jeden przepis, szacunek frytkownicy tylko tutaj, treść przy nieudanym zdjęciu, brak ruchu kredytów administratora. Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji przechodzą bez nowych błędów.
- Weryfikacja w przeglądarce na `/recipes/new/assist` jako administrator obejmuje scenariusze 1, 4, 6, 7 i 8 oraz, na koncie bez roli administratora, brak opcji (scenariusz 10). Szerokość 1280; szerokość 375, gdy przełącznik źródeł zmienia układ. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
