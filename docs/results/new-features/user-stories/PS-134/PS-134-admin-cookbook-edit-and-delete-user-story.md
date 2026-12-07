# PS-134: Edycja i usuwanie książki kucharskiej

## Opis

Jako **administrator** zarządzający książkami kucharskimi,
chcę **edytować istniejącą książkę i ją usuwać z listy w panelu**,
aby **poprawić tytuł, opis i flagi albo trwale zdjąć książkę wraz ze spisem, bez kasowania przepisów**.

Zgłoszenie: na liście mają być kolumny z ołówkiem i koszem. Edycja otwiera ten sam formularz co tworzenie. Kasowanie pyta o potwierdzenie i po nim usuwa książkę.

---

## Kontekst

- PS-130: `cookbooks` (tytuł, opis, flagi, `created_by`, `created_at`), lista `/admin/cookbooks`, tworzenie przez funkcję `admin` (`service_role`). RLS bez polityk; `anon` i `authenticated` nie czytają tabeli. Tytuł unikalny bez wielkości liter, po obcięciu końców. Okno „Nowa książka”: tytuł 1–100, opis do 500, flagi niezależne, komunikaty „Podaj tytuł.”, „Tytuł może mieć najwyżej 100 znaków.”, „Opis może mieć najwyżej 500 znaków.”, „Książka o tym tytule już istnieje.”, „Nie udało się zapisać książki.” Na czas zapisu „Zapisz” i „Anuluj” są zablokowane.
- PS-131: tytuł otwiera `/admin/cookbooks/:id`. Spis jest w `cookbook_recipes` (`on delete cascade`). Zdjęcie jednego przepisu ze spisu przepisu nie kasuje.
- PS-132: checkbox w „Opublikowana” i „Promowana” od razu zapisuje jedną flagę.
- Dziś są GET listy, POST utworzenia, PATCH jednej flagi i GET szczegółów. Zapisu czterech pól i usunięcia całej książki nie ma. Kolejność jest od najnowszej według `created_at`; czas i autor nie są kolumnami.

---

## Zakres

### W zakresie

Kolumny „Edytuj” i „Usuń” na `/admin/cookbooks`. Edycja czterech pól w oknie tworzenia. Usunięcie książki i jej spisu po potwierdzeniu, z zostawieniem przepisów. Błędy, brak książki, sesja, uprawnienia, drugie kliknięcie ikony. Testy jednostkowe.

### Poza zakresem

Edycja i usuwanie całej książki na `/admin/cookbooks/:id`. Okładka, katalog publiczny, miejsce promocji. Zmiana czasu utworzenia i autora. Paginacja, wyszukiwanie, filtry, cofanie. Testy E2E.

### Zależności

PS-130, PS-131 i PS-132. „Dodaj książkę”, checkbox jednej flagi i strona książki zostają. Kontrakt w `shared/contracts/types.ts`; ścieżkę HTTP ustala plan.

---

## Reguły

- **R1. Lista.** Jak decyzja 1–2. Ikona ołówka nazywa się „Edytuj, {tytuł}”, kosz „Usuń, {tytuł}”. Poniżej 960 px zostaje ta sama tabela. Nawigacja panelu bez zmian.
- **R2. Edycja.** Jak decyzja 3. Walidacja i komunikaty są te same co w „Nowa książka”; same spacje w opisie to brak opisu, spacje wewnątrz tytułu zostają. Na czas żądania „Zapisz” pokazuje „Zapisywanie...” i jest zablokowane, tak jak „Anuluj”. Zamknięcie bez sukcesu nie zmienia wiersza, także gdy odpowiedź przyjdzie później. Porównanie tytułu pomija tę książkę, więc zmiana samej wielkości liter własnego tytułu przechodzi. `created_at` i `created_by` zostają.
- **R3. Usunięcie.** Jak decyzja 4. Pytanie: „Czy na pewno chcesz usunąć książkę „{tytuł}”? Zniknie ona i jej spis. Przepisy zostaną w aplikacji i w innych książkach.” Nie ma komunikatu sukcesu. Znika wiersz `cookbooks`; spis tej książki schodzi przez istniejące `on delete cascade`. `recipes` i spisy innych książek zostają.
- **R4. Błędy i dostęp.** Jak decyzja 5. Brak książki przy edycji najpierw zamyka okno. Jest jeden komunikat przy liście; kolejny błąd usunięcia albo braku książki go zastępuje. Udany zapis edycji go nie czyści. Drugi ołówek przy już otwartym oknie i drugi kosz przy już otwartym potwierdzeniu też są ignorowane. Wygasła sesja: logowanie z powrotem na `/admin/cookbooks`. Brak uprawnień: `/forbidden`. Front woła funkcję `admin`; do tabeli nie pisze.
- **R5. Obok istniejącej listy.** Checkbox jednej flagi (PS-132) działa także przy otwartym oknie. Zapis edycji nadpisuje obie flagi wartościami z okna. Spóźniona odpowiedź flagi ustawia tylko tę flagę i nie dopisuje wiersza, którego już nie ma. Strona książki jak decyzja 6; po zapisie pokazuje zapisane wartości tylko do odczytu. Adres usuniętej książki zostaje przy „Nie znaleziono książki.” z PS-131. Po rezygnacji z edycji fokus wraca na ołówek, po udanym usunięciu do listy. Komunikaty są ogłaszane.

---

## Scenariusze

1. **Kolumny akcji.** *Given* administrator na `/admin/cookbooks` z książkami, *Then* po Tytule, Opisie, Opublikowanej i Promowanej są „Edytuj” i „Usuń” z samą ikoną, tytuł otwiera stronę książki, opis jest tekstem, checkboxy zostają, kolejność jest od najnowszej, a „Dodaj książkę” zostaje (R1). *Given* pusta lista, ładowanie albo błąd wczytania, *Then* tych ikon nie ma (R1).
2. **Otwarcie edycji.** *When* kliknie ołówek, *Then* otwiera się „Edytuj książkę” z uzupełnionymi polami Tytuł, Opis (opcjonalny), Opublikowana i Promowana oraz z „Zapisz” i „Anuluj” (R2).
3. **Rezygnacja z edycji.** *Given* zmienione pola i zapis, który jeszcze nie trwa, *When* wybierze „Anuluj”, Escape albo klik poza oknem, *Then* okno znika, żądanie nie idzie, a wiersz zostaje (R2).
4. **Zapis czterech pól.** *Given* tytuł 1–100 znaków po obcięciu końców, opis do 500 albo pusty i dowolne flagi, *When* zapis się uda, *Then* okno się zamyka, wiersz zostaje na miejscu i pokazuje nowe wartości, w tym checkboxy. Własny tytuł bez zmian albo różniący się tylko wielkością liter też się zapisuje. Czas utworzenia i autor zostają (R2).
5. **Walidacja.** *Given* tytuł pusty po obcięciu końców albo ponad 100 znaków, albo opis ponad 500, *When* wybierze „Zapisz”, *Then* okno zostaje z komunikatem jak przy tworzeniu, a zapis nie idzie (R2).
6. **Tytuł innej książki.** *Given* inna książka „Zupa”, *When* zapisze „zupa” albo „ zupa ”, *Then* okno zostaje z „Książka o tym tytule już istnieje.” i wiersz się nie zmienia (R2).
7. **Błąd zapisu.** *When* zapis edycji się nie uda, *Then* okno zostaje z „Nie udało się zapisać książki.”, a wiersz zostaje (R4).
8. **Usunięcie.** *Given* dowolna książka, także opublikowana, promowana albo ze spisem, *When* potwierdzi „Usuń”, *Then* książka znika z listy, jej spis znika, przepisy zostają w aplikacji i w innych książkach, a cofania nie ma (R3).
9. **Rezygnacja z usunięcia.** *When* w „Usuń książkę” wybierze „Anuluj”, Escape albo klik poza oknem, *Then* książka zostaje (R3).
10. **Błąd usunięcia i brak książki.** *When* usunięcie się nie uda, *Then* wiersz zostaje i przy liście widać „Nie udało się usunąć książki.” *When* edycja albo usunięcie trafi w książkę już nieobecną, *Then* widać „Nie znaleziono książki.”, lista wczytuje się ponownie, a przy edycji okno się zamyka (R4).
11. **Sesja, uprawnienia i drugie kliknięcie.** *When* w trakcie żądania sesja wygaśnie, *Then* następuje logowanie z powrotem na listę. *When* brak uprawnień, *Then* otwiera się `/forbidden`. *When* drugi raz kliknie tę samą ikonę w trakcie żądania, *Then* drugie żądanie nie idzie (R4). *Given* osoba bez roli `admin`, *Then* listy nie ma, a API edycji i usunięcia odmawia. Konto użytkownika tabeli nie czyta i nie zapisuje (R4).
12. **Poza listą.** *Given* zapisana zmiana, *When* otworzy stronę książki, *Then* widzi zapisane wartości bez edycji tych pól i bez usuwania całej książki. Checkbox nadal zapisuje jedną flagę. Okładki, katalogu, miejsca promocji, paginacji, wyszukiwania i filtrów nie ma (R5). *When* użyje klawiatury i czytnika oraz zwęzi widok poniżej 960 px, *Then* ikony mają nazwy z R1, fokus wraca jak w R5, a tabela zostaje (R1, R5).

---

## Przypadki brzegowe

- „Zupa  pomidorowa” i „Zupa pomidorowa” to dwa tytuły. Dwa równoczesne zapisy tego samego tytułu: zostaje jeden, drugie żądanie dostaje komunikat z R2.
- Checkbox flagi wolno kliknąć przy otwartym oknie edycji. Spóźniona odpowiedź nie przywraca usuniętego wiersza (R5).
- Dwóch administratorów: zostaje ostatni zapis albo usunięcie. Brak książki obsługuje R4.
- Pusty opis nie blokuje ikon. Edycja nie zmienia kolejności. Drugi ołówek przy otwartym oknie i drugi kosz przy otwartym potwierdzeniu nic nie dokładają (R1, R2, R4).

---

## Decyzje i założenia

### Decyzje użytkownika

Runda pytań zakończyła się `STATUS: BRAK_PYTAŃ`. Poniższe decyzje zostają bez zmian.

1. Działa tylko administrator w panelu, na liście „Książki kucharskie” (`/admin/cookbooks`), z tym samym wejściem co reszta panelu. Gość, użytkownik i premium listy nie dostają. Odczyt i zapis idą przez panel, tak jak tworzenie książki i zmiana flag. Tabela książek zostaje bez dostępu z konta użytkownika.
2. Dwie kolumny na końcu wiersza. Po kolumnach Tytuł, Opis, Opublikowana i Promowana są kolumny „Edytuj” i „Usuń”. W komórce jest sama ikona: ołówek i kosz. Tytuł dalej otwiera stronę książki. Opis zostaje tekstem. Checkboxy publikacji i promocji zostają i nadal zapisują jedną flagę od razu. Kolejność listy (od najnowszej) bez zmian. Pusta lista, ładowanie i błąd wczytania nie mają tych ikon. Przycisk „Dodaj książkę” zostaje.
3. Edycja to to samo okno co tworzenie. Ołówek otwiera okno z polami Tytuł, Opis (opcjonalny), Opublikowana i Promowana, uzupełnionymi obecnymi wartościami. Tytuł okna to „Edytuj książkę”. Akcje to „Zapisz” i „Anuluj”. Anuluj, Escape i klik poza oknem zamykają bez zapisu. Walidacja jak przy tworzeniu: tytuł 1–100 znaków po obcięciu końców, opis do 500, obie flagi niezależne. Zapis ustawia te cztery pola naraz i zamyka okno. Wiersz zostaje na swoim miejscu i pokazuje nowe wartości, w tym stan checkboxów. Własny tytuł książki da się zapisać bez zmian. Tytuł zajęty przez inną książkę (bez wielkości liter, po obcięciu końców) zostawia okno z komunikatem „Książka o tym tytule już istnieje.”
4. Usunięcie po potwierdzeniu. Kosz otwiera okno „Usuń książkę” z pytaniem, czy usunąć książkę o podanym tytule. Zniknie ona i jej spis. Przepisy zostają w aplikacji i w innych książkach, tak jak przy zdejmowaniu jednego przepisu ze spisu. Przyciski to „Anuluj” i „Usuń”. Anuluj, Escape i klik poza oknem zostawiają książkę. Po potwierdzeniu książka znika z listy. Dotyczy każdej książki, także opublikowanej, promowanej i takiej ze spisem. Nie ma osobnego kroku ani cofania.
5. Błędy i dostęp. Nieudany zapis edycji zostawia okno z komunikatem „Nie udało się zapisać książki.” Nieudane usunięcie zostawia wiersz i pokazuje przy liście „Nie udało się usunąć książki.” Gdy książki już nie ma: „Nie znaleziono książki.” i ponowne wczytanie listy. Wygasła sesja wraca do logowania z powrotem na listę, brak uprawnień prowadzi na stronę braku dostępu — tak jak przy wczytaniu listy. Drugie kliknięcie tej samej ikony w trakcie zapisu jest ignorowane. Osoba bez roli administratora nie wywołuje edycji ani usunięcia.
6. Poza tą historyjką. Strona książki zostaje bez edycji tytułu, opisu i flag oraz bez usuwania całej książki. Okładki, publicznego katalogu i miejsca promocji nie ma. Czas utworzenia i autor wpisu zostają jak dziś i nie są kolumnami. Paginacji, wyszukiwania i filtrów nie dodajemy.

### Założenia (nie zmieniają decyzji 1–6)

7. Komunikaty walidacji, blokada „Zapisz” i „Anuluj” na czas żądania oraz pominięcie bieżącej książki przy unikalności tytułu są jak w oknie tworzenia. Pytanie usunięcia jest w R3. Brak książki przy edycji zamyka okno przed ponownym wczytaniem listy.
8. Usunięcie kasuje wiersz `cookbooks`; spis schodzi przez `on delete cascade`. Front woła funkcję `admin`. Ścieżkę HTTP ustala plan. Nazwy ikon, fokus i szerokość poniżej 960 px są w R1 i R5. Checkbox flagi i zapis edycji mogą iść obok siebie, jak w R5.

### Otwarte kwestie

Brak.

---

## Miernik sukcesu

Administrator poprawia tytuł, opis i obie flagi, a wiersz zostaje na miejscu. Po potwierdzeniu usuwa książkę i jej spis; przepisy zostają. Błąd zostawia okno albo wiersz i pokazuje komunikat. Osoba bez roli `admin` tych akcji nie wywołuje. Strona książki ich nie dostaje.

---

## Definition of Done

- Działają scenariusze 1–12 na szerokim ekranie i poniżej 960 px.
- Zapis czterech pól i usunięcie tylko dla roli `admin` z JWT, na backendzie usługowym. RLS konta użytkownika bez zmian. Ewentualne funkcje `security definer`: `revoke` / `grant` i kontrola uprawnień.
- Testy jednostkowe: Vitest (kolumny ikon i ich brak poza listą, okno z wartościami, rezygnacja, zapis na miejscu, własny tytuł, walidacja, konflikt, błędy, potwierdzenie usunięcia, brak książki, sesja, uprawnienia, drugie kliknięcie, checkbox flagi, strona książki bez tych akcji, nazwy czytnika, wąski ekran) oraz `deno test` (cztery pola, unikalność z pominięciem tej książki, `created_at` i `created_by` bez zmian, usunięcie książki i jej spisu, przepisy i inne książki zostają, odmowa bez roli, brak książki, RLS). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna: edycja, własny tytuł, tytuł zajęty, usunięcie książki ze spisem, rezygnacja, błędy, brak książki, sesja, brak uprawnień, drugie kliknięcie, checkbox flagi, strona książki bez tych akcji, szerokość poniżej 960 px. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-134 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
