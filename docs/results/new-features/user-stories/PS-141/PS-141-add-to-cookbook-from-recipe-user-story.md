# PS-141: Dodawanie przepisu do książki z poziomu przepisu

## Opis

Jako **administrator** (rola `admin`),
chcę **dodać otwarty publiczny wariant do wybranych książek kucharskich wprost ze szczegółów przepisu**,
aby **spis książki uzupełniać bez przechodzenia na stronę książki**.

Zgłoszenie: na szczegółach jest „Dodaj do książki” (przy braku miejsca sama ikona), tylko dla administratora. Okno pokazuje wszystkie książki, z filtrem na stronie i polami wyboru. Zapis dopisuje aktualny przepis do zaznaczonych książek.

---

## Kontekst

- PS-130–132: książki są tylko dla administratora, przez funkcję `admin` (`service_role`). Lista `/admin/cookbooks` jest od najnowszej. RLS `cookbooks` nie ma polityk dla konta. Szkic i książka opublikowana różnią się flagą publikacji.
- PS-131: spis w `cookbook_recipes`, kolejność `position`. Na `/admin/cookbooks/:id` okno „Dodaj przepisy” dopisuje publiczne warianty na końcu, albo nie dopisuje nic. „Usuń” pyta „Usuń z książki” i zdejmuje wariant tylko z tej książki. Ten sam wariant może być w wielu książkach, w jednej tylko raz. Łącze pozycji otwiera `/explore/recipes/…` w nowej karcie.
- PS-136: okładka zostaje kopią zdjęcia wariantu. Ta historyjka jej nie zmienia.
- Szczegóły publiczne: `/explore/recipes/:id` (przeglądanie, wyszukiwanie, lista przepisów w panelu). Szczegóły własne: `/recipes/:id` („Moje przepisy”). Pasek autora ma już same ikony. Pasek czytelnika ma podpisy „Dodaj do kolekcji” i „Dodaj do planu”. Poniżej 960 px reszta aplikacji zwija nawigację.

---

## Zakres

### W zakresie

Przycisk „Dodaj do książki” na obu widokach szczegółów, na których administrator otwiera przepis, oraz okno z całą listą książek, filtrem i zapisem otwartego publicznego wariantu na końcu nowo wybranych książek. Stany pustki, filtra, ładowania, błędu i odrzucenia całego zestawu. Testy jednostkowe.

### Poza zakresem

Tworzenie, edycja i usuwanie książki, zmiana kolejności, okładka, zdejmowanie wariantu z tego okna, dopisywanie wszystkich wariantów naraz oraz publiczny spis książek dla czytelnika. Okno „Dodaj przepisy” na stronie książki zostaje. Kolekcje, plan i oceny zostają. Testy E2E.

### Zależności

PS-130 (książki i dostęp), PS-131 (spis, dopisanie na końcu, potwierdzenie zdjęcia), PS-110 (przełącznik wariantu na szczegółach), PS-132 i PS-136 (flaga i okładka zostają). Kontrakt w `shared/contracts/types.ts`; ścieżki HTTP ustala plan.

---

## Reguły

- **R1. Kto i gdzie.** Przycisk widzi tylko administrator. Gość, użytkownik i premium go nie mają. Jest na `/explore/recipes/:id` oraz na `/recipes/:id`, gdy otwarty wariant jest publiczny i nieusunięty. Prywatny i współdzielony zostają bez przycisku. Przełączenie wariantu pokazuje albo chowa przycisk razem z tym wariantem. Przy ładowaniu, błędzie i braku przepisu przycisku nie ma.
- **R2. Wygląd.** Nazwa „Dodaj do książki”, ikona `menu_book`. Tam, gdzie akcje są już ikonami (strona własna oraz publiczna, gdy administrator jest autorem), od razu jest ikoną z podpowiedzią i tą nazwą. Na publicznej stronie z podpisanymi akcjami, od 960 px, jest ikona i napis. Poniżej 960 px zostaje samą ikoną z tą samą nazwą. Stoi w pasku nagłówka, za dodawaniem do kolekcji i planu, a przed edycją i usunięciem, gdy te akcje są. Dotychczasowe akcje przepisu zostają.
- **R3. Okno.** Tytuł „Dodaj do książki”. Od razu wszystkie utworzone książki, opublikowane i szkice, od najnowszej (przy tym samym czasie utworzenia wyższy identyfikator, jak lista w panelu), bez stronicowania. Wiersz: pole wyboru, tytuł, „Opublikowana” albo „Szkic”. Filtr „Tytuł książki” działa na stronie, po obcięciu brzegów, bez wielkości liter, także dla polskich znaków. Pusty wynik: „Brak książek o tym tytule.” Brak książek w ogóle: „Nie ma jeszcze żadnej książki.” Bez tworzenia książki. Ładowanie: „Ładowanie książek...”. Błąd wczytania: „Nie udało się wczytać książek.” i „Ponów”.
- **R4. Już w książce.** Książka z tym wariantem jest zaznaczona, nieaktywna i opisana „Już w tej książce”. Odznaczenie nic nie zdejmuje. Zdjęcie zostaje na stronie książki, z dotychczasowym potwierdzeniem „Usuń z książki”.
- **R5. Zapis.** Osobny przycisk „Dodaj”. Bez nowego zaznaczenia jest nieaktywny. Wiersze „Już w tej książce” nowego zaznaczenia nie stanowią. Wariant dopisuje się na końcu każdej nowo wybranej książki. Dotychczasowa kolejność, publikacja, promocja, okładka i pozostałe dane książki zostają. Na czas żądania „Dodaj” jest zablokowane, a „Anuluj”, Escape i klik poza oknem nic nie zamykają. Sukces zamyka okno, zostawia administratora na tym przepisie i pokazuje „Dodano do książki”. Albo dopisuje się do wszystkich nowo wybranych, albo do żadnej. Gdy w międzyczasie wariant wypadł z publikacji, został usunięty, książka zniknęła albo wariant jest już w którejś z nowo wybranych: okno zostaje, nic się nie zapisuje, komunikat „Nie udało się dodać przepisu. Przepis nie jest już dostępny, książka zniknęła albo przepis jest już w wybranej książce.” Inny błąd: „Nie udało się dodać przepisu.” Poza trwaniem zapisu „Anuluj”, Escape i klik poza oknem zamykają bez zmian. Wygasła sesja nie zapisuje i pokazuje „Sesja wygasła. Zaloguj się ponownie.”
- **R6. Wariant.** Do książek trafia wyłącznie otwarty wariant, także „Podstawowa”. Pozostałe warianty tej samej potrawy zostają poza spisem. Prywatny, współdzielony albo usunięty nie daje się dodać. Okno dotyczy wariantu z chwili otwarcia. Zmiana wariantu albo zejście ze strony zamyka okno bez zapisu.
- **R7. Dostęp.** Odczyt listy do okna i zapis idą przez funkcję `admin`, `service_role`, rolę `admin` z JWT. Zapis spoza tej roli jest odrzucany tak jak pozostałe operacje na książkach. RLS `cookbooks` i `cookbook_recipes` zostaje bez dostępu konta: `anon` i `authenticated` tych tabel nie czytają i nie zapisują. Nowa funkcja `security definer` ma `revoke` dla `public`, `anon` i `authenticated` oraz `grant` dla `service_role`.
- **R8. Sąsiednie funkcje.** Strona książki, okno „Dodaj przepisy”, kolejność, okładka, flagi i potwierdzenie zdjęcia działają jak dotąd. Kolekcje, plan i oceny na przepisie zostają. Publicznego spisu ta historyjka nie dodaje.
- **R9. Dostępność.** Fokus wchodzi w okno i wraca na przycisk. Komunikaty z R3 i R5 są ogłaszane. Zablokowane akcje mają stan zajętości. Pole wyboru nazywa tytuł książki. Ikona ma nazwę „Dodaj do książki”.

---

## Scenariusze

1. **Strona publiczna.** *Given* administrator na wczytanym publicznym przepisie (przeglądanie, wyszukiwanie, lista w panelu albo łącze ze spisu), *Then* widać „Dodaj do książki”: od 960 px z napisem, poniżej samą ikoną. Gość, użytkownik i premium przycisku nie mają (R1, R2).
2. **Strona własna.** *Given* administrator na `/recipes/:id`, *When* otwarty wariant jest publiczny, *Then* przycisk jest od razu ikoną. Prywatny i współdzielony zostają bez przycisku. Przełączenie wariantu pokazuje albo chowa przycisk (R1, R2).
3. **Lista.** *When* administrator otwiera przycisk, *Then* okno pokazuje od razu wszystkie książki, opublikowane i szkice, od najnowszej, z tytułem i stanem, bez stronicowania (R3).
4. **Filtr i pustka.** Fragment tytułu zawęża listę na stronie, bez wielkości liter. Pusty wynik: „Brak książek o tym tytule.” Brak książek w ogóle: „Nie ma jeszcze żadnej książki.”, bez tworzenia. Błąd wczytania ma „Ponów” (R3).
5. **Już w książce.** Wiersz książki z tym wariantem jest zaznaczony, nieaktywny i opisany „Już w tej książce”. Odznaczenie nic nie zdejmuje (R4).
6. **Rezygnacja.** „Dodaj” bez nowego zaznaczenia jest nieaktywny. „Anuluj”, Escape albo klik poza oknem zamyka je bez zmian, o ile zapis nie trwa (R5).
7. **Dopisanie.** *When* „Dodaj” się uda, *Then* wariant jest na końcu każdej nowo wybranej książki, okno się zamyka, administrator zostaje na przepisie, widać „Dodano do książki”, a kolejność, publikacja, promocja i okładka zostają (R5).
8. **Odrzucenie zestawu.** *When* wariant wypadł z publikacji, został usunięty, książka zniknęła albo jest już w którejś z nowo wybranych, *Then* nie dopisuje się nic i okno zostaje z dłuższym komunikatem z R5. Inny błąd zostawia okno z krótszym komunikatem.
9. **Jeden wariant.** Po udanym zapisie w spisie jest tylko otwarty wariant. Pozostałe warianty potrawy zostają poza spisem. Prywatny, współdzielony i usunięty nie dają się dodać. Zmiana wariantu przy otwartym oknie zamyka je bez zapisu (R6).
10. **Dostęp.** Osoba bez roli `admin` nie wykonuje zapisu. RLS odmawia kontu użytkownika. Strona książki, okno „Dodaj przepisy” i potwierdzenie „Usuń z książki” zostają jak dotychczas (R4, R7, R8).
11. **Układ.** Klawiatura, czytnik, ikona na stronie własnej i zwinięcie do ikony poniżej 960 px na stronie publicznej są według R2 i R9.

---

## Przypadki brzegowe

- Książka z tym wariantem i nowo zaznaczona książka: „Dodaj” dopisuje tylko do nowo zaznaczonej. Wiersz „Już w tej książce” zostaje.
- Wszystkie widoczne książki mają już ten wariant: „Dodaj” zostaje nieaktywny.
- Filtr ukrywa wiersz, a nowe zaznaczenie zostaje i liczy się do „Dodaj”. Sam napis „Szkic” albo „Opublikowana” listy nie zawęża. „Zupy” znajduje „zupy”.
- Dwa równoległe zapisy tego wariantu do tej samej książki: drugi nie dopisuje nic (R5). Szkic i książka opublikowana dostają wariant tak samo; flagi i okładka zostają.
- Wygasła sesja nie zapisuje i pokazuje „Sesja wygasła. Zaloguj się ponownie.”
- Łącze ze spisu, lista przepisów w panelu i wyszukiwanie otwierają ten sam publiczny widok szczegółów. Przycisk na karcie listy przepisów się nie pojawia.

---

## Decyzje i założenia

### Decyzje użytkownika

Runda pytań zakończyła się bez pytań. Odpowiedzi użytkownika brak.

### Założenia (przyjęte przy zapisie)

1. Przycisk „Dodaj do książki” widzi tylko administrator. Gość, zwykły użytkownik i premium go nie mają, a zapis spoza roli administratora jest odrzucany tak jak pozostałe operacje na książkach.
2. Przycisk jest na obu widokach szczegółów, na których administrator może otworzyć przepis: na stronie publicznej (przeglądanie, wyszukiwanie, lista przepisów w panelu, link ze spisu książki) oraz na stronie własnego przepisu z „Moich przepisów”. Na stronie własnej widać go tylko wtedy, gdy otwarty wariant jest publiczny. Prywatny i współdzielony zostają bez przycisku.
3. Do książek trafia wyłącznie otwarty wariant. Pozostałe warianty tej samej potrawy nie dopisują się same. Przepis niepubliczny albo usunięty nie daje się dodać.
4. Okno pokazuje od razu wszystkie utworzone książki, opublikowane i szkice, od najnowszej, bez stronicowania. Wiersz to tytuł i stan „Opublikowana” albo „Szkic”. Filtrowanie jest po tytule, na stronie, bez rozróżniania wielkości liter. Pusty wynik filtra: „Brak książek o tym tytule.” Brak książek w ogóle: komunikat, bez tworzenia książki w tym oknie.
5. Książka, która już zawiera ten wariant, jest zaznaczona, nieaktywna i opisana „Już w tej książce”. Odznaczenie jej nic nie zdejmuje. Zdejmowanie zostaje na stronie książki, z dotychczasowym potwierdzeniem.
6. Zapis jest osobnym przyciskiem „Dodaj”, nie w chwili zaznaczenia. Bez nowego zaznaczenia jest nieaktywny. Wariant dopisuje się na końcu każdej nowo wybranej książki. Dotychczasowa kolejność, publikacja, promocja i okładka zostają.
7. Albo dopisuje się do wszystkich nowo wybranych książek, albo do żadnej. Gdy w międzyczasie wariant wypadł z publikacji, został usunięty, książka zniknęła albo wariant jest już w którejś z nich, okno zostaje i nic się nie zapisuje. Sukces zamyka okno, zostawia administratora na przepisie i pokazuje krótkie potwierdzenie.
8. Gdy w pasku akcji brakuje miejsca, przycisk zostaje samą ikoną z nazwą „Dodaj do książki”. Na stronie własnego przepisu, gdzie akcje są już ikonami, od razu jest ikoną.
9. Poza zakresem: tworzenie, edycja i usuwanie książki, zmiana kolejności, okładka, zdejmowanie wariantu z tego okna, dopisywanie wszystkich wariantów naraz oraz publiczny spis książek dla czytelnika.

### Doprecyzowania (nie zmieniają sensu założeń 1–9)

10. Brak miejsca w pasku to szerokość poniżej 960 px. Na publicznej stronie autora akcje są już ikonami, więc przycisk od razu jest ikoną. Ikona to `menu_book`. Przycisk stoi za dodawaniem do kolekcji i planu.
11. Brak książek: „Nie ma jeszcze żadnej książki.” Potwierdzenie sukcesu: „Dodano do książki”. Treści pozostałych komunikatów są w R3 i R5. Kolejność listy jest jak w panelu. Filtr obcina brzegi i uwzględnia polskie znaki. Ukryte filtrem nowe zaznaczenie zostaje. Okno dotyczy wariantu z chwili otwarcia.

### Otwarte kwestie

Brak.

---

## Miernik sukcesu

Administrator dopisuje otwarty publiczny wariant do jednej lub wielu książek ze szczegółów przepisu i zostaje na tym przepisie. Osoba bez roli `admin` przycisku nie ma, a zapis spoza tej roli nie zmienia spisu. Nieudany zestaw nie zostawia częściowego dopisania. Strona książki, zdjęcie wariantu i publiczny spis zostają jak dotychczas.

---

## Definition of Done

- Scenariusze 1–11, szeroki ekran i poniżej 960 px.
- Zapis tylko dla roli `admin` z JWT, na backendzie usługowym. RLS zamyka konto użytkownika. Ewentualne `security definer`: `revoke`/`grant` i kontrola uprawnień.
- Vitest i `deno test` pokrywają scenariusze 1–11, w tym odmowę bez roli i RLS. Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna tych samych ścieżek. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`. `project-summary.md` dostaje jeden wiersz PS-141 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
