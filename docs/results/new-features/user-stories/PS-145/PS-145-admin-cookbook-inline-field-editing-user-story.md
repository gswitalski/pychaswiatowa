# PS-145: Zmiana sposobu edycji książki kucharskiej

## Opis

Jako **administrator** zarządzający książkami kucharskimi,
chcę **zakładać książkę samym tytułem i poprawiać jej dane na stronie książki**,
aby **nie przechodzić przez okno z nazwą, opisem i flagami**.

Zgłoszenie: okna z tytułem, opisem i flagami już nie ma. „Dodaj książkę” pyta tylko o tytuł, zapisuje książkę i otwiera widok dodawania przepisów. Ten sam widok służy do edycji danych, także tytułu. Pole wchodzi w edycję po kliknięciu; krzyżyk porzuca tekst, ptaszek go zatwierdza. Flagi są przełącznikami i od razu zapisują się w bazie.

---

## Kontekst

Lista `/admin/cookbooks` i strona `/admin/cookbooks/:id` są w panelu administratora. Zapis idzie przez funkcję `admin` (`service_role`), rola z JWT. RLS książek jest włączone i bez polityk. Dziś „Dodaj książkę” i ołówek otwierają jedno okno: tytuł (1–100), podtytuł (do 150), opis (do 500) i obie flagi. Na liście checkbox zapisuje jedną flagę (PS-132); na stronie flagi są tylko do odczytu, a podtytuł widać na okładce (PS-137). Kosz usuwa książkę ze spisem (PS-134). Strona główna i `/cookbooks/:id` pokazują książkę dopiero, gdy jest opublikowana, promowana i ma zapisaną okładkę (PS-143, PS-144).

---

## Zakres

### W zakresie

Małe okno tworzenia z samym tytułem i przejście na stronę nowej książki. Zniknięcie okna „Edytuj książkę”; ołówek otwiera stronę książki. Na tej stronie edycja tytułu, podtytułu i opisu ptaszkiem i krzyżykiem oraz przełączniki flag. Te same przełączniki na liście, zamiast checkboxów. Testy jednostkowe.

### Poza zakresem

Kosz i treść potwierdzenia usunięcia. Próbnik koloru jako osobny zapis. Plik okładki, układanie spisu, dodawanie i usuwanie przepisów, „Dodaj do książki” przy przepisie. Reguły widoczności strony publicznej i sekcji na stronie głównej. Wykrywanie równoległej edycji. Paginacja, wyszukiwanie, filtry. Testy E2E.

### Zależności

PS-130, PS-131, PS-132, PS-134, PS-136, PS-137, PS-141, PS-143 i PS-144. Ta historyjka zastępuje wspólne okno tworzenia i edycji oraz checkboxy listy. Kontrakt w `shared/contracts/types.ts`, jeśli treść żądania się zmieni; ścieżkę HTTP ustala plan. Zapis jednej flagi i zapis koloru zostają osobnymi zapisami.

---

## Reguły

- **R1. Kto.** Tylko administrator, na `/admin/cookbooks` i `/admin/cookbooks/:id`, z tym samym wejściem co reszta panelu. Gość, użytkownik i premium książki nie edytują. Publiczna strona i sekcja na stronie głównej nie mają pól ani przełączników. Zapis idzie przez funkcję `admin`. Front do tabeli nie pisze. RLS konta użytkownika bez zmian.
- **R2. Utworzenie.** „Dodaj książkę” otwiera „Nowa książka” z samym tytułem oraz „Anuluj” i „Utwórz”. Anuluj, Escape i klik poza oknem nic nie tworzą. Tytuł: walidacja i komunikaty z R6. Na czas żądania oba przyciski są zablokowane. Sukces: pusty opis, pusty podtytuł, wyłączone flagi, kolor `#FFFFFF`, potem strona tej książki. Autor i czas utworzenia jak dziś.
- **R3. Lista.** Okna „Edytuj książkę” nie ma. Ołówek o nazwie „Edytuj książkę, {tytuł}” otwiera stronę książki, tak jak tytuł. Kosz i potwierdzenie usunięcia zostają jak w PS-134. Kolumna opisu jest do odczytu. Kolumny podtytułu nie ma. W „Opublikowana” i „Promowana” są przełączniki. Pusta lista, ładowanie i błąd wczytania nie mają ołówka, kosza ani przełączników. „Dodaj książkę” zostaje. Kolejność od najnowszej bez zmian.
- **R4. Nagłówek.** Gdy książka jest wczytana, nad spisem zawsze widać tytuł, podtytuł i opis, także bez okładki i przy pustym spisie. Pusty podtytuł pokazuje „Dodaj podtytuł”, pusty opis „Dodaj opis”. To przyciski wejścia w edycję, nie zapisany tekst. Okładka nie jest edytorem: po udanym zapisie tytułu albo podtytułu pokazuje nowy zapisany napis, z dotychczasowym wyglądem karty. Pustego podtytułu na okładce nie widać. Opis na okładkę nie wchodzi. Szkic okładki nie zmienia. Ładowanie, błąd wczytania i „Nie znaleziono książki.” nie mają edycji ani przełączników.
- **R5. Jedno pole.** Klik treści albo placeholdera otwiera tylko to pole, od ostatniej zapisanej treści. Ptaszek zapisuje tylko to pole. Krzyżyk, Escape, inne pole tekstowe, powrót do listy i klik w stronę poza otwartym polem porzucają szkic bez pytania. W tytule i podtytule Enter zatwierdza. W opisie Enter wstawia nową linię i nie zatwierdza. Otwarcie drugiego pola porzuca pierwsze. Przełącznik i próbnik przy otwartym polu nie są odejściem: szkic zostaje na ekranie i do bazy nie idzie.
- **R6. Walidacja i zapis pola.** Po obcięciu brzegów: tytuł 1–100, podtytuł do 150, opis do 500. Spacje wewnątrz tytułu zostają. Same białe znaki w podtytule i opisie są puste i są dozwolone. Własny tytuł i sama zmiana wielkości liter przechodzą; tytuł innej książki, także inną wielkością liter, nie. Komunikaty jak dziś: „Podaj tytuł.”, „Tytuł może mieć najwyżej 100 znaków.”, „Podtytuł może mieć najwyżej 150 znaków.”, „Opis może mieć najwyżej 500 znaków.”, „Książka o tym tytule już istnieje.”, „Nie udało się zapisać książki.” Błąd zostawia pole albo okno otwarte. Krzyżyk wraca do ostatniego zapisu. Jedno pole nie zmienia reszty tekstów, flag, koloru ani pliku okładki. Na czas zapisu ptaszek i krzyżyk tego pola są zablokowane.
- **R7. Flagi.** Przełącznik na liście i na stronie książki od razu zapisuje tylko swoją flagę, bez potwierdzenia i bez komunikatu sukcesu. Druga flaga i przełączniki innych książek idą osobno. Flagi zostają niezależne. Nowego ostrzeżenia o braku okładki nie ma. Błąd wraca przełącznik do poprzedniego stanu i pokazuje „Nie udało się zmienić flagi.” Drugie kliknięcie tego samego przełącznika w trakcie zapisu nic nie wysyła. Przełącznik nie czyści tekstów ani koloru. Jest jeden taki komunikat przy liście albo przy nagłówku; kolejny błąd flagi go zastępuje.
- **R8. Obok edycji.** Próbnik „Kolor tytułu i podtytułu” zostaje natychmiastowym zapisem, bez ptaszka i krzyżyka, i nie zmienia tekstów, flag ani pliku okładki. Ustawianie i odświeżanie okładki, kolejność przepisów, dodawanie i usuwanie przepisów oraz „Dodaj do książki” przy przepisie zostają. Te akcje spisu i powrót do listy porzucają otwarty szkic. Usunięcie książki zostaje jak w PS-134.
- **R9. Poza panelem.** Publiczna strona i sekcja na stronie głównej pokazują książkę dopiero wtedy, gdy jest opublikowana, promowana i ma zapisaną okładkę. Po zapisie w panelu nowy tekst widać przy następnym wejściu na tę stronę. Już otwarta karta publiczna sama się nie odświeża. Sama edycja tekstu książki nie publikuje.
- **R10. Dostęp, wyścig i układ.** Ostatni udany zapis wygrywa. Osobnego wykrywania edycji drugiego administratora nie ma. Brak książki: „Nie znaleziono książki.” Wygasła sesja wraca do logowania i z powrotem na bieżącą stronę panelu. Brak uprawnień: `/forbidden`. Poniżej 960 px akcje są te same; nagłówek strony się układa, lista zostaje tabelą. Nazwy dla czytnika: „Opublikowana, {tytuł}”, „Promowana, {tytuł}”, „Edytuj tytuł”, „Edytuj podtytuł”, „Edytuj opis” (przy pustym polu nazwa placeholdera), „Zatwierdź {pole}”, „Anuluj edycję {pole}”. Komunikaty są ogłaszane. Po zatwierdzeniu albo krzyżyku fokus wraca na treść tego pola.

---

## Scenariusze

1. **Utworzenie.** *Given* administrator na liście, *When* wybierze „Dodaj książkę” i zatwierdzi tytuł „Zupy”, *Then* powstaje książka jak w R2 i otwiera się jej strona. *When* wybierze „Anuluj”, Escape albo klik poza oknem, *Then* książka nie powstaje (R2).
2. **Tytuł przy tworzeniu.** *When* tytuł jest pusty, za długi albo zajęty jak „zupa” przy „Zupa”, *Then* okno zostaje z komunikatem z R6. To samo przy błędzie zapisu. Drugie „Utwórz” w trakcie żądania nic nie wysyła (R2, R6).
3. **Lista.** *When* kliknie ołówek albo tytuł, *Then* otwiera się strona książki, bez okna „Edytuj książkę”. Opis w kolumnie jest tekstem. Kosz działa jak w PS-134. Przełącznik zapisuje jedną flagę; błąd wraca stan i pokazuje komunikat z R7 (R3, R7).
4. **Nagłówek.** *Given* wczytana książka, z okładką albo bez i z pustym spisem, *Then* nad spisem są tytuł, placeholdery pustych pól i oba przełączniki. Okładka pokazuje tylko zapisany tytuł i podtytuł (R4).
5. **Jedno pole.** *When* zatwierdzi ptaszkiem tytuł, podtytuł albo opis, *Then* zapisuje się tylko to pole, a okładka dostaje nowy napis tytułu albo podtytułu. Pusty podtytuł i opis wracają do placeholdera. Enter zatwierdza tytuł i podtytuł, a w opisie wstawia linię (R5, R6).
6. **Porzucenie i błąd.** *When* odejdzie od pola jak w R5, *Then* szkic znika bez pytania. *When* tekst jest pusty, za długi albo tytuł jest zajęty, *Then* pole zostaje z komunikatem z R6; krzyżyk wraca ostatni zapis. Sama zmiana wielkości liter własnego tytułu przechodzi (R5, R6).
7. **Flaga i kolor przy otwartym polu.** *Given* otwarty tytuł z niezapisanym tekstem, *When* przełączy flagę albo zmieni kolor, *Then* zapisuje się tylko flaga albo tylko kolor, a szkic zostaje. Błąd flagi jest z R7 (R5, R7, R8).
8. **Spis.** *Given* otwarty szkic opisu, *When* doda, usunie albo ułoży przepis albo ustawi okładkę, *Then* akcja działa jak dziś, a szkic przepada. „Dodaj do książki” przy przepisie zostaje (R8).
9. **Poza panelem.** *Given* książka nie spełnia trzech warunków z R9, *Then* strona publiczna i strona główna jej nie pokazują. *Given* spełnia je po zapisie w panelu, *When* ktoś wejdzie ponownie, *Then* widzi nowy tekst, bez edycji (R1, R9).
10. **Dostęp i układ.** *Given* osoba bez roli `admin`, *Then* panelu nie ma, a API odmawia. Sesja, brak książki, dwóch administratorów i szerokość poniżej 960 px są z R10. Nazwy czytnika są z R10 (R1, R10).

---

## Przypadki brzegowe

- „Zupa  pomidorowa” i „Zupa pomidorowa” to dwa tytuły. Dwa równoczesne utworzenia tego samego tytułu: zostaje jedna książka, drugie żądanie dostaje komunikat z R2.
- Same białe znaki w podtytule albo opisie zapisują puste pole. Placeholder do bazy nie trafia.
- Tytuł o długości 1 i 100 oraz podtytuł 150 i opis 500, po obcięciu brzegów, przechodzą.
- Drugi ptaszek w trakcie zapisu tego pola nic nie wysyła. Żądanie, które już wyszło, dochodzi do skutku także po odejściu ze strony; osobnego pytania o szkic nie ma.
- Przełącznik w trakcie zapisu tekstu wysyła tylko flagę. Spóźniona odpowiedź tekstu nie cofa flagi, a spóźniona flaga nie cofa tekstu.
- Pusty spis nadal ma nagłówek z R4. Zmiana flagi nie przestawia wiersza na liście.
- Udane utworzenie i nieudane wczytanie strony: książka zostaje w bazie, strona pokazuje „Nie udało się wczytać książki.” i „Ponów”.

---

## Decyzje i założenia

### Decyzje użytkownika (runda 1)

Wszystkie odpowiedzi są zgodne z rekomendacją. Rundy 2 nie było.

1. Przełączniki publikacji i promocji są na liście i na stronie książki. Każdy od razu zapisuje tylko swoją flagę.
2. Tytuł, podtytuł i opis są zawsze w nagłówku nad spisem. Okładka po zapisie tylko pokazuje nowy napis.
3. Każde odejście od pola poza ptaszkiem (krzyżyk, inne pole, powrót do listy) porzuca tekst bez pytania.

### Założenia

Przyjęte przy zapisie i wpisane w R1–R10: tylko administrator i funkcja `admin` (R1); okno „Nowa książka” z samym tytułem, „Anuluj” i „Utwórz”, puste pola i wyłączone flagi po zapisie (R2); brak okna „Edytuj książkę”, ołówek na stronę, kosz bez zmian, opis na liście do odczytu (R3); podtytuł tym samym ptaszkiem, placeholdery „Dodaj podtytuł” i „Dodaj opis” (R4, R5); limity, komunikaty i pominięcie tej książki przy tytule (R6); jedno pole albo jedna flaga, bez ostrzeżenia o okładce (R7); próbnik, okładka, spis i „Dodaj do książki” bez zmian (R8); widoczność publiczna i następne wejście (R9); jedno otwarte pole, Enter, Escape i ostatni zapis (R5, R10). Dodatkowo: Escape i klik poza oknem tworzenia działają jak „Anuluj”; próbnik nie kasuje otwartego szkicu; nowa książka dostaje `#FFFFFF`.

### Otwarte kwestie

Brak.

---

## Miernik sukcesu

Administrator zakłada książkę samym tytułem i od razu jest na jej stronie. Tam zmienia tytuł, podtytuł albo opis ptaszkiem, a publikację i promocję przełącznikiem. Niezatwierdzony tekst znika bez pytania. Okno „Edytuj książkę” nie wraca. Osoba bez roli `admin` tych zapisów nie wykonuje. Książka bez publikacji, promocji i okładki na stronie publicznej się nie pojawia.

---

## Definition of Done

- Działają scenariusze 1–10 na szerokim ekranie i poniżej 960 px.
- Zapis tylko dla roli `admin` z JWT, przez funkcję `admin`. Jedno pole albo jedna flaga na żądanie; pozostałe kolumny zostają. RLS konta użytkownika bez zmian.
- Testy jednostkowe: Vitest scenariuszy 1–10 oraz `deno test` (puste pola i wyłączone flagi przy tworzeniu, zapis jednego pola bez czyszczenia reszty, unikalność tytułu, jedna flaga, odmowa bez roli, brak książki, RLS). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna scenariuszy 1–10, w tym szerokość poniżej 960 px. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-145 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
