# PS-136: Zdjęcie przepisu jako okładka książki

## Opis

Jako **administrator** (rola `admin`),
chcę **ustawić okładkę książki kucharskiej ze zdjęcia wariantu z jej spisu**,
aby **na stronie tej książki w panelu rozpoznać ją po zapamiętanej kopii zdjęcia**.

Zgłoszenie: na liście przepisów książki ma być opcja „ustaw jako okładkę”. Po wyborze książka dostaje okładkę z tego przepisu.

---

## Kontekst

- PS-130: książki tylko dla administratora, przez funkcję `admin` (`service_role`). RLS `cookbooks` włączone, bez polityk dla konta. Lista `/admin/cookbooks` nie ma zdjęć.
- PS-131: `/admin/cookbooks/:id` ma tytuł, opis, flagi tylko do odczytu, „Dodaj przepisy do książki” i spis. Wiersz ma uchwyt, tytuł, wariant, autora, przesuwanie i „Usuń”. Usunięty wiersz ma napis „Przepis został usunięty” (wygrywa z utratą publikacji), niepubliczny „Przepis nie jest już publiczny”. Okno „Usuń z książki” pyta o potwierdzenie. Pusty spis, „Nie znaleziono książki.” i wygasła sesja z powrotem na tę książkę działają jak dziś.
- PS-133: miniatura 48×48 px bierze aktualne `image_path` wariantu. Pusta ścieżka i błąd pliku dają ikonę `restaurant_menu`. Poniżej 960 px akcje zawijają się pod wiersz.
- PS-134: usunięcie książki z listy kasuje książkę i spis. Przepisy zostają. Na stronie książki nie ma usuwania całej książki.
- Bucket `recipe-images` jest publiczny. Książka nie ma okładki. Publicznej strony książki nie ma.

---

## Zakres

### W zakresie

Jedna okładka na książkę: kopia pliku zdjęcia wariantu ze spisu z chwili kliknięcia oraz informacja, który to wariant. Akcja przy wierszu spisu na `/admin/cookbooks/:id`. Kopia w nagłówku tej strony, obok tytułu. Testy jednostkowe.

### Poza zakresem

Publiczny katalog, miejsce promocji, okładka dla czytelnika, własny plik, samoczynny wybór pierwszego zdjęcia, zmiana miniaturek spisu, zdjęcie na liście książek, akcja poza wierszem spisu, powrót do nagłówka bez zdjęcia. Testy E2E.

### Zależności

PS-131 (strona, spis, dostęp), PS-133 (miniatura wiersza zostaje), PS-134 (usunięcie książki zabiera też okładkę). Zapis przez funkcję `admin`, jak dopisywanie przepisów. Kontrakt w `shared/contracts/types.ts`; ścieżkę HTTP ustala plan.

---

## Reguły

- **R1. Kto i gdzie.** Tylko administrator na `/admin/cookbooks/:id`, ten sam `canMatch` co reszta `/admin`. Gość, użytkownik i premium tej akcji nie mają. Akcja stoi przy wierszu spisu, obok przesuwania i usuwania. Nie ma jej w oknie dodawania ani na liście książek. Lista książek zostaje bez zdjęcia. Czytelnik okładki nie widzi. Adres kopii nie trafia do katalogu, listy książek ani widoku czytelnika.
- **R2. Co się zapisuje.** Jedna okładka na książkę. Zapisuje się kopia całego pliku zdjęcia wariantu z chwili kliknięcia oraz identyfikator tego wariantu. Nagłówek pokazuje kopię. Miniatura wiersza nadal pokazuje aktualne zdjęcie przepisu. Te dwa obrazki mogą się różnić. Osobnego komunikatu, że okładka jest starsza, nie ma. Przycięcie w nagłówku nie tworzy drugiego pliku.
- **R3. Kiedy wolno.** Ustawić albo odświeżyć można tylko wariant, który jest w spisie tej książki, jest publiczny, nieusunięty i ma zdjęcie. Zdjęcie to niepusta ścieżka po obcięciu końców. Pusta i sama biała ścieżka to brak zdjęcia. Serwer odrzuca wariant spoza książki oraz wariant, który nie spełnia tych warunków, i zostawia poprzednią okładkę.
- **R4. Napis akcji.** Wiersz źródła, który nadal spełnia R3, ma aktywną akcję „Odśwież okładkę”. Pozostałe wiersze spełniające R3 mają aktywną akcję „Ustaw jako okładkę”. Wiersz bez prawa ma widoczną, nieaktywną akcję „Ustaw jako okładkę” i jedno wyjaśnienie, w tej kolejności: „Przepis został usunięty”, „Przepis nie jest już publiczny”, „Przepis nie ma zdjęcia”. Wyjaśnienie widać bez najechania. Zapis z nieaktywnej akcji nie wychodzi. Widoczny napis jest krótki; nazwa dla czytnika zawiera tytuł i wariant.
- **R5. Nagłówek.** Kopia jest niewielka, przycięta do środka, po lewej stronie tytułu. Poniżej 960 px stoi nad tytułem. Flagi, opis i „Dodaj przepisy do książki” zostają. Bez okładki nagłówek wygląda jak dziś, bez pustej ramki. Dotyczy to książek, które okładki jeszcze nie dostały, w tym istniejących w dniu wdrożenia. Obrazek jest dekoracją. Chwilowy błąd wczytania kopii nie czyści okładki: w kwadracie widać ikonę `restaurant_menu`.
- **R6. Zamiana i odświeżenie.** Nowy wybór od razu zastępuje poprzedni, bez potwierdzenia, i usuwa poprzedni plik tej książki. „Odśwież okładkę” robi nową kopię tego samego wariantu. Ten sam wariant może być źródłem wielu książek; każda ma własną kopię, a odświeżenie jednej nie zmienia pozostałych. Inny wariant tej samej potrawy to „Ustaw jako okładkę”. Sukces: „Ustawiono okładkę książki.”, także gdy zdjęcie wygląda tak samo. Publikacja, promocja, tytuł, opis i kolejność zostają.
- **R7. Okładka zostaje.** Kopia zostaje po zmianie zdjęcia, jego utracie, utracie publiczności, usunięciu przepisu i zdjęciu go ze spisu. Źródło w spisie poza R3 ma nieaktywną akcję z R4, a nagłówek zostaje. Po zdjęciu źródła nikt nie ma „Odśwież okładkę”; ponowne dodanie tego wariantu, gdy znów spełnia R3, przywraca ten napis. Pusty spis nie ma wiersza. Opróżniony spis zostawia kopię w nagłówku. Okno „Usuń z książki” milczy o okładce. Powrotu do nagłówka bez zdjęcia nie ma.
- **R8. Błąd i wyścig.** Błąd zapisu, także nieudane kopiowanie pliku, zostawia poprzednią okładkę i pokazuje „Nie udało się zapisać okładki.” W trakcie zapisu kolejne kliknięcie akcji okładki na tej stronie jest pomijane. Wygasła sesja zostawia poprzednią okładkę i prowadzi na logowanie z powrotem na tę książkę, jak przy wczytaniu spisu. Dwóch administratorów: zostaje ostatni udany zapis, bez komunikatu o konflikcie. Nieudane sprzątnięcie poprzedniego pliku po udanej zamianie nie cofa nowej okładki.
- **R9. Życie książki i dostęp.** Nieznana książka i brak uprawnień kończą się jak przy dzisiejszym spisie: „Nie znaleziono książki.”, logowanie albo brak strony. Usunięcie książki usuwa okładkę i plik kopii. Przepisy zostają. Nowa książka startuje bez okładki.

---

## Scenariusze

1. **Ustawienie.** *Given* administrator na stronie książki, a wiersz jest publiczny, nieusunięty i ma zdjęcie, *When* wybiera „Ustaw jako okładkę”, *Then* zapis przechodzi bez potwierdzenia, nagłówek pokazuje kopię z tej chwili, wiersz ma „Odśwież okładkę”, widać „Ustawiono okładkę książki.”, a publikacja, promocja, tytuł, opis i kolejność zostają (R2, R4, R6).
2. **Nagłówek.** *Given* książka ma okładkę, *When* administrator otwiera jej stronę, *Then* kopia jest niewielka i przycięta do środka, po lewej stronie tytułu, a poniżej 960 px nad tytułem. *Given* książka okładki nie dostała, *Then* nagłówek wygląda jak dziś, bez ramki (R5).
3. **Wiersz bez prawa.** *Given* wiersz jest usunięty, niepubliczny albo bez zdjęcia, *When* administrator patrzy na akcje, *Then* „Ustaw jako okładkę” widać i jest nieaktywna, z jednym wyjaśnieniem z R4. Usunięty wygrywa z niepublicznym i z brakiem zdjęcia. Zapis nie wychodzi (R3, R4).
4. **Zamiana.** *Given* okładką jest kopia wariantu A, a wariant B spełnia R3, *When* administrator ustawia B, *Then* nagłówek pokazuje nową kopię B, poprzedni plik tej książki znika, B ma „Odśwież okładkę”, a A wraca do „Ustaw jako okładkę” (R6).
5. **Kopia zostaje przy życiu wariantu.** *Given* okładka jest ustawiona, *When* zdjęcie źródła się zmieni, zniknie, wariant przestanie być publiczny albo zostanie usunięty, *Then* nagłówek zostaje przy dotychczasowej kopii, miniatura wiersza pokazuje aktualny stan przepisu i nie ma komunikatu o starszej okładce. Wiersz źródła ma „Odśwież okładkę” tylko wtedy, gdy nadal spełnia R3 (R2, R4, R7).
6. **Odświeżenie i druga książka.** *Given* ten sam wariant jest źródłem dwóch książek, *When* administrator na jednej wybiera „Odśwież okładkę”, *Then* ta książka dostaje nową kopię, poprzedni plik tej książki znika, komunikat sukcesu widać także przy takim samym obrazku, a druga książka zostaje przy swojej kopii (R6).
7. **Źródło poza spisem.** *Given* okładka jest ustawiona, *When* administrator zdejmuje źródło ze spisu, *Then* żaden wiersz nie ma „Odśwież okładkę”, nagłówek zostaje, a okno „Usuń z książki” nie wspomina okładki. *When* ten sam wariant wraca do spisu i spełnia R3, *Then* znowu ma „Odśwież okładkę”. Inny wariant tej samej potrawy ma „Ustaw jako okładkę” (R4, R6, R7).
8. **Pusty spis i miejsca bez akcji.** Pusta książka nie ma wiersza do ustawienia. Książka z okładką i opróżnionym spisem nadal pokazuje kopię w nagłówku. Okno „Dodaj przepisy do książki” i lista książek akcji ani zdjęcia okładki nie mają (R1, R7).
9. **Błąd, sesja, dwóch administratorów.** *When* zapis albo kopiowanie pliku się nie uda, *Then* zostaje poprzednia okładka i „Nie udało się zapisać okładki.” Kolejne kliknięcie w trakcie zapisu nic nie wysyła. Wygasła sesja zostawia poprzednią okładkę i wraca na tę książkę po zalogowaniu. Dwa udane zapisy zostawiają ostatni (R8).
10. **Odmowa.** Wariant spoza książki oraz wariant usunięty, niepubliczny albo bez zdjęcia nie zmienia okładki. Nieznana książka pokazuje „Nie znaleziono książki.” Gość, użytkownik i premium akcji nie mają i szczegółów książki nie dostają. Adres kopii nie pojawia się na liście książek, w katalogu ani u czytelnika (R1, R3, R9).
11. **Usunięcie książki.** *When* administrator usuwa książkę z listy, *Then* znika też plik okładki. Przepisy zostają. Nowa książka o tym samym tytule startuje bez okładki. Akcji czyszczenia okładki nie ma (R7, R9).

---

## Przypadki brzegowe

- Dwa warianty jednego tytułu mają osobne akcje. „Odśwież okładkę” dostaje tylko zapisany identyfikator, i tylko gdy nadal spełnia R3.
- Sama biała ścieżka jest brakiem zdjęcia. Wiersz ze ścieżką, którego plik chwilowo się nie wczyta, nadal może być okładką; nieudane skopiowanie zostawia poprzednią okładkę.
- Zdjęcie źródła ze spisu w trakcie zapisu zostawia poprzednią okładkę. Chwilowy błąd pliku kopii w nagłówku pokazuje `restaurant_menu`.
- Ładowanie, błąd wczytania i „Nie znaleziono książki.” zostają jak dziś, bez wierszy i bez akcji okładki.

---

## Decyzje i założenia

### Odpowiedzi użytkownika

1. Okładka widać tylko na stronie książki w panelu administratora, w nagłówku obok tytułu. Lista książek jest bez zdjęcia. Czytelnicy okładki nie widzą.
2. Okładka to kopia pliku zdjęcia wariantu z chwili kliknięcia, nie żywe zdjęcie. Zostaje po zmianie zdjęcia, utracie zdjęcia, utracie publiczności, usunięciu przepisu i zdjęciu go ze spisu. Odświeżenie to ponowne ustawienie tego samego wariantu i nowa kopia.
3. Ustawić można tylko wariant nadal publiczny, nieusunięty i ze zdjęciem. Przy pozostałych akcja jest widoczna i nieaktywna, z jednym wyjaśnieniem w kolejności: przepis usunięty, przepis niepubliczny, przepis nie ma zdjęcia.

### Założenia

1. Zapis ma tylko administrator na stronie książki w panelu, tak jak dodawanie przepisów. Gość, użytkownik i premium akcji nie mają. Akcja jest przy wierszu, obok przesuwania i usuwania, a nie w oknie dodawania ani na liście książek.
2. Jedna okładka. Nowy wybór od razu zastępuje poprzedni, bez potwierdzenia. Ten sam wariant może być źródłem wielu książek; każda ma własną kopię, a odświeżenie jednej nie zmienia pozostałych.
3. Zapis to kopia całego pliku z chwili kliknięcia oraz informacja, który to wariant. Nagłówek pokazuje kopię, miniatura wiersza aktualne zdjęcie. Komunikatu o starszej okładce nie ma. Przycięcie do środka nie tworzy osobnego pliku.
4. Źródło, które nadal może być okładką: „Odśwież okładkę” (nowa kopia, poprzedni plik tej książki znika). Pozostałe dopuszczalne wiersze: „Ustaw jako okładkę”. Sukces: „Ustawiono okładkę książki.”, także gdy zdjęcie wygląda tak samo.
5. Wiersz bez prawa ma akcję widoczną i nieaktywną. Gdy źródło wypadnie z warunków, kopia w nagłówku zostaje. Po zdjęciu źródła ze spisu nikt nie ma „Odśwież okładkę”; ponowne dodanie tego wariantu przywraca ten napis, a inny wariant tej samej potrawy ma „Ustaw jako okładkę”.
6. Okno „Usuń z książki” milczy o okładce. Pusty spis nie ma czego ustawić. Opróżniony spis z istniejącą okładką zostawia kopię. Nie ma powrotu do nagłówka bez zdjęcia. Bez zdjęcia są tylko książki, które okładki nie dostały, w tym istniejące w dniu wdrożenia. Zmiana okładki: inny dopuszczalny wariant albo odświeżenie źródła.
7. Ustawienie nie zmienia publikacji, promocji, tytułu, opisu ani kolejności. Błąd, także nieudane kopiowanie: poprzednia okładka i „Nie udało się zapisać okładki.” Drugie kliknięcie w trakcie zapisu jest pomijane. Wygasła sesja: logowanie i powrót na tę książkę. Dwóch administratorów: ostatni zapis.
8. Nieznana książka i brak uprawnień jak przy dzisiejszym spisie. Serwer odrzuca wariant spoza książki oraz wariant, który nie może być okładką. Usunięcie książki usuwa okładkę. Zamiana usuwa poprzedni plik tej książki. Adres kopii służy nagłówkowi w panelu i nie trafia do katalogu, listy książek ani widoku czytelnika.

### Doprecyzowania

9. Wyjaśnienia nieaktywnej akcji: „Przepis został usunięty”, potem „Przepis nie jest już publiczny”, potem „Przepis nie ma zdjęcia”. Tekst widać bez najechania. Kwadrat nagłówka ma 64×64 px. Poniżej 960 px stoi nad tytułem. Bez okładki nie ma pustej ramki.
10. W trakcie zapisu pomijane jest kolejne kliknięcie dowolnej akcji okładki na tej stronie. Sesja wraca na `/admin/cookbooks/:id` bez osobnego tekstu. Adres kopii jest w szczegółach książki w panelu. Nieudane skasowanie starego pliku po udanej zamianie nie cofa nowej okładki.

### Otwarte kwestie

Brak.

---

## Definition of Done

- Scenariusze 1–11 mają testy Vitest strony książki (napis akcji, wyjaśnienie, nagłówek, układ poniżej 960 px, komunikaty, brak akcji poza spisem) oraz `deno test` zapisu w funkcji `admin` (kopia, R3, osobna kopia drugiej książki, odrzucenie, sprzątnięcie pliku). Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji przechodzą bez nowych błędów.
- Weryfikacja w przeglądarce na `/admin/cookbooks/:id` jako administrator obejmuje scenariusze 1–8 i listę książek bez zdjęcia. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
