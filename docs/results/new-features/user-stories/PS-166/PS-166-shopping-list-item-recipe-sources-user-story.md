# PS-166: Tooltip elementu listy zakupów

Źródło: [PS-166 — „Tooltip elementu listy zakupó”](https://gswitalski.atlassian.net/browse/PS-166).

Slug: `shopping-list-item-recipe-sources`.

## Cel

Jako zalogowany użytkownik portalu chcę przy pozycji listy zakupów zobaczyć, z jakiej potrawy albo z jakich potraw pochodzi ten składnik, aby wiedzieć, skąd wzięła się ilość na liście i móc przejść do szczegółów przepisu.

## Zakres

W zakresie:

- Na stronie **Zakupy** (`/shopping`) pozycja pochodząca z przepisów pokazuje listę potraw źródłowych. Dotyczy to także składnika z jednej potrawy oraz pozycji oznaczonych jako posiadane.
- Przy każdej potrawie jest nazwa oraz, gdy ta potrawa ma ilość i jednostkę, ilość w formacie jak na liście, np. `Zupa pomidorowa — 1 łyżeczka`. Gdy przepis nie podał ilości, przy nazwie nie ma liczby.
- Nazwa dostępnego przepisu jest linkiem do szczegółów: `/explore/recipes/{id}-{slug}`, tak jak w „Moim planie”. Link otwiera dokładnie ten wariant, z którego pochodzi pozycja.
- Na komputerze lista pojawia się po najechaniu na nazwę składnika (albo ilość pod nią) i zostaje otwarta, dopóki kursor jest nad tym obszarem albo nad listą. Kliknięcie albo stuknięcie tego obszaru też otwiera listę i zostawia ją do kliknięcia poza nią.
- Na telefonie i tablecie lista otwiera się po stuknięciu nazwy albo ilości pod nią i zamyka po stuknięciu poza nią. Stuknięcie linku przechodzi do przepisu.
- Fokus klawiatury na obszarze nazwy otwiera tę samą listę, Escape ją zamyka, nazwy potraw są zwykłymi odnośnikami. Długa lista jest przewijalna.
- Nazwa składnika ma dyskretny sygnał, że da się sprawdzić źródło, bez nowej ikony w wierszu.
- Dane pochodzą z obecnego `GET /shopping-list`. Scalanie, oznaczanie „posiadane”, usuwanie i czyszczenie listy zostają bez zmian.

Poza zakresem:

- Zmiana wyglądu ilości na liście zakupów.
- Edycja pozycji z poziomu listy potraw.
- Pokazywanie źródeł w „Moim planie”.
- Pozycje dodane ręcznie: nie mają listy źródeł.
- Ukrywanie na liście pozycji, których przepisu nie da się już otworzyć.
- Nowa trasa, nowy ekran i zmiana reguł scalania.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- Trasa `/shopping` jest tylko dla zalogowanego z uzupełnioną nazwą użytkownika (`usernameCompleteMatchGuard`). Gość trafia na `/login?returnUrl=%2Fshopping`. Funkcja `shopping-list` czyta wyłącznie własne wiersze `shopping_list_items`.
- `GET /shopping-list` zwraca wiersze bez scalania. Wiersz z przepisu ma `recipe_id`, `recipe_name`, `variant_name`, `active_variant_count`, `name`, `amount` i `unit`. Wiersz ręczny ma `text` i nie ma przepisu.
- Widok scala tylko pozycje z przepisów: ta sama nazwa składnika, ta sama jednostka i ten sam stan „posiadane”. Suma pod nazwą pojawia się tylko wtedy, gdy każdy wiersz grupy ma ilość i jednostkę; zapis to `{suma} {jednostka}` bez odmiany. Pozycje ręczne nie są scalane.
- Dziś wiersz listy pokazuje nazwę składnika i ewentualną ilość. Nazwy przepisów źródłowych nie są widoczne. Checkbox „posiadane” i kosz są osobnymi akcjami. Istniejące podpowiedzi to zwykły `matTooltip` z samym tekstem; nie da się w nich kliknąć linku.
- „Mój plan” formatuje nazwę przez `formatRecipeVariantLabel`: przy co najmniej dwóch aktywnych wariantach `Nazwa · wariant`, w przeciwnym razie sama nazwa. Link planu to `/explore/recipes/{id}-{slug}`.
- Odczyt listy nie filtruje przepisów usuniętych ani już niedostępnych. PS-112 wymagało ukrycia takich pozycji; ta historyjka tego nie naprawia.

Zależności: działająca lista zakupów z planu (US-049) oraz etykieta wariantu z PS-112.

## Kryteria akceptacji (Given–When–Then)

1. **Jedna potrawa.** *Given* zalogowany użytkownik ma na `/shopping` pozycję z przepisu, która pochodzi z jednej potrawy, *When* otwiera listę źródeł tej pozycji, *Then* widzi jedną potrawę z nazwą. Gdy ta potrawa ma ilość i jednostkę, przy nazwie jest ilość w formacie listy, np. `Zupa pomidorowa — 1 łyżeczka`. Gdy ilości albo jednostki brakuje, przy nazwie nie ma liczby, zera ani samej jednostki.
2. **Scalenie z kilku potraw.** *Given* pozycja powstała ze scalenia tego samego składnika z kilku przepisów (ta sama nazwa, jednostka i stan „posiadane”), *When* użytkownik otwiera listę źródeł, *Then* widzi każdą potrawę źródłową raz, alfabetycznie po wyświetlanej nazwie (polskie sortowanie). Ilość przy potrawie jest niezależna od sumy na liście: nawet gdy pod składnikiem nie ma sumy, przy potrawie z ilością i jednostką liczba nadal jest widoczna.
3. **Link do przepisu.** *Given* przepis źródłowy da się otworzyć, *When* użytkownik wybiera jego nazwę na liście źródeł, *Then* przechodzi na `/explore/recipes/{id}-{slug}` dokładnie tego wariantu. Przy co najmniej dwóch aktywnych wariantach nazwa ma postać `Nazwa · wariant`; przy jednym aktywnym wariancie widać samą nazwę. Nazwa pochodzi z zapisu przy dodaniu do planu.
4. **Najechanie na komputerze.** *Given* urządzenie z kursorem, *When* użytkownik najeżdża na nazwę składnika albo ilość pod nią, *Then* lista potraw się pojawia i zostaje otwarta, dopóki kursor jest nad tym obszarem albo nad listą, tak aby dało się kliknąć link. Zejście kursora poza nazwę i poza listę zamyka ją. Checkbox „posiadane” i kosz listy nie otwierają.
5. **Kliknięcie na komputerze.** *Given* urządzenie z kursorem, *When* użytkownik klika albo stuka nazwę składnika albo ilość pod nią, *Then* lista potraw otwiera się i zostaje otwarta do kliknięcia poza nią, także bez trzymania kursora nad nazwą.
6. **Stuknięcie na telefonie i tablecie.** *Given* ekran dotykowy, *When* użytkownik stuka nazwę składnika albo ilość pod nią, *Then* lista potraw się otwiera. Stuknięcie linku przechodzi do przepisu. Stuknięcie poza listą zamyka ją i nie zmienia stanu „posiadane”.
7. **Wskaźnik, nie szerokość.** *Given* urządzenie z myszą i dotykiem, *When* użytkownik najeżdża albo stuka obszar nazwy, *Then* działają oba sposoby otwarcia. Próg 960 px zostaje progiem układu i nie decyduje o sposobie otwarcia listy.
8. **Pozycja posiadana i pozycja ręczna.** *Given* pozycja z przepisu jest oznaczona jako posiadana, *When* użytkownik otwiera źródła, *Then* lista potraw działa tak samo jak przy pozycji nieposiadanej. *Given* pozycja dodana ręcznie, *When* użytkownik najeżdża albo stuka jej tekst, *Then* listy potraw nie ma.
9. **Klawiatura i długa lista.** *Given* pozycja z przepisu, *When* fokus klawiatury wchodzi na obszar nazwy, *Then* otwiera się ta sama lista potraw. Escape ją zamyka. Nazwy dostępnych przepisów są zwykłymi odnośnikami, po których da się przejść klawiaturą. Gdy potraw jest dużo, listę można przewijać.
10. **Niedostępny przepis.** *Given* wiersz listy nadal wraca z `GET /shopping-list`, ale przepisu źródłowego nie da się już otworzyć (usunięty albo cudzy i już niepubliczny), *When* użytkownik otwiera listę źródeł, *Then* widzi zapisaną nazwę bez działającego linku. Pozycja zostaje na liście zakupów.
11. **Dwa wiersze z jednego przepisu.** *Given* jeden przepis wniósł ten sam składnik dwoma wierszami w tej samej grupie, *When* użytkownik otwiera listę źródeł, *Then* ta potrawa jest raz. Ilości są sumowane tylko wtedy, gdy oba wiersze mają ilość i jednostkę; w przeciwnym razie przy nazwie nie ma liczby.
12. **Bez zmiany listy.** *Given* użytkownik korzysta z listy potraw, *When* oznacza „posiadane”, usuwa pozycję albo czyści listę, *Then* te działania działają jak dotychczas. Otwarcie listy źródeł nie wysyła osobnego żądania poza obecnym odczytem listy i nie zmienia scalania. Gość na `/shopping` nadal trafia na logowanie. Stany ładowania, błędu i pustej listy zostają.

## Przypadki brzegowe

- Obszar otwarcia to nazwa składnika oraz ilość pod nią. Sam wiersz poza tym blokiem, checkbox i kosz listy potraw nie otwierają.
- Sposób otwarcia zależy od wskaźnika. Na urządzeniu hybrydowym najechanie i stuknięcie działają równolegle.
- Pozycja posiadana ma przekreśloną nazwę; dyskretny sygnał źródła zostaje, a lista potraw nadal się otwiera.
- Podczas oznaczania „posiadane” albo usuwania wiersz ma wyłączone wskaźniki; lista źródeł wtedy się nie otwiera, tak jak dziś nie działają pozostałe akcje wiersza.
- Ta sama potrawa nie powtarza się na liście źródeł. Dwa różne warianty tej samej rodziny to dwie potrawy, każda z własnym `recipe_id`.
- Ilość przy potrawie pojawia się tylko przy parze ilość i jednostka. Sama liczba albo sama jednostka zostawiają samą nazwę.
- Pusta lista zakupów, błąd odczytu i stan ładowania nie pokazują listy źródeł, bo nie ma pozycji.
- Zwykły `matTooltip` z samym tekstem nie spełnia wymagania linków; lista źródeł musi pozwolić kliknąć nazwę potrawy.
- Otwarcie szczegółów przepisu z listy źródeł podlega dotychczasowym zasadom dostępu do `/explore/recipes/{id}-{slug}`.

## Decyzje i założenia

Runda 1: `PYTANIA`. Runda 2: `BRAK_PYTAŃ`. Poniższe punkty łączą decyzje użytkownika i założenia z obu rund.

Decyzje użytkownika (runda 1):

1. Na komputerze lista potraw pojawia się po najechaniu na nazwę i zostaje otwarta, dopóki kursor jest nad nazwą albo nad listą. Na telefonie i tablecie lista otwiera się po stuknięciu nazwy i zamyka po stuknięciu poza nią.
2. Przy każdej potrawie jest nazwa jako link oraz ilość i jednostka z tej potrawy, np. `Zupa pomidorowa — 1 łyżeczka`. Gdy przepis nie podał ilości, przy nazwie nie ma liczby.

Założenia:

1. Aktorem jest zalogowany użytkownik na `/shopping` (zwykły, premium albo administrator). Gość trafia na logowanie. Lista pokazuje wyłącznie własne pozycje.
2. „Kompensacja” z opisu Jiry to dzisiejsze scalanie: ta sama nazwa składnika, ta sama jednostka i ten sam stan „posiadane”. Lista źródeł dotyczy tylko tej widocznej, scalonej pozycji.
3. Lista źródeł jest przy pozycjach z przepisów, także gdy składnik pochodzi z jednej potrawy. Pozycje ręczne nie mają listy źródeł.
4. Nazwa potrawy to zapisana przy dodaniu do planu nazwa przepisu; przy co najmniej dwóch aktywnych wariantach: `Nazwa · wariant`.
5. Ta sama potrawa jest na liście raz. Kolejność: alfabetycznie po wyświetlanej nazwie (polskie sortowanie).
6. Link otwiera dokładnie ten wariant ścieżką jak „Mój plan”: `/explore/recipes/{id}-{slug}`.
7. Lista źródeł działa także przy pozycjach oznaczonych jako posiadane. Nazwa ma dyskretny sygnał, że da się sprawdzić źródło, bez nowej ikony w wierszu.
8. Klawiatura: fokus na obszarze nazwy otwiera tę samą listę, Escape zamyka, nazwy potraw są zwykłymi odnośnikami. Długą listę można przewijać.
9. Dane pochodzą z obecnego `GET /shopping-list`. Scalanie, oznaczanie „posiadane”, usuwanie i czyszczenie listy zostają bez zmian.
10. Gdy przepisu źródłowego nie da się już otworzyć, zostaje zapisana nazwa bez działającego linku. Ukrywanie takich pozycji na liście jest poza tą historyjką.
11. Ilość przy potrawie pojawia się tylko wtedy, gdy ta potrawa ma zarówno ilość, jak i jednostkę. Zapis jest taki jak na liście: liczba, spacja, jednostka, bez odmiany. Ilość przy potrawie jest niezależna od sumy na liście.
12. Gdy jeden przepis wniósł ten sam składnik dwoma wierszami w tej grupie, potrawa jest jedna. Ilości są sumowane tylko wtedy, gdy oba wiersze mają ilość i jednostkę.
13. Obszar najechania i stuknięcia to nazwa składnika oraz ilość pod nią. Checkbox „posiadane” i kosz nie otwierają listy.
14. Sposób otwarcia zależy od wskaźnika, nie od progu 960 px. Na urządzeniu z myszą i dotykiem działają oba sposoby.
15. Na komputerze kliknięcie albo stuknięcie nazwy też otwiera listę i zostawia ją do kliknięcia poza nią.
16. Na telefonie i tablecie stuknięcie linku przechodzi do przepisu; stuknięcie poza listą zamyka ją bez zmiany stanu „posiadane”.
17. Poza zakresem: wygląd ilości na liście, edycja z listy źródeł, źródła w „Moim planie”, pozycje ręczne.
18. Sukces: przy jednej potrawie widać jej nazwę i ilość, gdy była podana; przy scaleniu widać wszystkie potrawy źródłowe; pozycja ręczna nie pokazuje listy potraw.

## Otwarte kwestie

Brak decyzji produktowych. Czy `GET /shopping-list` ma dostać informację, że przepisu nie da się już otworzyć, rozstrzyga plan API. Na tę historyjkę przyjęto pokazaną zapisaną nazwę bez linku, bez naprawy ukrywania pozycji.

## Definition of Done

- Kryteria 1–12 spełnione: jedna potrawa i scalenie, ilość tylko przy parze ilość i jednostka, link do wariantu, najechanie i kliknięcie na komputerze, stuknięcie na telefonie, wskaźnik zamiast progu 960 px, pozycja posiadana, brak listy przy pozycji ręcznej, klawiatura, niedostępny przepis bez linku, dwa wiersze z jednego przepisu oraz dotychczasowe scalanie, „posiadane”, usuwanie i czyszczenie.
- Testy jednostkowe Vitest: składanie listy źródeł z wierszy `GET /shopping-list` (jedna potrawa, scalenie, dwa wiersze z jednego przepisu, suma ilości, brak ilości, etykieta wariantu, polskie sortowanie), otwarcie i zamknięcie najechaniem, kliknięciem, stuknięciem, fokusem i Escape, brak listy przy pozycji ręcznej, link `/explore/recipes/{id}-{slug}` oraz zapisana nazwa bez linku przy niedostępnym przepisie.
- `deno test` tylko wtedy, gdy plan API zmieni odczyt listy albo kontrakt. Gdy odczyt zostaje bez zmian, testów Deno ta historyjka nie dokłada.
- `npm run lint` i `npm run build` przechodzą. Zmienione funkcje Deno, jeśli będą, przechodzą lint, sprawdzenie typów i `deno test`. Bez testów Playwright.
- Zmieniony ekran `/shopping` sprawdzony w przeglądarce jako zalogowany użytkownik: najechanie i kliknięcie na szerokości 1280, stuknięcie na szerokości 375, pozycja z jednej potrawy, pozycja scalona, pozycja posiadana, pozycja ręczna, przejście linkiem do przepisu. Gość na `/shopping` nadal trafia na logowanie.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
| | | | |
