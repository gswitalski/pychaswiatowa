# PS-125: Okno składników na liście przepisów w panelu administracyjnym

## Opis

Jako **administrator** (rola `admin`),
chcę **z wiersza listy przepisów publicznych otworzyć okno z dwiema listami: tekstem składników z przepisu oraz nazwami znormalizowanymi**,
aby **sprawdzić, co autor wpisał i jak nazywa to zapis normalizacji, bez wychodzenia z listy**.

Treść zgłoszenia: na liście przepisów panelu administracyjnego ma się pojawić przycisk „składniki”. Naciśnięcie wyświetla popup z listą składników: nazwa składnika oraz nazwa znormalizowana składnika. Listy są dwoma osobnymi zbiorami. Wiersze nie są parami i trwała para w danych nie powstaje.

---

## Kontekst

- `/admin/recipes` (PS-204, filtry PS-107) pokazuje nieusunięte przepisy `PUBLIC`. Kolumna „Akcja” ma link „Otwórz przepis”. Wiersz to jeden wariant (`recipes.id`). Kolumna „Wariant” pokazuje `variant_name` przy co najmniej dwóch aktywnych wariantach; w danych nazwa jest też przy jednym (domyślnie „Podstawowa”).
- `GET /admin/recipes` (`AdminRecipeListItemDto`) nie zawiera składników ani statusu normalizacji. Panel czyta dane przez Edge Function `admin`; rola `admin` jest w JWT.
- `recipes.ingredients` to tablica `{ type: 'header' | 'item', content }`. Linia z `#` jest nagłówkiem sekcji.
- Status normalizacji: `PENDING`, `READY`, `FAILED`. Przy `READY` nazwy leżą w `recipe_normalized_ingredients.items` jako `{ amount, unit, name }`, w kolejności zapisu.
- `GET /recipes/{id}/normalized-ingredients` (odczyt właściciela) zwraca status oraz ilość, jednostkę i nazwę. Przy statusie innym niż `READY` zwraca pustą tablicę. Przy `READY` bez wiersza nazw kończy się błędem. Ten odczyt zostaje bez zmian.

---

## Zakres

### W zakresie

- Przycisk „Składniki” w kolumnie „Akcja”, na każdym wierszu, obok linku „Otwórz przepis”.
- Jedno okno tylko do odczytu dla tego wiersza: sekcje „W przepisie” i „Nazwy znormalizowane”.
- Osobny odczyt administracyjny, poza odpowiedzią listy stronicowanej.
- Krótkie komunikaty statusu, pustych list i błędu z ponowieniem. Układ szeroki i wąski. Testy jednostkowe.

### Poza zakresem

- Przepisy prywatne, udostępnione linkiem, szkice i usunięte.
- Edycja, kopiowanie, wyszukiwanie, ilość, jednostka i ponowna normalizacja.
- Parowanie wierszy oraz trwała para w danych.
- Zmiana promptu AI, przeliczanie starych przepisów, filtr listy po składniku.
- Zmiana odczytu właściciela. Odświeżanie okna w tle (stan z chwili odczytu). Testy E2E.

### Zależności

PS-204 i PS-107 (lista i wiersz wariantu). Model składników oraz zapis normalizacji. Nowy odczyt administracyjny nie zastępuje odczytu właściciela.

---

## Reguły

- **R1. Wiersz.** Przycisk otwiera składniki tego `recipes.id`, nie całej grupy. Link „Otwórz przepis” działa jak dotychczas.
- **R2. Lewa lista.** „W przepisie” pokazuje `content` pozycji `type: 'item'`, w kolejności tablicy. Nagłówek (`type: 'header'`) na listę nie wchodzi. Powtórzona treść zostaje powtórzona.
- **R3. Prawa lista.** Przy `READY` i istniejącym wierszu nazw „Nazwy znormalizowane” pokazuje `name`, w kolejności zapisu, z duplikatami. Ilość i jednostka zostają w zapisie i do okna nie wchodzą. Przy `PENDING` albo `FAILED` widać komunikat statusu, a starszy zapis nazw zostaje ukryty.
- **R4. Pusty tekst.** Spacje na brzegach są obcinane. Pusty wynik nie tworzy wiersza. Spacje wewnątrz zostają. Listy nie są wyrównywane indeksem.
- **R5. Puste listy.** Brak linii po lewej: „Brak składników w przepisie.”. `READY`, wiersz nazw istnieje i po R4 nie ma nazwy: „Brak nazw znormalizowanych.” — osobno od braku gotowej normalizacji.
- **R6. Status.** `PENDING`: „Normalizacja w toku.”. `FAILED`: „Normalizacja nie powiodła się.”. `READY` z co najmniej jedną nazwą: sama lista. `READY` bez wiersza nazw, obcy status albo nieczytelny zapis: błąd odczytu, bez urwanego zapisu.
- **R7. Odczyt.** Wyłącznie administrator i wyłącznie nieusunięty przepis `PUBLIC`. Składniki nie wchodzą do `GET /admin/recipes`. Odczyt właściciela bez zmian zachowania.
- **R8. Okno.** Jedno naraz; drugi przycisk przełącza to samo okno. Od 960 px sekcje obok siebie: najpierw „W przepisie”, potem „Nazwy znormalizowane”. Poniżej 960 px okno na pełną szerokość, sekcje jedna pod drugą, w tej samej kolejności. Każda lista przewija się sama, bez paginacji.

---

## Scenariusze

1. **Przycisk.** *Given* administrator widzi wiersze na `/admin/recipes`, *When* patrzy na „Akcja”, *Then* za linkiem „Otwórz przepis” jest „Składniki” na każdym wierszu, a link nadal otwiera przepis w nowej karcie.
2. **Tytuł i wariant.** *Given* wiersz ma nazwę przepisu, *When* administrator wybierze „Składniki”, *Then* okno dotyczy tylko tego wariantu. Tytuł to „{nazwa przepisu} — {nazwa wariantu}”, gdy nazwa wariantu po obcięciu spacji jest niepusta (także „Podstawowa” przy jednym wariancie). Inaczej samą nazwę przepisu.
3. **Gotowa normalizacja.** *Given* są pozycje `item`, status `READY` i co najmniej jedna nazwa po R4, *When* odczyt się skończy, *Then* lewa lista stosuje R2 i R4, prawa R3 i R4. Ilości i jednostek nie widać. Nagłówki sekcji na lewej liście nie występują.
4. **Różna długość.** *Given* liczby linii się różnią, a ta sama nazwa jest zapisana dwa razy, *When* okno pokaże listy, *Then* każda ma własną długość, duplikat widać dwa razy i wiersze nie są parami.
5. **W toku albo nieudana.** *Given* status `PENDING` albo `FAILED` i starszy zapis nazw, *When* okno się otworzy, *Then* lewa lista stosuje R2, a prawa pokazuje komunikat z R6 i ukrywa starsze nazwy.
6. **Pustki.** *Given* po R4 nie ma linii składnika, *When* lewa sekcja się pokaże, *Then* widać „Brak składników w przepisie.”. *Given* `READY` i wiersz nazw bez nazw po R4, *Then* prawa strona pokazuje „Brak nazw znormalizowanych.”.
7. **Błąd i ładowanie.** *Given* pierwsze otwarcie przy błędzie sieci, `READY` bez wiersza nazw, obcym statusie albo nieczytelnym zapisie, *When* odczyt się nie uda, *Then* widać „Nie udało się wczytać składników.” i „Spróbuj ponownie”, bez list. *When* treść jest już na ekranie i trwa kolejne ładowanie, *Then* zostaje do nadejścia nowego wyniku. Udane ponowienie pokazuje listy według statusu.
8. **Tylko odczyt i układ.** *Given* okno jest otwarte, *When* administrator je przegląda, *Then* nie ma edycji, kopiowania, wyszukiwania, ilości, jednostki ani ponownej normalizacji. Drugi „Składniki” przełącza to samo okno. Układ stosuje R8. Zamknięcie (przycisk albo Escape) zostawia stronę, filtry i sortowanie.
9. **Dostęp i lista.** *Given* odczyt administracyjny, *When* woła go osoba bez roli `admin` albo administrator dla przepisu spoza listy (prywatny, szkic, usunięty, nieistniejący), *Then* składniki nie wracają, a okno pokazuje błąd z ponowieniem. *When* lista się odświeża, *Then* `GET /admin/recipes` nadal jest bez składników i statusu. Odczyt właściciela zachowuje ilość i jednostkę.
10. **Dostępność.** *Given* wiersz i okno, *When* administrator używa klawiatury i czytnika, *Then* przycisk ma nazwę z nazwą przepisu (i wariantu, gdy jest w tytule), fokus wchodzi do okna i wraca do przycisku po zamknięciu, a komunikaty statusu, pustki, błędu i ładowania są ogłaszane.

---

## Przypadki brzegowe

- Same nagłówki: lewy komunikat pustej listy. Linia ze samych spacji nie tworzy wiersza; „  mleko  ” widać jako „mleko”. Dwa identyczne `item`: dwa wiersze.
- `READY` i pusta tablica nazw: komunikat braku nazw. `READY` bez wiersza `recipe_normalized_ingredients`: błąd z ponowieniem.
- Przepis wypada z listy między kliknięciem a odczytem: błąd z ponowieniem, bez treści.
- Szybkie kliknięcia kilku wierszy: obowiązuje ostatni odczyt.
- Obie sekcje mogą naraz pokazać swój komunikat. Błąd odczytu zastępuje obie listy. Okno nie odświeża się samo.

---

## Decyzje i założenia

### Decyzje użytkownika (runda 1)

1. **ID.** PS-125 jest wolny. Numeru Jiry brak. „develop” to gałąź.
2. **Dwie listy** w jednym oknie, bez par w wierszach. Odrzucone: parowanie oraz trwała para w danych z ponowną normalizacją.
3. **Przycisk** „Składniki” w „Akcja”, przy „Otwórz przepis”, na każdym wierszu. Okno dotyczy tego wariantu.
4. **Tylko odczyt:** bez ilości, jednostki, edycji, kopiowania, wyszukiwania i ponownej normalizacji.
5. **Nagłówki** sekcji nie wchodzą do listy tekstu z przepisu.
6. **Lewa lista:** linie tak jak w przepisie. **Prawa:** nazwy tak jak w zapisie. Brak gotowej normalizacji: krótki komunikat przy prawej liście.
7. **Status** gotowa, w toku albo nieudana — krótko. Pusta lista składników ma własny komunikat. Błąd ma ponowienie. Ładowanie nie czyści już pokazanej treści.
8. **Odczyt** tylko dla administratora i przepisu z tej listy (publiczny, nieusunięty). Składniki dociąga okno, nie odpowiedź listy.
9. **Jedno okno.** Na wąskim ekranie pełna szerokość. Listy przewijane, bez własnej paginacji.
10. **Poza zakresem:** przepisy prywatne i szkice, edycja składników, prompt AI, przeliczanie starych przepisów, filtr po składniku.

### Założenia z kodu (runda 2, przyjęte)

11. Lewa lista bierze `content` pozycji `item`, w kolejności przepisu. Prawa bierze `name`, w kolejności zapisu, z duplikatami.
12. Nazwa pusta po obcięciu spacji nie tworzy wiersza. Ta sama reguła dotyczy treści linii po lewej.
13. Ilość i jednostka zostają w zapisie i do okna nie wchodzą.
14. Przy statusie w toku albo nieudana prawa strona ma krótki komunikat, a starszy zapis nazw zostaje ukryty do statusu gotowa.
15. Przy gotowej i zerze nazw: komunikat pustej listy nazw, osobny od braku gotowej normalizacji.
16. Status gotowa bez wiersza nazw: błąd odczytu z ponowieniem.
17. Szeroki ekran: listy obok siebie, najpierw tekst przepisu, potem nazwy. Wąski: jedna pod drugą, ta sama kolejność.
18. Tytuł zawiera nazwę przepisu, a gdy wiersz ma nazwę wariantu — także ją. Sekcje: „W przepisie” i „Nazwy znormalizowane”.
19. Odczyt administracyjny jest osobny od odczytu właściciela.
20. Odczyt administracyjny ma jeden kontrakt `GET /admin/recipes/{id}/ingredients`; jedno DTO zwraca składniki przepisu oraz status i nazwy normalizacji, aby jednym żądaniem zasilić całe okno. Odrzucono dwa żądania oraz rozszerzenie odczytu szczegółów przepisu.

### Założenia doprecyzowujące (przyjęte przy zapisie)

- Wąski ekran to poniżej 960 px. Przycisk stoi w komórce za linkiem.
- Treść komunikatów: R5, R6, „Nie udało się wczytać składników.” i „Spróbuj ponownie”.
- Drugie kliknięcie przełącza otwarte okno. Widoczny jest wynik ostatniego żądania.
- Zamknięcie: widoczny przycisk i Escape. Lista pod spodem zostaje na tej samej stronie, z tymi samymi filtrami i sortowaniem.

---

## Miernik sukcesu

Administrator z wiersza listy publicznej otwiera jedno okno, czyta tekst składników tego wariantu i widzi nazwy znormalizowane albo krótki komunikat, dlaczego ich nie ma. Lista stronicowana zostaje bez składników, a odczyt właściciela działa jak przed tą historyjką.

---

## Definition of Done

- Na `/admin/recipes` każdy wiersz ma „Składniki”, a okno spełnia scenariusze 1–10 od 960 px i poniżej.
- Odczyt administracyjny odrzuca osobę bez roli `admin` i przepis spoza publicznych nieusuniętych. `GET /admin/recipes` nie zyskuje składników ani statusu. Odczyt właściciela zachowuje dotychczasowe zachowanie.
- Testy jednostkowe: Vitest (przycisk, tytuł, listy, statusy, pustki, błąd, ładowanie, jedno okno, układ) oraz `deno test` (odczyt admina, odrzucenie pozostałych, lista bez składników). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna w przeglądarce: obie listy, status w toku i nieudany, puste listy, błąd z ponowieniem, szerokość poniżej 960 px. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-125 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-04 | plany | Dodano kontrakt `GET /admin/recipes/{id}/ingredients` z jednym DTO dla składników, statusu i nazw normalizacji. | Odpowiedź użytkownika w rundzie planera: jedno żądanie zasila całe okno. |
