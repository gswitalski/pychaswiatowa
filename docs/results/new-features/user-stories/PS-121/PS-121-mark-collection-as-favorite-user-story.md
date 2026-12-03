# PS-121: Oznaczenie kolekcji jako ulubionej

## Opis

Jako **użytkownik, który może tworzyć własne kolekcje przepisów**,
chcę **oznaczyć dowolną własną kolekcję jako ulubioną i zdjąć to oznaczenie**,
aby **mieć trwały wybór na koncie, z którego później skorzysta strona główna**.

## Kontekst

Lista „Moje kolekcje” (`/collections`) pokazuje nazwę, opcjonalny opis oraz akcje „Edytuj” i „Usuń”. Nazwa otwiera szczegóły (`/collections/:id`). Nagłówek szczegółów pokazuje ikonę, nazwę i opis. Formularz tworzenia i edycji ma nazwę (1–100 znaków) i opcjonalny opis. Obie strony są za bramką uzupełnionego profilu.

Lista po nazwie jest alfabetyczna. Pasek boczny buduje drzewo Kolekcje → kolekcja → przepisy z tej samej listy ułożonej po nazwie. Dolny pasek poniżej 960 px ma pozycje Odkrywaj, Moja Pycha i Zakupy.

Wyszukiwarka dopasowuje własne kolekcje po fragmencie nazwy i otwiera szczegóły. Okno „Dodaj do kolekcji” ma pole „Szukaj kolekcji”, checkboxy i tworzenie kolekcji; zawęża listę po nazwie.

Otwarcie cudzej albo nieistniejącej kolekcji kończy się komunikatem „Nie znaleziono kolekcji. Być może została usunięta.” Serwer przy odczycie i zapisie kolekcji sprawdza właściciela. Reguły dostępu na tabeli kolekcji pozostają wyłączone.

Ulubiony przepis (PS-95) to osobna flaga na przepisie: serduszko zmienia się od razu, błąd cofa stan i pokazuje „Nie udało się zapisać. Spróbuj ponownie.”, a wygasła sesja pokazuje „Sesja wygasła. Zaloguj się ponownie.” i prowadzi do logowania z powrotem na bieżący adres. Kolekcja nie ma dziś cechy „ulubiona”. Karty przepisów w szczegółach kolekcji dalej używają tego serduszka.

## Zakres

1. Trwałe oznaczenie „ulubiona” na własnej kolekcji, w obie strony, bez limitu liczby takich kolekcji.
2. Natychmiastowy przełącznik na liście „Moje kolekcje” i w nagłówku szczegółów kolekcji.
3. Odczyt tego stanu na tych dwóch ekranach po zapisie, odświeżeniu i ponownym wejściu.
4. Testy jednostkowe zmienianego UI i zapisu.

## Poza zakresem

- Wyświetlanie ulubionych kolekcji na stronie głównej. Który ekran jest stroną główną, rozstrzyga historyjka wyświetlania.
- Czy ta późniejsza historyjka pokaże wszystkie ulubione, czy tylko część. Zapis w PS-121 jest bez limitu.
- Filtr „tylko ulubione” na liście kolekcji.
- Wyróżnienie ulubionej miejscem na liście albo w pasku.
- Przełącznik i ikona ulubionej w formularzu, pasku bocznym, wyszukiwarce i oknie „Dodaj do kolekcji”.
- Nowa pozycja dolnego paska.
- Zmiana reguł dostępu na tabeli kolekcji.
- Oznaczanie cudzych kolekcji i osobny ekran w panelu administratora.

## Zależności

Istniejące kolekcje własne (lista, szczegóły, tworzenie, edycja, usuwanie). Wzorzec reakcji na błąd i sesję: ulubiony przepis (PS-95). Historyjka strony głównej ma tylko odczytać gotowy zapis.

## Reguły

- **R1. Cecha kolekcji.** Ulubiona jest cechą kolekcji właściciela i jest zapisana na koncie. Wiele kolekcji może być ulubionych naraz, bez limitu. Oznaczenie jednej nie zdejmuje oznaczenia z pozostałych. Pusta kolekcja też może być ulubiona.
- **R2. Stan początkowy i życie kolekcji.** Nowa kolekcja powstaje jako nieulubiona. Istniejące kolekcje startują jako nieulubione. Zmiana nazwy lub opisu nie rusza oznaczenia. Usunięcie kolekcji usuwa oznaczenie razem z nią. Przepisy z usuwanej kolekcji zostają, tak jak dziś.
- **R3. Przełącznik.** Działa w obie strony, bez dodatkowego potwierdzenia. Ekran zmienia stan od razu. Powtórne ustawienie tego samego stanu nic nie zmienia. Drugie kliknięcie w trakcie zapisu jest pomijane i nie wysyła drugiego zapisu.
- **R4. Kto.** Oznaczać może każdy zalogowany użytkownik z uzupełnionym profilem, który ma własne kolekcje: Free, Premium i administrator. Oznaczenie dotyczy wyłącznie kolekcji właściciela. Gość kolekcji nie ma. Cudza albo nieistniejąca kolekcja kończy się tym samym „nie znaleziono”, co dziś przy otwarciu cudzej kolekcji.
- **R5. Błąd i sesja.** Błąd zapisu przywraca poprzedni stan i pokazuje komunikat tak jak przy ulubionym przepisie. Wygasła sesja prowadzi do ponownego logowania. Oznaczenie nie zostaje zapisane.
- **R6. Miejsca bez akcji.** Formularz tworzenia i edycji zostaje przy nazwie i opisie. Wyszukiwarka oraz okno „Dodaj do kolekcji” nie dostają ani przełącznika, ani ikony ulubionej. Pasek boczny zostaje bez tej akcji. Dolny pasek nawigacji na wąskim ekranie nie dostaje nowej pozycji. Przełącznik poniżej 960 px jest ten sam co na szerokim ekranie.
- **R7. Kolejność.** Kolejność listy „Moje kolekcje” i drzewa w pasku zostaje alfabetyczna po nazwie. Ulubiona kolekcja różni się stanem przełącznika. Szukanie po nazwie działa jak dziś.
- **R8. Trwałość i dostęp.** Zapis ma być trwały, żeby późniejsza historyjka mogła go odczytać bez przebudowy oznaczenia. Reguły dostępu na tabeli kolekcji pozostają wyłączone, jak dziś. Właściciela sprawdza serwer przy odczycie i zapisie. Ta historyjka tego nie zmienia.
- **R9. Osobno od przepisu.** Oznaczenie kolekcji nie zmienia flagi „Ulubiony” przepisu. Serduszko przepisu nie zmienia oznaczenia kolekcji.

## Kryteria akceptacji

1. **Przełącznik na liście.** *Given* właściciel jest na „Moje kolekcje” i własna kolekcja nie jest ulubiona, *When* włącza przełącznik, *Then* stan zmienia się od razu na włączony, zapis idzie bez potwierdzenia i po udanym zapisie zostaje włączony. *When* przy włączonym stanie wyłącza przełącznik, *Then* stan od razu gaśnie i po udanym zapisie zostaje wyłączony. Kliknięcie przełącznika zostawia użytkownika na liście. Nazwa nadal otwiera szczegóły. „Edytuj” i „Usuń” działają jak dziś. Przełącznik ma nazwę „Ulubiona”, `aria-pressed` zgodne ze stanem i da się go użyć z klawiatury.
2. **Nagłówek szczegółów.** *Given* właściciel otwiera własną kolekcję, także pustą, *When* używa przełącznika w nagłówku, *Then* zapis działa w obie strony jak na liście. Po powrocie na listę ta kolekcja ma ten sam stan. Przepisy w kolekcji zostają.
3. **Wiele naraz.** *Given* właściciel ma co najmniej dwie kolekcje, *When* oznacza obie jako ulubione, *Then* obie zostają ulubione. Wyłączenie jednej zostawia drugą bez zmian. Brak limitu liczby ulubionych.
4. **Nowa kolekcja i edycja.** *Given* właściciel tworzy kolekcję, *When* zapisuje formularz z nazwą i opisem, *Then* kolekcja jest nieulubiona, a formularz nie ma przełącznika. *Given* kolekcja jest ulubiona, *When* właściciel zmienia nazwę albo opis, *Then* oznaczenie zostaje, a formularz dalej ma tylko nazwę i opis.
5. **Usunięcie.** *Given* kolekcja jest ulubiona, *When* właściciel potwierdza usunięcie tak jak dziś, *Then* kolekcja znika z listy i z paska, a oznaczenie znika razem z nią. Przepisy pozostają.
6. **Kolejność i szukanie.** *Given* na liście i w pasku są kolekcje ulubione i nieulubione, *When* właściciel je przegląda, *Then* kolejność zostaje alfabetyczna po nazwie, a ulubiona różni się tylko stanem przełącznika. W pasku nie ma przełącznika ani ikony ulubionej. *When* szuka po nazwie w wyszukiwarce albo w oknie „Dodaj do kolekcji”, *Then* trafia w te same kolekcje co dziś i nie widzi tam przełącznika ani ikony ulubionej.
7. **Ekrany bez akcji.** *Given* właściciel otwiera formularz tworzenia, formularz edycji, pasek, wyszukiwarkę, okno „Dodaj do kolekcji” albo dolny pasek, *When* szuka sposobu oznaczenia kolekcji, *Then* tej akcji tam nie ma. Dolny pasek zostaje przy Odkrywaj, Moja Pycha i Zakupy. Poniżej 960 px lista i nagłówek mają ten sam przełącznik co na szerokim ekranie.
8. **Błąd zapisu.** *Given* zapis oznaczenia się nie udaje, *When* właściciel przełącza stan, *Then* przełącznik wraca do poprzedniego stanu i pojawia się ten sam komunikat co przy nieudanym zapisie ulubionego przepisu. Drugie kliknięcie w trakcie zapisu nic nie zmienia i nie wysyła drugiego zapisu.
9. **Wygasła sesja.** *Given* sesja wygasła, *When* właściciel przełącza stan, *Then* stan wraca do poprzedniego, oznaczenie nie zostaje zapisane, a aplikacja prowadzi do ponownego logowania tak jak przy ulubionym przepisie.
10. **Cudza albo nieistniejąca.** *Given* kolekcja należy do kogoś innego albo nie istnieje, *When* użytkownik otwiera ją albo próbuje zapisać oznaczenie, *Then* dostaje to samo „Nie znaleziono kolekcji. Być może została usunięta.”, co dziś przy otwarciu cudzej kolekcji. Jego własne oznaczenia zostają bez zmian. Administrator nie oznacza cudzej kolekcji.
11. **Kto oznacza.** *Given* użytkownik Free, Premium albo administrator z uzupełnionym profilem ma własną kolekcję, *When* otwiera listę albo szczegóły, *Then* widzi przełącznik i może go zapisać. Gość kolekcji nie ma i przełącznika nie widzi.
12. **Trwałość bez strony głównej.** *Given* właściciel oznaczył kolekcję, *When* odświeża stronę albo wchodzi ponownie, *Then* lista i nagłówek pokazują zapisany stan. Landing, dashboard i Odkrywaj nie dostają sekcji ulubionych kolekcji.
13. **Ten sam stan jeszcze raz.** *Given* kolekcja jest już w stanie, który użytkownik ustawia ponownie, *When* zapis się kończy, *Then* oznaczenie, nazwa, opis i przynależność przepisów zostają takie same.
14. **Osobno od przepisu.** *Given* w ulubionej kolekcji jest przepis z własnym serduszkiem, *When* właściciel zmienia oznaczenie kolekcji albo serduszko przepisu, *Then* zmienia się tylko to, co przełączył.

## Przypadki brzegowe

- Po usunięciu kolekcji nowa kolekcja o tej samej nazwie startuje jako nieulubiona.
- Wartość inna niż włączona albo wyłączona nie zmienia oznaczenia.
- Dwie karty albo dwa urządzenia: zostaje ostatni zapis, bez osobnego komunikatu o konflikcie.
- Pusta lista, ładowanie listy i błąd wczytania kolekcji zostają jak dziś. Przełącznik pojawia się razem z wierszem albo nagłówkiem już wczytanej własnej kolekcji.
- Potwierdzenie usunięcia kolekcji zostaje jak dziś. Samo oznaczenie ulubionej potwierdzenia nie wymaga.
- Lista i nagłówek po zakończonym zapisie czytają stan z konta. Osobnej synchronizacji dwóch otwartych kart nie ma.

## Decyzje i założenia

1. Natychmiastowy przełącznik (włącza i wyłącza) jest na liście „Moje kolekcje” i w nagłówku szczegółów kolekcji. Zapis od razu, bez potwierdzenia. Przy błędzie stan wraca i pojawia się komunikat. Formularz tworzenia i edycji, pasek boczny, wyszukiwarka i okno „Dodaj do kolekcji” zostają bez tej akcji.
2. Kolejność zostaje alfabetyczna na liście i w pasku. Ulubiona kolekcja różni się stanem przełącznika. Wyróżnienie miejscem zostaje dla historyjki strony głównej. Szukanie po nazwie działa jak dziś.
3. Oznaczać może każdy zalogowany użytkownik z uzupełnionym profilem, który ma własne kolekcje: Free, Premium i administrator. Gość kolekcji nie ma. Oznaczenie dotyczy wyłącznie kolekcji właściciela. Cudza albo nieistniejąca kolekcja kończy się tym samym „nie znaleziono”, co dziś przy otwarciu cudzej kolekcji.
4. Ulubiona jest cechą kolekcji właściciela i jest zapisana na koncie. Wiele kolekcji może być ulubionych naraz, bez limitu. Oznaczenie jednej nie zdejmuje oznaczenia z pozostałych. Pusta kolekcja też może być ulubiona.
5. Przełącznik działa w obie strony i bez dodatkowego potwierdzenia. Powtórne ustawienie tego samego stanu nic nie zmienia. Nowa kolekcja powstaje jako nieulubiona. Istniejące kolekcje startują jako nieulubione. Zmiana nazwy lub opisu nie rusza oznaczenia. Usunięcie kolekcji usuwa oznaczenie razem z nią.
6. Formularz tworzenia i edycji zostaje przy nazwie i opisie. Wyszukiwarka oraz okno „Dodaj do kolekcji” nie dostają ani przełącznika, ani ikony ulubionej. Dolny pasek nawigacji na wąskim ekranie nie dostaje nowej pozycji; przełącznik jest ten sam co na szerokim ekranie.
7. Przy natychmiastowym zapisie ekran zmienia stan od razu. Błąd przywraca poprzedni stan i pokazuje komunikat, tak jak przy ulubionym przepisie. Wygasła sesja prowadzi do ponownego logowania. Drugie kliknięcie w trakcie zapisu jest pomijane.
8. Strona główna w tej historyjce nie pokazuje ulubionych kolekcji. Zapis ma być trwały, żeby późniejsza historyjka mogła je odczytać bez przebudowy oznaczenia.
9. Reguły dostępu na tabeli kolekcji pozostają wyłączone, jak dziś. Właściciela sprawdza serwer przy odczycie i zapisie. Ta historyjka tego nie zmienia.
10. Kolejność listy „Moje kolekcje” i drzewa w pasku zostaje alfabetyczna. Ulubiona różni się tylko stanem przełącznika.

### Wariant rekomendowany

11. Na liście przełącznik stoi przy akcjach „Edytuj” i „Usuń”. W nagłówku stoi przy nazwie. Ma podpis „Ulubiona”, podpowiedź „Oznacz jako ulubioną” albo „Usuń z ulubionych” oraz `aria-pressed`. Klawiatura działa jak przy serduszku przepisu. Wiersz, nazwa i pasek nie dostają drugiej ikony ani innego wyróżnienia.
12. Komunikat błędu zapisu to istniejące „Nie udało się zapisać. Spróbuj ponownie.”. Przy wygasłej sesji jest „Sesja wygasła. Zaloguj się ponownie.” i przejście do logowania z powrotem na bieżący adres, jak przy ulubionym przepisie.
13. Oznaczenie kolekcji i flaga „Ulubiony” przepisu są od siebie niezależne.
14. Wartość inna niż włączona albo wyłączona nie zmienia oznaczenia. Dwie karty albo dwa urządzenia zostawiają ostatni zapis, bez ekranu konfliktu.
15. Bramka uzupełnionego profilu na stronach kolekcji zostaje jak dziś. Serwer nie dostaje nowej kontroli profilu; dalej sprawdza zalogowanego właściciela.
16. Nowa kolekcja o nazwie usuniętej wcześniej startuje jako nieulubiona, bo każda nowa kolekcja tak startuje.

## Otwarte kwestie

- Który ekran jest „stroną główną” — historyjka wyświetlania.
- Czy późniejsza historyjka pokaże wszystkie ulubione, czy tylko część. Zapis bez limitu.
- Czy kiedyś na liście pojawi się filtr „tylko ulubione”. Poza PS-121.

## Definition of Done

- Scenariusze 1–14 mają testy jednostkowe Vitest (przełącznik na liście i w nagłówku, zapis w obie strony, powrót stanu przy błędzie, pominięcie drugiego kliknięcia, brak akcji w formularzu, pasku, wyszukiwarce i oknie „Dodaj do kolekcji”). Zapis i odczyt oznaczenia mają `deno test` tam, gdzie zmienia się funkcja kolekcji. Bez testów E2E.
- `ng lint` i `ng build` przechodzą. `deno lint` i `deno check` dla zmienianych funkcji bez nowych błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
