# PS-132: Checkboxy flag na liście książek kucharskich

## Opis

Jako **administrator** (rola `admin`),
chcę **przełączać publikację i promocję checkboxami na liście książek**,
aby **zmiana jednej flagi zapisywała się od razu, bez wychodzenia z listy**.

Zgłoszenie: na liście w panelu kolumny „Opublikowana” i „Promowana” mają mieć checkboxy zamiast tekstu. Kliknięcie checkboxa od razu zmienia flagę tej książki.

---

## Kontekst

- PS-130: tabela `cookbooks` (`is_published`, `is_promoted`), lista `/admin/cookbooks`, tworzenie przez funkcję `admin` (`service_role`). RLS włączone, bez polityk; `anon` i `authenticated` nie mają dostępu do tabeli.
- PS-131: tytuł na liście otwiera `/admin/cookbooks/:id`. Na stronie szczegółów flagi są nieklikalnymi oznaczeniami. Spis przepisów flag nie zmienia.
- Dziś komórki listy pokazują „Tak” albo „Nie”. Są odczyt listy (GET), utworzenie (POST) i odczyt szczegółów (GET). Zapisu flag po utworzeniu nie ma. Publicznego katalogu i miejsca promocji nie ma, więc gość książki nie widzi.

---

## Zakres

### W zakresie

- Lista `/admin/cookbooks`: w kolumnach „Opublikowana” i „Promowana” checkbox zamiast „Tak” / „Nie”.
- Kliknięcie od razu przełącza i zapisuje tylko tę flagę, bez potwierdzenia i bez komunikatu sukcesu.
- Trwały zapis `cookbooks.is_published` albo `cookbooks.is_promoted` przez funkcję `admin`.
- Błąd zapisu, wygasła sesja, brak uprawnień, zniknięta książka, wyścig z odświeżeniem listy po dodaniu książki.
- Obsługa klawiaturą i nazwa dla czytnika. Ta sama tabela poniżej 960 px. Testy jednostkowe.

### Poza zakresem

- Edycja flag na stronie szczegółów (zostają nieklikalne oznaczenia).
- Okno „Nowa książka”, tytuł, opis, usuwanie, okładka, spis przepisów, zbiorcze przełączanie.
- Publiczny katalog i miejsce promocji. Testy E2E.

### Zależności

PS-130 (lista, flagi, RLS, funkcja `admin`) i PS-131 (łącze tytułu, oznaczenia na szczegółach). Ta historyjka zastępuje na liście tekst „Tak” / „Nie” możliwością zapisu jednej flagi. Szczegóły książki, kolekcje, `/explore` i przepisy zostają po staremu. Kontrakt w `shared/contracts/types.ts`; ścieżkę HTTP ustala plan.

---

## Reguły

- **R1. Miejsce.** Wyłącznie lista `/admin/cookbooks`, ten sam dostęp co reszta `/admin`. Nagłówki kolumn zostają „Opublikowana” i „Promowana”. W komórce jest checkbox: zaznaczony, gdy flaga jest włączona. Tekstu „Tak” / „Nie” w komórce nie ma. Tytuł dalej otwiera `/admin/cookbooks/:id`. Opis zostaje tekstem. Kolejność od najnowszej bez zmian. Pusta lista, ładowanie i błąd wczytania zostają jak dziś, bez checkboxów flag.
- **R2. Zapis jednej flagi.** Kliknięcie od razu pokazuje nowy stan i zapisuje tylko tę flagę, bez potwierdzenia i bez komunikatu sukcesu. Drugie kliknięcie tego samego checkboxa w trakcie zapisu jest ignorowane (także z klawiatury); fokus zostaje na nim. Druga flaga tej książki i checkboxy innych książek działają osobno. Zmiana flagi nie przestawia wiersza.
- **R3. Niezależność.** Flagi zostają niezależne, jak przy tworzeniu (PS-130). Szkic może być promowany. Opublikowana książka nie musi być promowana. Zaznaczenie jednej nie zmienia drugiej — ani na liście, ani w bazie.
- **R4. Trwałość i dostęp.** Zapis trafia do `cookbooks.is_published` albo `cookbooks.is_promoted`. Żądanie zmienia tylko tę kolumnę. Robi to funkcja `admin` na backendzie usługowym, po roli `admin` z JWT. Front nie pisze do tabeli. Tabela zostaje bez polityk RLS dla konta użytkownika. Nowy zapis nie dodaje odczytu gościowi, użytkownikowi ani premium. Przełączenie nie zmienia tego, co widzi gość: katalogu i miejsca promocji nadal nie ma.
- **R5. Błąd zapisu.** Nieudany zapis cofa checkbox do stanu sprzed kliknięcia i pokazuje przy liście „Nie udało się zmienić flagi.” Lista zostaje na ekranie i nie przechodzi w stan błędu wczytania. Jest jeden taki komunikat; kolejny błąd zapisu go zastępuje. Udany zapis komunikatu nie pokazuje i wcześniejszego błędu nie czyści. Komunikat jest ogłaszany.
- **R6. Sesja, uprawnienia, brak książki.** Wygasła sesja prowadzi do logowania z powrotem na `/admin/cookbooks`. Brak uprawnień prowadzi na `/forbidden`. Tak jak przy wczytaniu listy. Gdy książki już nie ma: „Nie znaleziono książki.” i ponowne wczytanie listy. Komunikat zostaje przy liście. Udane wczytanie pokazuje listę bez tej książki. Nieudane wczytanie jest jak błąd listy z PS-130.
- **R7. Odświeżenie po dodaniu.** Odświeżenie listy po dodaniu książki nie cofa udanej zmiany ani zmiany w trakcie zapisu. Odpowiedź zapisu, która przyjdzie po tym odświeżeniu, ustawia tylko zmienianą flagę, jeśli wiersz nadal jest na liście. Nie dopisuje wiersza, którego na liście już nie ma. Drugiej flagi z tej odpowiedzi nie nadpisuje.
- **R8. Dostępność i szerokość.** Checkbox da się obsłużyć klawiaturą. Nazwa dla czytnika: „Opublikowana, {tytuł}” albo „Promowana, {tytuł}”. Poniżej 960 px zostaje ta sama tabela i te same checkboxy. Nawigacja panelu zostaje jak dziś.
- **R9. Reszta panelu.** Strona szczegółów zostaje przy nieklikalnych oznaczeniach. Po udanym zapisie wejście w książkę pokazuje flagi zapisane w bazie, bo szczegóły czytają ten sam byt. Okno „Nowa książka” działa jak w PS-130. Ta historyjka nie dodaje usuwania, okładki, edycji tytułu i opisu, spisu ani zbiorczego przełączania.

---

## Scenariusze

1. **Checkboxy na liście.** *Given* administrator na `/admin/cookbooks` z książkami, *Then* nagłówki to „Opublikowana” i „Promowana”, w komórkach są checkboxy zgodne z flagami, tytuł otwiera szczegóły, opis jest tekstem, a kolejność jest od najnowszej (R1).
2. **Natychmiastowy zapis.** *When* przełączy jedną flagę, *Then* checkbox od razu zmienia stan, zapis idzie bez potwierdzenia i bez komunikatu sukcesu, a drugie kliknięcie tego checkboxa w trakcie zapisu nic nie wysyła (R2). *When* w tym czasie przełączy drugą flagę tej samej albo innej książki, *Then* powstaje osobny zapis tylko tej flagi (R2, R3).
3. **Niezależne flagi.** *Given* szkic promowany albo książka opublikowana bez promocji, *When* przełączy jedną flagę, *Then* druga zostaje bez zmian na liście i w `cookbooks` (R3, R4).
4. **Błąd zapisu.** *When* zapis się nie uda, *Then* checkbox wraca do poprzedniego stanu, przy liście widać komunikat z R5, a lista zostaje (R5).
5. **Sesja i uprawnienia.** *When* w trakcie zapisu sesja wygaśnie, *Then* następuje logowanie z powrotem na `/admin/cookbooks`. *When* brak uprawnień, *Then* otwiera się `/forbidden` (R6).
6. **Książki nie ma.** *When* zapis trafi w książkę już nieobecną, *Then* widać „Nie znaleziono książki.” i lista wczytuje się ponownie, bez tego wiersza, gdy odczyt go nie zwraca (R6).
7. **Odświeżenie po dodaniu.** *Given* zmiana flagi udana albo w trakcie, *When* administrator doda książkę i lista się odświeży, *Then* odświeżenie tej zmiany nie cofa. Odpowiedź, która przyjdzie później, ustawia tylko zmienianą flagę, o ile wiersz nadal jest (R7).
8. **Dostęp do danych.** *Given* osoba bez roli `admin`, *Then* listy nie ma, a zapis flag API odmawia. Konto użytkownika tabeli nie czyta i nie zapisuje. Gość po przełączeniu flag nadal nie dostaje katalogu ani miejsca promocji (R4).
9. **Klawiatura i wąski ekran.** *When* administrator użyje klawiatury i czytnika oraz zwęzi widok poniżej 960 px, *Then* checkbox ma nazwę z R8, da się go przełączyć klawiaturą, a tabela i checkboxy zostają (R8).
10. **Poza listą.** *Given* zapisana zmiana flagi, *When* administrator otworzy szczegóły, *Then* widzi zapisane flagi jako nieklikalne oznaczenia. Okno „Nowa książka” flag na liście nie edytuje i dalej tylko tworzy książkę (R9).

---

## Przypadki brzegowe

- Dwie flagi jednej książki w trakcie zapisu: każde żądanie zmienia jedną kolumnę. Spóźniona odpowiedź ustawia tylko swoją flagę (R3, R7).
- Dwóch administratorów zapisuje tę samą flagę: w bazie zostaje ostatni zapis. Ta lista stosuje tylko odpowiedź własnego żądania do tej flagi.
- Odświeżenie zdąży zdjąć wiersz, zanim przyjdzie sukces: odpowiedź wiersza nie dopisuje. Osobny brak książki robi R6.
- Pusta lista, ładowanie i błąd wczytania nie mają checkboxów flag. „Dodaj książkę” zostaje (R1).
- Pusty opis nie blokuje checkboxa. Zmiana flagi nie zmienia kolejności (R1, R2).
- Przytrzymanie klawisza w trakcie zapisu nie wysyła drugiego żądania (R2).

---

## Decyzje i założenia

### Decyzje użytkownika

Runda 1 zakończyła się bez pytań (`STATUS: BRAK_PYTAŃ`). Użytkownik nie wybierał opcji. Rundy 2 nie było.

### Założenia (przyjęte przy zapisie)

1. Miejsce to wyłącznie lista `/admin/cookbooks`. Nagłówki kolumn zostają „Opublikowana” i „Promowana”. Zamiast tekstu „Tak” / „Nie” w komórce jest checkbox. Tytuł dalej otwiera `/admin/cookbooks/:id`, opis zostaje tekstem, kolejność listy (od najnowszej) bez zmian.
2. Kliknięcie od razu przełącza tylko tę flagę i od razu ją zapisuje, bez potwierdzenia i bez komunikatu sukcesu. Drugie kliknięcie tego samego checkboxa w trakcie zapisu jest ignorowane. Druga flaga tej książki może być zmieniana osobno.
3. Flagi zostają niezależne, jak przy tworzeniu książki (PS-130): szkic może być promowany, opublikowana książka nie musi być promowana. Zaznaczenie jednej nie zmienia drugiej.
4. Zapis jest trwały w `cookbooks.is_published` i `cookbooks.is_promoted`. Dziś nie ma publicznego katalogu ani miejsca promocji, więc przełączenie nie zmienia tego, co widzi gość. Nowy zapis idzie przez panel administratora (rola `admin`, ten sam dostęp co reszta `/admin`). Tabela zostaje bez polityk RLS dla konta użytkownika; zapis wykonuje backend usługowy. Front nie pisze do tabeli bezpośrednio. Endpointu zmiany flag po utworzeniu dziś nie ma (GET/POST listy i GET szczegółów).
5. Błąd zapisu cofa checkbox do poprzedniego stanu i pokazuje krótki komunikat przy liście. Lista zostaje na ekranie. Wygasła sesja prowadzi do logowania z powrotem na `/admin/cookbooks`, brak uprawnień na `/forbidden` — tak jak przy wczytaniu listy. Gdy książki już nie ma, komunikat i ponowne wczytanie listy.
6. Po dodaniu książki odświeżenie listy nie cofa udanej zmiany. Odpowiedź zapisu, która przyjdzie po tym odświeżeniu, ustawia tylko zmienianą flagę, jeśli wiersz nadal jest na liście.
7. Checkbox da się obsłużyć klawiaturą. Ma nazwę dla czytnika zawierającą tytuł książki i nazwę flagi. Poniżej 960 px zostaje ta sama tabela i te same checkboxy.
8. Poza zakresem: edycja flag na stronie szczegółów (zostają nieklikalne oznaczenia), okno „Nowa książka”, tytuł, opis, usuwanie, okładka, spis przepisów, zbiorcze przełączanie, publiczny katalog i miejsce promocji.

### Doprecyzowania (nie zmieniają sensu założeń 1–8)

9. Zaznaczony checkbox oznacza flagę włączoną. Nazwy dla czytnika: „Opublikowana, {tytuł}” i „Promowana, {tytuł}”. W trakcie zapisu fokus zostaje na tym checkboxie. Checkboxy pozostałych książek oraz druga flaga tej samej książki pozostają dostępne.
10. Komunikat błędu zapisu: „Nie udało się zmienić flagi.” Brak książki: „Nie znaleziono książki.”, potem ponowne wczytanie; komunikat zostaje przy liście. Jest jeden komunikat przy liście; kolejny błąd zapisu go zastępuje. Udany zapis wcześniejszego błędu nie czyści. Wygasła sesja używa powrotu na `/admin/cookbooks`, jak wczytanie listy.
11. Jedno żądanie zmienia jedną kolumnę. Spóźniona odpowiedź i odświeżenie po dodaniu książki stosują R7 także do zmiany w trakcie zapisu: odświeżenie jej nie cofa. Front woła funkcję `admin`. Ścieżkę HTTP ustala plan.
12. Wejście w szczegóły po udanym zapisie pokazuje flagi z bazy jako dotychczasowe nieklikalne oznaczenia. Okno „Nowa książka” zostaje bez zmian.

### Otwarte kwestie

Poza zakresem tej historyjki (nie są pytaniami):

- Publiczny katalog książek i miejsce promocji pozostają poza tą historyjką (jak w PS-130).
- Usuwania książki w panelu nie ma; przypadek „książka zniknęła w trakcie zapisu” dotyczy tylko danych usuniętych poza panelem.

---

## Miernik sukcesu

Administrator na liście przełącza publikację albo promocję checkboxem i ta jedna flaga zostaje w bazie. Błąd cofa checkbox i pokazuje komunikat przy liście. Gość nadal nie widzi katalogu. Strona szczegółów nie dostaje edycji flag.

---

## Definition of Done

- Działają scenariusze 1–10 na szerokim ekranie i poniżej 960 px.
- Zapis jednej kolumny tylko dla roli `admin` z JWT, na backendzie usługowym. RLS konta użytkownika bez zmian. Ewentualne funkcje `security definer`: `revoke` / `grant` i kontrola uprawnień.
- Testy jednostkowe: Vitest (checkboxy zamiast „Tak” / „Nie”, zapis jednej flagi, ignorowanie drugiego kliknięcia, niezależność flag, cofnięcie i komunikat, sesja, brak uprawnień, brak książki, odświeżenie po dodaniu, spóźniona odpowiedź, klawiatura, nazwa czytnika, wąski ekran, szczegóły bez edycji flag) oraz `deno test` (zapis jednej kolumny, druga flaga bez zmian, odmowa bez roli, brak książki, RLS konta użytkownika, brak nowego odczytu publicznego). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna: przełączenie każdej flagi, druga flaga bez zmian, błąd zapisu, wygasła sesja, brak uprawnień, książka usunięta poza panelem, dodanie książki w trakcie zmiany, klawiatura, szerokość poniżej 960 px, szczegóły nadal bez edycji flag. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-132 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-06 | analiza | Utworzono historyjkę PS-132 (checkboxy flag na liście książek). | Zgłoszenie użytkownika. Runda 1 bez pytań; założenia przyjęte przy zapisie. |
