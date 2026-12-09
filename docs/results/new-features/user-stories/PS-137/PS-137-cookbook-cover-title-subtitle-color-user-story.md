# PS-137: Kolor tytułu książki kucharskiej

## Opis

Jako **administrator** (rola `admin`),
chcę **ustawić krótki podtytuł i wspólny kolor tytułu oraz podtytułu na okładce**,
aby **karta książki na stronie spisu w panelu była czytelna**.

Zgłoszenie: karta ma zdjęcie okładkowe, tytuł dużymi literami i pod spodem podtytuł małymi literami. Kolor tytułu i podtytułu ustawia się na liście przepisów. W nagłówku widać większą kartę z nałożonym tytułem i podtytułem.

---

## Kontekst

- PS-130–132: `/admin/cookbooks` (tabela) i `/admin/cookbooks/:id` tylko dla administratora, funkcja `admin` (`service_role`), RLS `cookbooks` bez polityk dla konta, guard `adminRoleMatchGuard`. Okno „Nowa książka” / „Edytuj książkę”: „Tytuł” (1–100), „Opis (opcjonalny)” (do 500), flagi, „Zapisz”. Unikalność dotyczy tytułu. Pusty spis: „Ta książka nie ma jeszcze przepisów.” Brak książki: „Nie znaleziono książki.”
- PS-134: potwierdzenie usunięcia używa tytułu z formularza. PS-136: okładka (`cover_image_path`) to miniatura 64×64 w nagłówku, poniżej 960 px nad tytułem; brak okładki bez ramki; błąd pliku to ikona `restaurant_menu`. Akcje okładki zostają przy wierszu. `AdminCookbookDto` nie ma podtytułu ani koloru. Miniatury spisu 48×48 (PS-133) zostają. Publicznej strony książki nie ma.

---

## Zakres

### W zakresie

Na `/admin/cookbooks/:id`: próbnik jednego koloru nad listą przepisów oraz, gdy jest okładka albo jej plik się nie wczyta, karta 3:4 z tytułem i podtytułem. W oknie nowej i edytowanej książki opcjonalne pole „Podtytuł”. Zapis koloru i podtytułu przy książce. Testy jednostkowe.

### Poza zakresem

Publiczna strona książki, okładka, kolor i podtytuł na liście książek, próbnik w oknie tworzenia i edycji, paleta próbek, przezroczystość, przyciemnienie zdjęcia, cień liter, zmiana akcji okładki i miniaturek spisu, zapis wielkich liter w tytule, zmiana karty przeglądarki. Testy E2E.

### Zależności

PS-130 (okno, lista, dostęp), PS-131 (strona spisu), PS-132 (flaga nie czyści nowych pól), PS-134 (edycja i potwierdzenie usunięcia w pisowni z formularza), PS-136 (plik okładki; miniatura 64×64 ustępuje karcie, gdy okładka jest). Zapis przez funkcję `admin`. Kontrakt w `shared/contracts/types.ts`; ścieżki HTTP ustala plan.

---

## Reguły

- **R1. Kto i gdzie.** Administrator na `/admin/cookbooks/:id`, ten sam `canMatch` co `/admin`. Gość, użytkownik i premium nie wchodzą. Próbnik „Kolor tytułu i podtytułu” stoi nad listą po wczytaniu, także przy pustym spisie. W oknie książki i na liście go nie ma. Lista zostaje tabelą bez okładki, koloru i kolumny podtytułu. Publicznej strony nie dodajemy.
- **R2. Kolor.** Jeden kolor tytułu i podtytułu: `#` i sześć cyfr szesnastkowych, bez przezroczystości i palety. Domyślnie `#FFFFFF`. Zapis po zatwierdzeniu, bez osobnego przycisku; w trakcie próbnik nieaktywny, drugie zatwierdzenie nic nie wysyła. Błąd i inna wartość: poprzedni kolor oraz „Nie udało się zapisać koloru.” Sukces: próbnik i widoczna karta pokazują nowy kolor. Dwóch administratorów: ostatni udany zapis. Kolor nie zmienia tytułu, opisu, podtytułu, flag, pliku okładki ani kolejności. Wygasła sesja zostawia poprzedni kolor i wraca na tę książkę po zalogowaniu.
- **R3. Karta.** Przy okładce miniatura 64×64 ustępuje karcie 3:4, szerokość ok. 240–280 px. Napisy na dole, wyśrodkowane, w wybranym kolorze, z niewielkim marginesem i odstępem, bez przyciemnienia i cienia. Tytuł ok. 1,25–1,5 rem, pogrubiony, wygląd wielkich liter; podtytuł ok. 0,875–1 rem, zwykła grubość, pisownia z formularza. Krok ustala plan widoku. Tytuł do trzech linii, podtytuł do dwóch, także ciąg bez spacji. Brak podtytułu: sam tytuł, bez pustej linii. Poniżej 960 px karta nad resztą nagłówka.
- **R4. Nagłówek.** Tytuł na karcie jest jedynym nagłówkiem. Treść dla czytnika i nazwa strony zostają w pisowni z formularza. Obok karty: flagi, akapit opisu, „Dodaj przepisy do książki”. Na zdjęciu jest podtytuł; opis zostaje obok. Bez okładki nagłówek jak dziś, w pisowni z formularza, bez ramki; kolor można zapisać. Błąd pliku: ta sama duża karta, dekoracyjna ikona `restaurant_menu` i napisy w wybranym kolorze. Nagłówkiem jest tekst tytułu. Pole tytułu, tabela, potwierdzenie usunięcia i unikalność zostają w pisowni z formularza.
- **R5. Podtytuł w oknie.** Między „Tytuł” a „Opis (opcjonalny)”: jednoliniowe „Podtytuł (opcjonalny)”, do 150 znaków po obcięciu brzegów. Podpowiedź: „Tekst pojawia się na okładce pod tytułem.” Ten sam „Zapisz”. Sam biały znak = pusty podtytuł. Ponad 150: „Podtytuł może mieć najwyżej 150 znaków.” Konflikt tytułu: „Książka o tym tytule już istnieje.” Inny błąd: „Nie udało się zapisać książki.” Podtytuł nie rozróżnia tytułów. Istniejące książki mają pusty podtytuł.
- **R6. Podtytuł na stronie.** Widać go na karcie zdjęcia i karcie błędu pliku, gdy jest zapisany. Bez okładki zostaje w danych i w oknie, nie w nagłówku. Lista i szczegóły zwracają podtytuł, żeby edycja go nie gubiła. Po zapisie w oknie spis pokazuje go po wczytaniu. Zapis okna nie zmienia koloru ani pliku. Zapis koloru nie zmienia podtytułu. Flaga na liście nie czyści żadnego z nich.
- **R7. Stany.** Próbnik jest dopiero po wczytaniu. „Nie znaleziono książki.” i „Nie udało się wczytać książki.” zostają jak dziś. „Ładowanie książki...” nie pokazuje próbnika. Anulowanie próbnika zostawia kolor. Karta przeglądarki zostaje „PychaŚwiatowa”. Podtytuł nie wchodzi w treść nagłówka.

---

## Scenariusze

1. **Karta.** *Given* okładka, tytuł „Zupy domowe”, podtytuł „Na jesień” i kolor `#FFFFFF`, *When* administrator otwiera spis, *Then* karta 3:4 (ok. 240–280 px) ma na dole wygląd „ZUPY DOMOWE” i mniejszy „Na jesień”, treść nagłówka to „Zupy domowe”, a obok są flagi, opis i „Dodaj przepisy do książki”; poniżej 960 px karta jest nad resztą (R3, R4).
2. **Próbnik.** *Given* książka wczytana, także z pustym spisem, *When* administrator zatwierdza kolor, *Then* zapis idzie bez osobnego przycisku, próbnik w trakcie jest nieaktywny, widoczna karta pokazuje nowy kolor, a tytuł, opis, podtytuł, flagi, plik i kolejność zostają. W oknie i na liście próbnika nie ma (R1, R2).
3. **Błąd koloru.** Nieudany zapis i wartość inna niż `#` z sześcioma cyframi zostawiają poprzedni kolor i „Nie udało się zapisać koloru.” Drugie zatwierdzenie w trakcie nic nie wysyła. Zostaje ostatni udany zapis. Wygasła sesja wraca na tę książkę po zalogowaniu (R2).
4. **Brak okładki.** Nagłówek jak dziś, w pisowni z formularza, bez ramki i bez podtytułu w nagłówku. Zapisany kolor i podtytuł wchodzą na kartę po ustawieniu okładki (R4, R6).
5. **Błąd pliku.** Duża karta ma dekoracyjną ikonę `restaurant_menu` oraz tytuł i zapisany podtytuł w wybranym kolorze. Nagłówkiem jest tekst tytułu (R4).
6. **Długość.** Tytuł urywa się po trzech liniach, podtytuł po dwóch, także bez spacji. Pusty podtytuł nie zostawia linii (R3).
7. **Pole.** W obu oknach, między tytułem a opisem, jest „Podtytuł (opcjonalny)” z podpowiedzią o okładce. „Zapisz” obcina brzegi; sam biały znak czyści podtytuł; ponad 150 znaków pokazuje „Podtytuł może mieć najwyżej 150 znaków.” i nie zapisuje. Konflikt tytułu i inny błąd mają dotychczasowe komunikaty. Inny podtytuł nie pozwala powtórzyć tytułu (R5).
8. **Dane.** Po wczytaniu spisu karta z okładką pokazuje podtytuł z okna, a opis zostaje obok. Lista nie ma kolumny, edycja pokazuje zapisany tekst. Zapis okna, zapis koloru i flaga nie kasują pozostałych pól (R6).
9. **Pisownia.** Pole tytułu, tabela, „Czy na pewno chcesz usunąć książkę „{tytuł}”?” i unikalność zostają w pisowni z formularza. Wielkie litery są wyglądem karty okładki i karty błędu pliku. Bez okładki nagłówek zostaje w pisowni z formularza (R4).
10. **Dostęp.** Gość, użytkownik i premium nie wchodzą. Brak książki i błąd wczytania nie pokazują próbnika. Nowe i istniejące książki startują z pustym podtytułem i `#FFFFFF`. Akcje okładki i miniatury spisu zostają (R1, R5, R7).

---

## Przypadki brzegowe

- Anulowanie próbnika zostawia kolor. „Ładowanie książki...” nie pokazuje próbnika. Bez okładki nowy kolor widać w próbniku, a na karcie dopiero gdy okładka jest albo jej plik się nie wczyta.
- Karta przeglądarki zostaje „PychaŚwiatowa”. Podtytuł nie wchodzi w treść nagłówka. Opis na liście zostaje w swojej kolumnie.

---

## Decyzje i założenia

### Odpowiedzi użytkownika

1. Podtytuł to nowe, opcjonalne pole „Podtytuł” do 150 znaków w oknie nowej i edytowanej książki. Na zdjęciu tylko ten tekst. Opis zostaje akapitem obok karty. Istniejące książki mają pusty podtytuł.
2. Tytuł na karcie jest większy i zapisany wielkimi literami. Podtytuł jest mniejszy, w pisowni z formularza.

Runda 2: brak pytań.

### Założenia

1. Zakres to strona spisu jednej książki w panelu administratora. Próbnik stoi nad listą przepisów, także przy pustym spisie, po wczytaniu książki. Podgląd karty jest w nagłówku.
2. Jeden wspólny kolor tytułu i podtytułu, `#RRGGBB`, bez przezroczystości i palety. Domyślnie `#FFFFFF` dla nowych i istniejących.
3. Zapis koloru po zatwierdzeniu w próbniku, bez osobnego przycisku. Przy zapisie próbnik jest nieaktywny. Błąd: poprzedni kolor i „Nie udało się zapisać koloru.” Sukces: karta pokazuje nowy kolor. Dwóch administratorów: ostatni udany zapis.
4. Gdy jest okładka, miniatura 64×64 ustępuje karcie 3:4 o szerokości ok. 240–280 px. Tytuł i podtytuł na dole, wyśrodkowane, w wybranym kolorze. Bez przyciemnienia zdjęcia i bez cienia liter.
5. Tytuł namalowany na karcie jest nagłówkiem strony. Obok karty: flagi publikacji i promocji, akapit opisu, „Dodaj przepisy do książki”. Poniżej 960 px karta nad resztą nagłówka.
6. Brak okładki: nagłówek jak dziś, bez pustej ramki; kolor można zapisać. Błąd wczytania pliku: duża karta z ikoną menu i napisem w wybranym kolorze.
7. Długi tytuł urywa się po trzech liniach, podtytuł po dwóch. Brak podtytułu: sam tytuł.
8. Lista książek zostaje tabelą bez okładki i koloru. Kolor jest pamiętany przy książce. Publicznej strony książki ta historyjka nie dodaje.
9. Zmiana koloru nie rusza tytułu, opisu, flag, pliku okładki ani kolejności przepisów. Ustawia administrator. Gość, zwykły użytkownik i premium strony nie otwierają.
10. Próbnika koloru nie ma w oknie tworzenia ani edycji książki.
11. Wielkie litery tytułu są wyglądem napisu na karcie. Zapisany tytuł zostaje w pisowni z formularza (pole tytułu, tabela, potwierdzenie usunięcia, unikalność tytułu).
12. Gdy jest okładka albo plik się nie wczyta, jedynym tytułem w nagłówku jest napis na karcie (większa czcionka, wielkie litery). Tekst nagłówka dla czytnika i nazwa strony zostają w pisowni z formularza. Obok karty nie ma drugiego tytułu.
13. Gdy okładki nie ma, nagłówek zostaje dotychczasowym tekstem w pisowni z formularza.
14. Podtytuł na karcie jest mniejszy, w pisowni z formularza, w tym samym kolorze. Tytuł pogrubiony, podtytuł zwykłą grubością. Tytuł ok. 1,25–1,5 rem, podtytuł ok. 0,875–1 rem. Dokładny krok ustala plan widoku.
15. Napisy przy dolnej krawędzi, wyśrodkowane, z niewielkim marginesem i odstępem. Długi ciąg bez spacji urywa się w limicie linii. Brak podtytułu nie zostawia pustej linii.
16. Ikona menu na karcie błędu jest dekoracyjna. Nagłówkiem jest tekst tytułu.
17. W oknie nowej i edytowanej książki, między „Tytuł” a „Opis (opcjonalny)”, jednoliniowe „Podtytuł (opcjonalny)” do 150 znaków. Podpowiedź: tekst pojawia się na okładce pod tytułem.
18. Zapis tym samym „Zapisz”. Spacje na brzegach obcinane. Sam biały znak = pusty podtytuł. Ponad 150: „Podtytuł może mieć najwyżej 150 znaków.” Konflikt tytułu: „Książka o tym tytule już istnieje.” Inny błąd: „Nie udało się zapisać książki.”
19. Podtytuł nie rozróżnia książek o tym samym tytule.
20. Na zdjęciu tylko ten krótki tekst. Opis zostaje akapitem obok karty. Bez okładki podtytuł nie pojawia się w nagłówku spisu; zostaje w danych i w oknie. Na karcie błędu wczytania podtytuł jest pod tytułem, jeśli zapisany.
21. Lista książek bez kolumny podtytułu. Dane książki na liście i w szczegółach zawierają podtytuł, żeby edycja go nie gubiła. Po zapisie w oknie spis pokazuje nowy podtytuł po wczytaniu książki.
22. Zapis w oknie nie zmienia koloru ani pliku okładki. Zapis koloru nie zmienia podtytułu. Przełączenie flagi na liście nie czyści podtytułu ani koloru.

### Doprecyzowania

23. Etykieta próbnika: „Kolor tytułu i podtytułu”. Podpowiedź pola brzmi: „Tekst pojawia się na okładce pod tytułem.” Długość podtytułu liczy się po obcięciu brzegów.
24. Karta przeglądarki zostaje „PychaŚwiatowa”. Bez okładki sukces koloru widać w próbniku; napisy na karcie używają go, gdy karta jest widoczna.

### Otwarte kwestie

Brak.

---

## Definition of Done

- Scenariusze 1–10 mają testy Vitest strony spisu (karta, pisownia nagłówka, próbnik, pusty spis, błąd koloru, brak okładki, błąd pliku, urwanie linii) oraz okna książki (pole, 150 znaków, komunikaty). `deno test` funkcji `admin` obejmuje podtytuł, kolor `#RRGGBB`, domyślne `#FFFFFF` i pusty podtytuł, odrzucenie innej wartości oraz to, że zapis okna, zapis koloru i flaga nie kasują pozostałych pól. Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji przechodzą bez nowych błędów.
- Weryfikacja w przeglądarce na `/admin/cookbooks/:id` jako administrator obejmuje scenariusze 1–8, listę książek bez nowych kolumn oraz odmowę dla gościa. Układ poniżej 960 px: szerokość 375. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-09 | plany | Zapisano plan implementacji API i widoków | Przygotowanie implementacji PS-137 |
