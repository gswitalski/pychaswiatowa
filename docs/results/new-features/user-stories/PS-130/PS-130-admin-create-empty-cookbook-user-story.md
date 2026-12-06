# PS-130: Utworzenie pustej książki kucharskiej w panelu administracyjnym

## Opis

Jako **administrator** (rola `admin`),
chcę **utworzyć w panelu pustą książkę kucharską i zobaczyć ją na liście**,
aby **powstał nowy byt (tytuł, opis, publikacja, promocja), osobny od kolekcji użytkowników**.

Zgłoszenie: książka przypomina kolekcję (tytuł, okładka, przepisy), ale tworzy ją tylko administrator, ma flagi publikacji i promocji, będzie widoczna dla wszystkich i przyjmie tylko publiczne przepisy. Ta historyjka to wyłącznie pusta książka i jej lista w panelu, bez okładki.

---

## Kontekst

- Kolekcje użytkownika („Moje kolekcje”, drzewo) nie mają flag publikacji ani promocji. Ich RLS w migracjach pozostaje wyłączone.
- Panel (`/admin`) ma nawigację: Dashboard, Użytkownicy, Przepisy publiczne, za `usernameCompleteMatchGuard` i `adminRoleMatchGuard`. Dane idą przez funkcję `admin`; rola jest z JWT (`app_metadata.app_role`), nie z treści żądania. Poniżej 960 px nawigacja jest nad treścią.
- Bytu książki nie ma. Docelowo jest zbiorem publicznych przepisów widocznym dla wszystkich. Ta historyjka tylko ją zakłada i pokazuje administratorowi.

---

## Zakres

### W zakresie

- Pozycja „Książki kucharskie” (`/admin/cookbooks`) w panelu administratora.
- Lista książek i przycisk „Dodaj książkę”.
- Okno nowej książki: tytuł, opis, „Opublikowana”, „Promowana”; zapis i pojawienie się na liście.
- Stany pustej listy, ładowania i błędu z ponowieniem.
- RLS od razu; odczyt i zapis przez backend usługowy panelu. Testy jednostkowe.

### Poza zakresem

- Edycja, usuwanie, zmiana flag po utworzeniu, akcje wiersza.
- Okładka i powiązania z przepisami (także „tylko publiczne przepisy”).
- Publiczny katalog i miejsce promocji. Wejście do „Moje kolekcje” i drzewa kolekcji.
- Paginacja, wyszukiwanie, filtry. Testy E2E.

### Zależności

Panel (układ, guardy, funkcja `admin`, rola z JWT). Nowa tabela; brak wcześniejszej historyjki książek. Kolekcje, `/explore` i przepisy bez zmiany zachowania.

---

## Reguły

- **R1. Wejście.** „Książki kucharskie” jest na końcu nawigacji panelu i prowadzi do `/admin/cookbooks`, z tym samym `canMatch` co reszta `/admin`. Bez roli `admin` strony nie ma. Szeroki ekran: nawigacja jako lewa kolumna; poniżej 960 px nad treścią, jak dziś.
- **R2. Nagłówek.** Tytuł „Książki kucharskie” po lewej, „Dodaj książkę” po prawej, także poniżej 960 px. Przycisk zostaje przy pustej liście, ładowaniu i błędzie.
- **R3. Lista.** Jedna pełna lista wszystkich książek, od najnowszej według czasu utworzenia (czas i twórca nie są kolumnami). Wiersz: tytuł, opis, „Opublikowana” i „Promowana” jako „Tak” albo „Nie”. Wiersz niczego nie otwiera, flag nie da się zmienić. Bez paginacji, wyszukiwania, filtrów i akcji.
- **R4. Stany listy.** Ładowanie nie pokazuje zmyślonych wierszy. Pusto: „Nie ma jeszcze książek kucharskich.” Błąd: „Nie udało się wczytać książek.” i „Ponów”.
- **R5. Formularz.** Przycisk otwiera okno „Nowa książka”: Tytuł, Opis (opcjonalny), Opublikowana, Promowana (obie wyłączone), „Zapisz”, „Anuluj”. Anuluj, Escape i klik poza oknem zamykają bez zapisu.
- **R6. Walidacja.** Tytuł: 1–100 znaków po obcięciu końców. Same spacje: „Podaj tytuł.” Powyżej 100: „Tytuł może mieć najwyżej 100 znaków.” Opis: do 500 znaków po obcięciu końców; powyżej: „Opis może mieć najwyżej 500 znaków.” Same spacje w opisie to brak opisu. Spacje wewnątrz tytułu zostają. Błąd zostawia okno i nie woła zapisu.
- **R7. Flagi.** Niezależne, każda kombinacja jest zapisana. Brak flag w żądaniu = obie wyłączone. Szkic widać na liście z „Opublikowana: Nie”. Widoczność dla wszystkich to przyszły katalog; tej historyjki on nie obejmuje.
- **R8. Unikalność.** Tytuł unikalny bez wielkości liter, po obcięciu końców (także polskie znaki). Konflikt zostawia okno, pokazuje „Książka o tym tytule już istnieje.” i nie dopisuje wiersza.
- **R9. Zapis.** „Zapisz” woła API panelu i na czas żądania jest zablokowane. Sukces zamyka okno; ta sama strona ma nowy wiersz z zapisanymi wartościami, pierwszy gdy czas utworzenia jest najnowszy. Identyfikator administratora pochodzi z JWT, nie z formularza, i jest tylko audytem: lista nie dzieli książek na twórców.
- **R10. Błąd zapisu.** Nieudany zapis zostawia okno, pokazuje „Nie udało się zapisać książki.”, odblokowuje „Zapisz” i nie dodaje wiersza. Gdy zapis się udał, a odświeżenie listy nie: książka zostaje w bazie, okno jest zamknięte, „Ponów” wczytuje listę już z nią.
- **R11. API i RLS.** Odczyt i zapis robi funkcja `admin` na backendzie usługowym (`service_role`), po roli `admin` z JWT. RLS włączone od razu. Konto użytkownika, premium, gość i rola `authenticated` nie czytają ani nie zapisują tabeli.
- **R12. Osobny byt.** Książka nie jest kolekcją. „Moje kolekcje”, drzewo i `/explore` jej nie dostają. Formularz i lista nie mają okładki ani przepisów.
- **R13. Dostępność.** Okno mieści się w widoku. Fokus wchodzi do okna i wraca na „Dodaj książkę”. Komunikaty z R4, R6, R8 i R10 są ogłaszane. Zablokowany „Zapisz” ma stan zajętości.

---

## Scenariusze

1. **Wejście do książek kucharskich.** *Given* administrator w panelu, *When* wybierze „Książki kucharskie”, *Then* otwiera się `/admin/cookbooks` z tytułem po lewej, przyciskiem po prawej i nawigacją panelu na swoim miejscu (R1, R2).
2. **Stany listy.** *Given* brak książek i udany odczyt, *Then* widać komunikat pustej listy i przycisk (R2, R4). *Given* odczyt w toku, *Then* widać ładowanie bez zmyślonych wierszy. *Given* błąd odczytu, *Then* widać komunikat, „Ponów” i przycisk; udane ponowienie pokazuje listę (R4).
3. **Formularz nowej książki.** *Given* strona w stanie z R4, *When* administrator kliknie „Dodaj książkę”, *Then* otwiera się okno „Nowa książka” z pustymi polami, wyłączonymi flagami, „Zapisz” i „Anuluj” (R5, R7).
4. **Anulowanie.** *Given* okno z wpisanymi danymi, *When* wybierze „Anuluj”, Escape albo klik poza oknem, *Then* okno znika, zapis nie powstaje, lista bez zmian (R5).
5. **Udany zapis.** *Given* tytuł 1–100 znaków po trim, opis do 500 albo pusty i dowolne flagi, *When* zapis się uda, *Then* okno się zamyka, a lista ma nowy wiersz z tymi wartościami (pusty opis, gdy go nie było), pierwszy przy najnowszym czasie utworzenia (R3, R7, R9).
6. **Walidacja pól.** *Given* tytuł pusty po trim albo ponad 100 znaków, albo opis ponad 500, *When* administrator wybierze „Zapisz”, *Then* okno zostaje, widać komunikat z R6, zapis nie idzie.
7. **Konflikt tytułu.** *Given* książka „Zupa”, *When* nowy tytuł to „zupa” albo „ zupa ”, *Then* okno zostaje z komunikatem z R8, bez drugiej pozycji.
8. **Błąd zapisu i zapis w toku.** *Given* poprawny formularz, *When* zapis trwa, *Then* „Zapisz” jest zablokowany i drugie kliknięcie nie wysyła drugiego żądania (R9). *When* zapis się nie uda, *Then* okno zostaje z komunikatem z R10, przycisk wraca, wiersza nie ma.
9. **Wiersz tylko do odczytu.** *Given* lista z książkami, *Then* kolejność jest od najnowszej, wiersz pokazuje tytuł, opis i flagi „Tak”/„Nie”, a kliknięcie nie otwiera edycji ani szczegółów i nie zmienia flag (R3, R7).
10. **Dostęp i RLS.** *Given* osoba bez roli `admin`, *When* wejdzie na `/admin/cookbooks` albo wywoła odczyt lub zapis, *Then* wejście jest jak w reszcie panelu (brak strony), API odmawia i książka nie powstaje (R1, R11). *Given* dostęp do tabeli z konta użytkownika, *Then* RLS odmawia odczytu i zapisu (R11).
11. **Osobny byt.** *Given* zapisana książka, *When* użytkownik otworzy „Moje kolekcje”, drzewo kolekcji albo `/explore`, *Then* jej tam nie ma; formularz i lista nie mają okładki ani przepisów (R12).
12. **Układ i dostępność.** *Given* nagłówek, lista i okno, *When* administrator używa klawiatury i czytnika oraz zwęża widok poniżej 960 px, *Then* tytuł zostaje po lewej, przycisk po prawej, fokus wchodzi do okna i wraca na przycisk, a komunikaty z R4, R6, R8 i R10 są ogłaszane (R2, R13).

---

## Przypadki brzegowe

- Dwa równoczesne zapisy tego samego tytułu: jedna książka, drugie żądanie dostaje R8.
- „Zupa  pomidorowa” i „Zupa pomidorowa” to dwa tytuły (R6, R8).
- Opis ze samych spacji to puste pole na liście (R6). Żądanie bez flag zapisuje obie wyłączone. Szkic z promocją ma „Opublikowana: Nie” i „Promowana: Tak” (R7).
- Książka innego administratora jest na wspólnej liście (R3, R9).
- Zapis udany i odświeżenie nieudane: „Ponów” pokazuje książkę, bez drugiego okna (R10).
- Ten sam czas utworzenia: lista kompletna, kolejność stabilna w jednym odczycie.
- Tytuł 1 i 100 znaków oraz opis 500 znaków (po trim) przechodzą walidację.

---

## Decyzje i założenia

### Decyzje użytkownika (runda 1)

1. **Przycisk.** Nazywa się „Dodaj książkę” i otwiera formularz nowej książki.
2. **Lista na tej samej stronie.** Widać tytuł, opis i obie flagi, od najnowszej. Po zapisie nowa pozycja jest na liście. Pusta lista i błąd ładowania zostawiają przycisk; błąd ma ponowienie. Edycji, usuwania, okładki i przepisów nie ma. Historyjka obejmuje odczyt listy w panelu.

Runda 2: brak pytań.

### Założenia (przyjęte przy zapisie)

1. Tytuł strony to „Książki kucharskie”. Tytuł w treści strony jest po lewej, przycisk w nagłówku po prawej. Lewa kolumna to istniejąca nawigacja panelu.
2. Etykieta przycisku to „Dodaj książkę”. Przycisk otwiera formularz nowej książki w oknie dialogowym.
3. Książka kucharska to nowy byt, osobny od kolekcji. Nie wchodzi do „Moje kolekcje” ani do drzewa kolekcji.
4. Pozycja nawigacji `/admin/cookbooks` jest tylko dla administratora, z tym samym guardem co reszta panelu. Lista i zapis idą przez API panelu. Identyfikator administratora-twórcy jest audytem, nie własnością, więc lista pokazuje wszystkie książki.
5. Formularz: tytuł wymagany, 1–100 znaków po trim; opis opcjonalny, do 500 znaków. Etykiety: Tytuł, Opis (opcjonalny), Opublikowana, Promowana. Anulowanie zamyka okno bez zapisu. Błąd zapisu zostawia okno otwarte. Przycisk zapisu jest zablokowany na czas zapisu.
6. Obie flagi są domyślnie wyłączone i niezależne. Widoczność dla wszystkich dotyczy przyszłego katalogu. Szkic zostaje w panelu i widać go na liście z wyłączoną flagą publikacji. Publicznego katalogu w tej historyjce nie ma.
7. Tytuł jest unikalny bez rozróżniania wielkości liter. Konflikt tytułu zostawia okno otwarte i nie dopisuje pozycji do listy.
8. RLS jest włączone od razu. Odczyt i zapis z konta użytkownika są wyłączone. Odczyt listy i zapis wykonuje backend usługowy.
9. Ta historyjka nie obejmuje okładki ani powiązań z przepisami.
10. Po udanym zapisie okno się zamyka, a ta sama strona pokazuje listę: tytuł, opis, obie flagi, od najnowszej według czasu utworzenia. Nowa pozycja jest na liście. Wiersz nie otwiera edycji ani widoku szczegółów. Flagi na liście są tylko do odczytu.
11. Pusta lista, ładowanie i błąd ładowania zostawiają w nagłówku przycisk „Dodaj książkę”. Błąd ładowania ma ponowienie. Ta historyjka ma jedną pełną listę, bez paginacji, wyszukiwania i filtrów.
12. Poza zakresem: edycja, usuwanie, zmiana flag po utworzeniu, okładka, przepisy, publiczny katalog, miejsce promocji oraz akcje na wierszu listy.

### Doprecyzowania (nie zmieniają sensu założeń 1–12)

13. Okno nazywa się „Nowa książka”; akcje to „Zapisz” i „Anuluj”. Bez zapisu zamykają też Escape i klik poza oknem. Komunikaty: R4, R6, R8, R10. Flagi na liście: „Tak” / „Nie”.
14. Pozycja nawigacji jest na końcu obecnej listy. Czas utworzenia tylko sortuje. Spacje wewnątrz tytułu wchodzą w tytuł i w porównanie unikalności.
15. Poniżej 960 px nawigacja zostaje nad treścią, a nagłówek strony ma tytuł po lewej i przycisk po prawej. Kontrakt listy i zapisu trafia do `shared/contracts/types.ts`; ścieżki HTTP ustala plan.

### Otwarte kwestie

Brak. Tematy z założenia 12 czekają na przyszłe historyjki i nie blokują zapisu.

---

## Miernik sukcesu

Administrator dodaje pustą książkę (tytuł, opcjonalny opis, dwie flagi) i widzi ją na liście od najnowszej, w tym szkic. Osoba bez roli `admin` i konto użytkownika nie tworzą ani nie czytają książek. Kolekcje i katalog publiczny pozostają bez tej książki.

---

## Definition of Done

- Działa `/admin/cookbooks`: nagłówek, lista (pusta, ładowanie, błąd z ponowieniem, kolejność) i okno zapisu. Scenariusze 1–12 na szerokim ekranie i poniżej 960 px.
- Zapis tylko dla roli `admin` z JWT. Walidacja, flagi i unikalność według R6–R8. RLS wyłączone dla konta użytkownika; odczyt i zapis na backendzie usługowym. Kolekcje, drzewo i `/explore` bez nowej książki. Ewentualne funkcje `security definer`: `revoke`/`grant` i kontrola uprawnień.
- Testy jednostkowe: Vitest (nawigacja, nagłówek, stany listy, okno, anulowanie, walidacja, sukces, konflikt, błąd zapisu, blokada przycisku, wiersz tylko do odczytu, układ, dostępność) oraz `deno test` (odczyt i zapis administratora, odmowa bez roli, walidacja, unikalność, flagi, audyt twórcy, RLS konta użytkownika). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna: wejście, pusta lista, ponowienie, zapis szkicu i z flagami, anulowanie, walidacja, konflikt, błąd zapisu, wiersz bez edycji, szerokość poniżej 960 px. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-130 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-06 | analiza | Utworzono historyjkę PS-130 (pusta książka kucharska w panelu). | Zgłoszenie użytkownika i odpowiedzi z rundy 1; runda 2 bez pytań. |
