# PS-131: Dodawanie przepisów do książki kucharskiej

## Opis

Jako **administrator** (rola `admin`),
chcę **otworzyć książkę z listy, dopisać do niej publiczne warianty przepisów, zdjąć je i ułożyć kolejność**,
aby **książka miała spis, a flagi publikacji i promocji zostały takie, jak przy utworzeniu**.

---

## Kontekst

- PS-130: lista `/admin/cookbooks`, wiersz niczego nie otwiera, zapis przez funkcję `admin` (`service_role`), RLS bez konta użytkownika. Powiązania z przepisami jeszcze nie ma.
- Wariant, także „Podstawowa”, to osobny przepis (`PRIVATE`, `SHARED`, `PUBLIC`, miękkie `deleted_at`). Publiczna strona już jest (`/explore/recipes/…`). Zdjęcie z kolekcji pyta o potwierdzenie i przepisu nie kasuje.
- Flaga `recipe_variants` chowa warianty użytkownikom. To okno ich nie chowa.

---

## Zakres

### W zakresie

Wiersz listy otwiera stronę książki; „Dodaj książkę” zostaje. Strona ma tytuł, opis, flagi tylko do odczytu, powrót, „Dodaj przepisy” i spis. Okno szuka po tytule i dopisuje publiczne warianty na końcu. Jest usunięcie z potwierdzeniem, zmiana kolejności, oznaczenie pozycji niepublicznej albo usuniętej oraz stany pustki, ładowania, błędu i nieznanej książki. Testy jednostkowe.

### Poza zakresem

Okładka, edycja tytułu i opisu, usuwanie książki, publiczny spis, miejsce promocji i zmiana flag. Kolekcje, katalog i przeglądanie przepisów zostają po staremu. Paginacja. Testy E2E.

### Zależności

PS-130. Publiczna strona przepisu. Potwierdzenie jak przy kolekcji. Kontrakt w `shared/contracts/types.ts`; ścieżki HTTP ustala plan.

---

## Reguły

- **R1. Wejście.** Wiersz `/admin/cookbooks` otwiera `/admin/cookbooks/:id`. „Dodaj książkę” tylko tworzy książkę. Ten sam `canMatch` co reszta `/admin`. Bez roli `admin` strony nie ma.
- **R2. Strona.** „Wróć do listy” prowadzi na `/admin/cookbooks`. Tytuł po lewej, „Dodaj przepisy” po prawej. Pod tytułem opis, gdy niepusty, oraz „Opublikowana” i „Promowana” jako „Tak” / „Nie”. Flagi tylko do odczytu, bez publikowania na tej stronie. Dodanie, usunięcie i zmiana kolejności flag nie ruszają: szkic zostaje szkicem, książka utworzona jako opublikowana zostaje opublikowana także bez przepisów.
- **R3. Przycisk.** „Dodaj przepisy” widać przy pustym spisie, ładowaniu i błędzie. Działa po udanym wczytaniu (także pusty spis). Przy ładowaniu i błędzie jest nieaktywny. Przy nieznanej książce go nie ma.
- **R4. Spis.** Jedna lista, bez stronicowania, w zapisanej kolejności. Wiersz: tytuł, nazwa wariantu (także „Podstawowa”), nazwa użytkownika autora; brak nazwy: „Nieznany autor”. Ten sam wariant może być w wielu książkach, w jednej tylko raz. Nadal publiczny i nieusunięty: tytuł otwiera istniejącą publiczną stronę tego wariantu w nowej karcie. Niepubliczny zostaje z napisem „Przepis nie jest już publiczny”, bez łącza. Usunięty — także gdy nie da się go odczytać — zostaje z napisem „Przepis został usunięty” (wygrywa, gdy zachodzą oba stany), bez łącza, i nadal da się go zdjąć oraz przesunąć. Kolejność nie zmienia się sama. Dopóki wariant jest w spisie, nie da się go dodać drugi raz.
- **R5. Stany.** Ładowanie: „Ładowanie książki...”, bez zmyślonych wierszy. Pusto: „Ta książka nie ma jeszcze przepisów.” Błąd: „Nie udało się wczytać książki.” i „Ponów”. Nieznana albo niepoprawna identyfikacja: „Nie znaleziono książki.”, powrót, bez flag i bez spisu.
- **R6. Okno.** Nazwa „Dodaj przepisy”. Start bez wyników i zaznaczeń. Pole „Tytuł przepisu”. Po obcięciu końców poniżej 2 znaków: „Wpisz co najmniej 2 znaki.”, bez szukania. Od 2 znaków: fragment tytułu, bez wielkości liter (także polskie znaki), tylko `PUBLIC` i nieusunięte. `PRIVATE` i `SHARED` odpadają. Sama nazwa wariantu nie wystarcza. Pasujące warianty, łącznie z „Podstawowa”, widać niezależnie od flagi `recipe_variants`. Kolejność: tytuł bez wielkości liter, nazwa wariantu, identyfikator. Najwyżej 25; gdy pasuje więcej, te 25 i „Doprecyzuj tytuł. Znaleziono więcej przepisów.” Brak trafień: „Brak przepisów o tym tytule.” Wiersz: tytuł, wariant, autor. Już w tej książce: „Już w książce”, zaznaczenie wyłączone. Pozostałe mają zaznaczenie. Niepubliczny albo usunięty w wynikach nie występuje. Nowa treść pola czyści zaznaczenia. Zdjęcie ze spisu nie odbywa się w oknie.
- **R7. Zatwierdzenie.** „Dodaj” nieaktywne bez nowego zaznaczenia. Dopisuje tylko nowo zaznaczone na końcu, w kolejności wyników; wcześniejsze pozycje stoją. Na czas żądania „Dodaj” jest zablokowane. Sukces zamyka okno i ogłasza „Dodano przepisy.” Gdy choć jeden zaznaczony nie jest już publiczny, został usunięty albo jest już w książce: nie dopisuje się nic, okno zostaje, komunikat „Nie udało się dodać przepisów. Część zaznaczonych nie jest już dostępna albo jest już w książce.” Inny błąd: okno zostaje, „Nie udało się dodać przepisów.” „Anuluj”, Escape i klik poza oknem zamykają bez zmian, o ile zapis nie trwa.
- **R8. Usunięcie.** „Usuń” otwiera potwierdzenie jak przy kolekcji: tytuł „Usuń z książki”, treść „Czy na pewno chcesz usunąć „{tytuł} · {wariant}” z tej książki?”, „Usuń” i „Anuluj”. Anulowanie, Escape i klik poza oknem nic nie zmieniają. Potwierdzenie zdejmuje wariant tylko z tej książki. Kolejność zostaje bez dziur. Sukces: „Przepis został usunięty z książki.” Błąd zostawia wiersz: „Nie udało się usunąć przepisu z książki.” Da się zdjąć pozycję niepubliczną i usuniętą. Zdjęty wariant, znów publiczny i nieusunięty, można dodać ponownie — trafia na koniec.
- **R9. Kolejność.** Przeciągnięcie oraz „W górę” i „W dół” zapisują całą kolejność od razu. „W górę” nieaktywne na pierwszej, „W dół” na ostatniej; przy jednej pozycji oba nieaktywne. Upuszczenie w tym samym miejscu nie wysyła zapisu. Błąd przywraca układ sprzed gestu: „Nie udało się zapisać kolejności.”
- **R10. Dostęp.** Odczyt i zapis spisu: funkcja `admin`, `service_role`, rola `admin` z JWT. Nowa tabela powiązań ma RLS od razu; konto użytkownika, premium, gość i `authenticated` jej nie czytają i nie zapisują. Bez roli `admin` nie ma strony ani API. Publicznego spisu ta historyjka nie dodaje.
- **R11. Osobny byt.** „Moje kolekcje”, drzewo, katalog przepisów i przeglądanie publicznych przepisów działają jak dotąd. Flaga `recipe_variants` nie ukrywa wariantów w oknie ani w spisie.
- **R12. Dostępność.** Fokus wchodzi w okno dodawania i wraca na „Dodaj przepisy”; po usunięciu wraca do spisu. Komunikaty z R5–R9 są ogłaszane. Zablokowane akcje mają stan zajętości. „W górę”, „W dół” i „Usuń” nazywają tytuł i wariant. Poniżej 960 px nawigacja jest nad treścią; tytuł po lewej, akcje po prawej.

---

## Scenariusze

1. **Wejście.** *Given* administrator na liście z książką, *When* aktywuje wiersz, *Then* otwiera się jej strona. „Dodaj książkę” nadal tylko tworzy książkę (R1).
2. **Treść.** *Given* wczytana książka, *Then* widać tytuł, opis, flagi „Tak”/„Nie” bez zmiany, powrót, przycisk i spis w zapisanej kolejności (R2, R4).
3. **Stany.** Pusty spis zostawia aktywny przycisk. Ładowanie i błąd zostawiają go nieaktywnym; „Ponów” po błędzie wczytuje spis. Nieznana książka: komunikat i powrót, bez przycisku i bez flag (R3, R5).
4. **Rezygnacja.** *When* otworzy „Dodaj przepisy”, *Then* okno jest puste. „Anuluj”, Escape albo klik poza oknem zamyka je bez zmian (R6, R7).
5. **Szukanie.** Poniżej 2 znaków nie ma szukania. Od 2 znaków wyniki, limit 25, już dodane, brak trafień i flaga wariantów są według R6.
6. **Dopisanie.** *When* „Dodaj” się uda, *Then* okno się zamyka, nowe warianty są na końcu w kolejności wyników, wcześniejsze stoją, flagi bez zmian (R2, R7).
7. **Odrzucenie zestawu.** *When* choć jeden zaznaczony wypadł z publikacji, został usunięty albo jest już w książce, *Then* nie dopisuje się nic i okno zostaje z dłuższym komunikatem z R7. Inny błąd zostawia okno z krótszym komunikatem.
8. **Usunięcie.** *When* potwierdzi „Usuń”, *Then* wariant znika tylko z tej książki, przepis zostaje, kolejność bez dziury, flagi bez zmian. Błąd zostawia wiersz (R2, R8).
9. **Rezygnacja z usunięcia.** „Anuluj”, Escape albo klik poza oknem zostawia spis (R8).
10. **Kolejność.** Przeciągnięcie albo „W górę” / „W dół” zapisuje układ od razu. Błąd przywraca poprzedni. Skrajne i jedyna pozycja mają właściwe przyciski nieaktywne (R9).
11. **Wypadł z publikacji.** Pozycja niepubliczna albo usunięta zostaje w tej samej kolejności, z oznaczeniem, bez łącza; wyszukiwanie jej nie pokazuje, drugi raz jej nie doda, „Usuń” ją zdejmuje. Nadal publiczna prowadzi do istniejącej strony wariantu w nowej karcie (R4, R6, R8).
12. **Dostęp.** Osoba bez roli `admin` nie wchodzi na stronę i nie woła API. RLS odmawia kontu użytkownika. Kolekcje, katalog i przeglądanie publicznych przepisów działają jak przed tą historyjką (R1, R10, R11).
13. **Układ.** Klawiatura, czytnik i poniżej 960 px według R12.

---

## Przypadki brzegowe

- Dwa warianty jednej grupy dodają się osobno. Ten sam wariant w innej książce nie jest tu „Już w książce”. Po zdjęciu wraca na koniec, jeśli znów jest publiczny (R4, R8).
- Równoległe dodanie tego samego wariantu: drugie żądanie nie dopisuje nic (R7). Nieudane odświeżenie po udanym zapisie: „Ponów” pokazuje stan już po zmianie (R7, R8).
- Opublikowana książka bez przepisów zostaje „Opublikowana: Tak”. Szkic z przepisami zostaje „Opublikowana: Nie” (R2).
- „Zupa” znajduje „zupa”. „Wege” znajduje przepis tylko, gdy ten tekst jest w tytule. Brak nazwy autora: „Nieznany autor” (R4, R6).

---

## Decyzje i założenia

### Decyzje użytkownika (runda 1)

1. **Kiedy książka przestaje być szkicem.** Flaga publikacji zostaje taka, jak przy tworzeniu. Dodanie i usunięcie przepisów jej nie zmienia. Strona książki nie ma osobnego publikowania. Goście i użytkownicy książki nie widzą. Szkicu nie da się opublikować po ułożeniu spisu, a książka utworzona jako opublikowana zostaje opublikowana także bez przepisów.
2. **Co ze spisem, gdy dodany przepis przestaje być publiczny albo zostaje usunięty.** Pozycja zostaje z oznaczeniem. Administrator może ją zdjąć, drugi raz jej nie doda, a wyszukiwanie jej nie pokazuje. Kolejność nie zmienia się sama.

Runda 2: brak pytań.

### Założenia (przyjęte przy zapisie)

1. Działa tu tylko administrator w panelu. Wiersz na obecnej liście książek otwiera stronę tej książki; przycisk „Dodaj książkę” zostaje i książki nie otwiera. Gość, użytkownik i premium tej strony nie dostają. Odczyt i zapis idą przez panel, tak jak lista i tworzenie książki.
2. Strona pokazuje tytuł, opis i obie flagi. Promocja zostaje tylko do odczytu. Publikacja jest tylko do odczytu (decyzja 1). Jest przycisk „Dodaj przepisy”, spis oraz powrót do listy. Pusty spis, ładowanie i błąd zostawiają przycisk; błąd ma ponowienie. Nieznana książka pokazuje komunikat i powrót do listy. Poniżej 960 px układ jest jak reszta panelu: nawigacja nad treścią, tytuł po lewej, akcje po prawej.
3. Do książki trafia konkretny wariant, czyli jeden przepis z grupy, a nie cała grupa naraz. W oknie i w spisie widać wszystkie niewusunięte warianty, łącznie z „Podstawowa”. Wiersz pokazuje tytuł, nazwę wariantu i autora, bo tytuły różnych autorów mogą się powtarzać. Ten sam wariant może być w wielu książkach, a w jednej książce tylko raz.
4. Wyszukiwanie jest po tytule przepisu, bez wielkości liter, wśród przepisów publicznych i nieusuniętych. Prywatne i udostępnione linkiem nie wchodzą. Sama nazwa wariantu nie znajduje przepisu, jeśli tego tekstu nie ma w tytule. Okno startuje puste; wyniki od dwóch znaków, najwyżej 25, a przy większej liczbie prośba o doprecyzowanie tytułu. Już dodane warianty są oznaczone i nie da się ich zaznaczyć. Usuwanie ze spisu jest na stronie książki, nie przez odznaczenie w oknie.
5. Zatwierdzenie dopisuje tylko nowo zaznaczone warianty na końcu spisu, w kolejności wyników. Gdy w międzyczasie któryś nie jest już publiczny, został usunięty albo jest już w książce, nie dopisuje się nic i okno zostaje z komunikatem. Anulowanie, Escape i klik poza oknem zamykają je bez zmian.
6. „Usuń” zdejmuje wariant z tej książki i nie kasuje przepisu w aplikacji. Przed usunięciem jest potwierdzenie, jak przy zdejmowaniu przepisu z kolekcji. Zostaje dotychczasowa kolejność, bez dziur. Przeciągnięcie oraz przyciski w górę i w dół zapisują kolejność od razu; przy błędzie wraca poprzedni układ i widać komunikat. Spis jest jedną listą, bez stronicowania. Pozycja nadal publiczna prowadzi do istniejącej publicznej strony przepisu.
7. Ta historyjka nie obejmuje okładki, zmiany tytułu i opisu, usuwania całej książki, publicznego spisu dla czytelników ani miejsca promocji. Kolekcje, katalog przepisów i przeglądanie przepisów publicznych zostają po staremu. Flaga wariantów widoczna użytkownikom nie ukrywa wariantów przed administratorem w tym oknie.

### Doprecyzowania (nie zmieniają sensu założeń 1–7)

8. Adres: `/admin/cookbooks/:id`. Autor to nazwa użytkownika. Łącze publicznej pozycji otwiera się w nowej karcie. Przycisk dodawania przy ładowaniu i błędzie jest widoczny i nieaktywny. Szukanie jest po fragmencie tytułu; zmiana pola czyści zaznaczenia. „Dodaj” bez nowego zaznaczenia jest nieaktywne. Treści komunikatów są w R5–R9.

### Otwarte kwestie

Brak. Tematy spoza zakresu czekają na przyszłe historyjki.

---

## Miernik sukcesu

Administrator układa spis publicznych wariantów, a flagi zostają jak przy utworzeniu. Pozycja po utracie publikacji albo usunięciu przepisu zostaje oznaczona i daje się zdjąć. Osoba bez roli `admin` oraz konto użytkownika spisu nie czytają. Kolekcje i katalog przepisów działają jak dotychczas.

---

## Definition of Done

- Scenariusze 1–13, szeroki ekran i poniżej 960 px.
- Zapis tylko dla roli `admin` z JWT, na backendzie usługowym. RLS powiązań zamyka konto użytkownika. Ewentualne `security definer`: `revoke`/`grant` i kontrola uprawnień.
- Vitest i `deno test` pokrywają scenariusze 1–13, w tym odmowę bez roli i RLS. Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna tych samych ścieżek. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`. `project-summary.md` dostaje jeden wiersz PS-131 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-06 | analiza | Utworzono historyjkę PS-131. | Zgłoszenie i odpowiedzi z rundy 1. |
