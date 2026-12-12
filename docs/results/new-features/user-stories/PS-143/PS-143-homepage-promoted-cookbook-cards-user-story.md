# PS-143: Książki kucharskie na stronie domowej

## Opis

Jako **użytkownik portalu**
chcę **zobaczyć na stronie domowej książki kucharskie przygotowane przez administratora**
aby **trafić na książki, które są opublikowane, promowane i mają okładkę**.

## Kontekst

Strona domowa (`/`) jest ta sama dla gościa i zalogowanego: hero, wyszukiwarka, potem kontener sekcji. Zalogowany z własną ulubioną kolekcją widzi „Moje ulubione kolekcje” (PS-128). Gość, konto bez ulubionych i błąd ich odczytu tej sekcji nie pokazują. Pod spodem jest „Wypróbuj” (PS-129), dalej „Najnowsze przepisy”. Dashboard (`/dashboard`) i panel książek (`/admin/cookbooks`) tych sekcji nie mają.

Szeroki rząd ulubionych kolekcji zaczyna się od 600 px: przewijanie w bok oraz strzałki w lewo i w prawo, ukryte, gdy nie ma dokąd przewinąć. W kadrze mieszczą się około dwie karty od 600 px, trzy od 900 px i cztery od 1200 px; przy nadmiarze z brzegu widać fragment następnej. Poniżej 600 px kolekcje są pionową listą skrótów. Karta kolekcji ma proporcję 3:4.

Książki (PS-130) zakłada administrator. Mają publikację, promocję, opis, datę utworzenia oraz okładkę (PS-136, PS-137): ścieżkę `cover_image_path`, identyfikator przepisu okładki, podtytuł i kolor tytułu. Na stronie książki w panelu okładka to zdjęcie na cały prostokąt, tytuł wersalikami, podtytuł, gdy jest, i kolor tytułu. Prostokąt w panelu ma proporcję 2:3. Gdy ścieżka jest zapisana, a zdjęcie się nie wczyta, panel pokazuje ikonę `restaurant_menu` oraz tytuł i podtytuł. Napis namalowany na zdjęciu w panelu jest ukryty przed czytnikiem ekranu. Tabela `cookbooks` ma włączone RLS, nie ma polityk, a gość i konto nie mają do niej uprawnień; czyta ją rola usługowa. Stronę domową obsługuje funkcja brzegowa `public`, bez wymaganego logowania. Lokalny seed zostawia trzy książki opublikowane i niepromowane; każda ma już okładkę. Publicznego rzędu książek na stronie domowej nie ma.

## Zakres

1. Sekcja „Książki kucharskie” na stronie domowej, między ulubionymi kolekcjami a „Wypróbuj”, dla gościa i każdej zalogowanej roli.
2. Co najwyżej osiem kart z puli: opublikowana, promowana i z zapisaną ścieżką okładki.
3. Karta jest samą okładką. Poniżej 600 px poziomy rząd pełnych okładek; od 600 px geometria szerokiego rzędu ulubionych kolekcji. Karta niczego nie otwiera.
4. Odczyt przez funkcję brzegową na roli usługowej. Testy jednostkowe sekcji i reguł odczytu.

## Poza zakresem

- Kliknięcie i jego cel, strona książki, spis przepisów oraz katalog wszystkich książek.
- Zmiana flag w panelu i komunikat, że promocja bez okładki nie wchodzi na stronę główną.
- Dashboard, panel administratora, hero, wyszukiwarka, „Wypróbuj”, „Najnowsze przepisy” i blok Premium.
- Ręczna pozycja na stronie oraz polityki odczytu tabeli książek dla gościa i konta.

## Zależności

Flagi książki i brak polityk odczytu (PS-130). Okładka (PS-136). Podtytuł i kolor tytułu (PS-137). Miejsce wobec ulubionych kolekcji (PS-128) i „Wypróbuj” (PS-129). Funkcja brzegowa `public` oraz publiczny bucket `recipe-images`.

## Kryteria akceptacji

1. **Miejsce, tytuł i widownia.** *Given* w puli jest co najmniej jedna książka, *When* gość, zwykły użytkownik, premium albo administrator otwiera stronę domową, *Then* widzi sekcję „Książki kucharskie” między „Moje ulubione kolekcje” a „Wypróbuj”. Pula nie zależy od roli. Dashboard i panel administratora tej sekcji nie mają.
2. **Brak ulubionych kolekcji.** *Given* bloku ulubionych nie ma, bo odwiedzający jest gościem, nie ma ulubionych albo ich odczyt się nie udał, *When* książki mają co pokazać, *Then* stoją bezpośrednio nad „Wypróbuj”.
3. **Pula.** *Given* obok siebie są szkic promowany, opublikowana bez promocji, promowana bez ścieżki, promowana ze ścieżką samych spacji, promowana tylko z `cover_recipe_id` oraz opublikowana i promowana z niepustą ścieżką po obcięciu spacji, *When* strona domowa się wczytuje, *Then* kartę dostaje tylko ostatnia. Flagi w panelu przełączają się jak dotąd i nie pojawia się ostrzeżenie o braku okładki.
4. **Osiem lub mniej.** *Given* po filtrze zostaje od jednej do ośmiu książek, *When* landing wczytuje się ponownie, *Then* widać wszystkie, od najnowszej według daty utworzenia, przy remisie wyższe `id` pierwsze, w tej samej kolejności co przy poprzednim wczytaniu.
5. **Więcej niż osiem.** *Given* po filtrze zostaje więcej niż osiem książek, *When* landing się wczytuje, *Then* odczyt zwraca osiem kart w kolejności losowania. Przeglądarka nie losuje ich drugi raz. Ręcznej pozycji nie ma. *Given* landing wczytuje się jeszcze raz, *When* odczyt się kończy, *Then* ósemka jest wylosowana od nowa.
6. **Wygląd karty.** *Given* kwalifikująca się książka ma podtytuł i kolor tytułu, *When* karta jest widoczna, *Then* zdjęcie wypełnia prostokąt 3:4, tytuł jest wersalikami w kolorze tytułu, a podtytuł jest na okładce. Opisu i oznaczeń flag nie ma. Tytuł i podtytuł czyta czytnik ekranu. *Given* podtytuł jest pusty, *When* karta jest widoczna, *Then* pustej linii podtytułu nie ma.
7. **Poniżej 600 px.** *Given* szerokość jest mniejsza niż 600 px i są co najmniej dwie książki, *When* sekcja się pokazuje, *Then* jest poziomy rząd pełnych okładek, karta wypełnia szerokość rzędu i w pierwszym kadrze widać jedną. Gest w bok zatrzymuje przewinięcie na następnej okładce. Strzałek nie ma. To nie jest wąski układ kolekcji.
8. **Od 600 px.** *Given* szerokość jest co najmniej 600 px, *When* sekcja się pokazuje, *Then* rząd ma geometrię szerokiego rzędu ulubionych kolekcji: przewijanie w bok oraz strzałki w lewo i w prawo, ukryte, gdy nie ma dokąd przewinąć. Pełnych kart jest około dwóch od 600 px, trzech od 900 px i czterech od 1200 px. *Given* książek jest więcej, niż mieści kadr, *When* rząd jest widoczny, *Then* z brzegu widać fragment następnej. Strzałka tylko przewija rząd.
9. **Brak wejścia.** *Given* karta jest widoczna, *When* użytkownik ją wskazuje albo uruchamia, *Then* trasa zostaje, karta nie jest odnośnikiem i nie ma wskaźnika kliknięcia.
10. **Zdjęcie się nie wczytuje.** *Given* ścieżka jest zapisana, a plik albo adres się nie wczytuje, *When* karta jest widoczna, *Then* zostaje ikona `restaurant_menu`, tytuł i podtytuł, tak jak okładka u administratora. *Given* ścieżki nie ma, *When* powstaje pula, *Then* książka nie staje się kartą.
11. **Pusto, błąd i ładowanie.** *Given* po filtrze nie ma żadnej książki, także gdy promowane istnieją bez okładki, *When* odczyt się kończy, *Then* sekcji nie ma. *Given* odczyt się nie udaje, *When* landing się ładuje, *Then* sekcja znika, a „Wypróbuj” i reszta landingu działają. *Given* odczyt jeszcze trwa, *When* pozostałe sekcje już mają treść, *Then* książki ich nie blokują i nie zostawiają pustego miejsca.
12. **Kanał odczytu.** *Given* gość i zalogowany otwierają stronę domową, *When* odczyt wraca, *Then* oba wywołania idą przez funkcję brzegową na roli usługowej, z tą samą pulą. Front nie czyta tabeli książek, a tabela zostaje bez polityk dla gościa i konta. *Given* ścieżka jest adresem http(s) albo ścieżką w buckecie `recipe-images`, *When* karta pokazuje zdjęcie, *Then* bierze je stamtąd, bez sprawdzania, czy przepis źródłowy nadal jest publiczny.
13. **Seed.** *Given* lokalny seed ma trzy książki opublikowane, niepromowane i z okładkami, *When* landing się wczytuje, *Then* sekcji nie ma. *Given* administrator włącza promocję jednej z nich, *When* landing wczytuje się ponownie, *Then* ta książka jest w sekcji. *Given* administrator promuje książkę bez ścieżki okładki, *When* landing się wczytuje, *Then* ta książka sekcji nie dodaje.

## Przypadki brzegowe

- Jedna książka poniżej 600 px wypełnia rząd; nie ma strzałek ani kolejnej okładki, na której da się stanąć.
- Jedna książka od 600 px jest pełną okładką; strzałki są ukryte i fragmentu następnej nie widać.
- Tyle książek, ile mieści kadr szerokiego rzędu: bez fragmentu następnej i bez czynnych strzałek. O jedną więcej: fragment następnej i strzałka w stronę, w którą da się przewinąć.
- Dokładnie osiem kwalifikujących się książek widać wszystkie, w stałej kolejności daty utworzenia. Dziewiąta sprawia, że odczyt losuje ósemkę.
- Ścieżka ze spacjami na brzegach liczy się po obcięciu. Identyfikator przepisu okładki nie zastępuje pustej ścieżki.
- Przepis źródłowy prywatny, usunięty albo bez publicznej widoczności nie usuwa karty, dopóki zapisana ścieżka okładki zostaje.
- Błąd zdjęcia jednej karty nie chowa sekcji i nie wyrzuca jej z puli.

## Decyzje i założenia

1. Miejsce to landing `/`, między „Moje ulubione kolekcje” a „Wypróbuj”. To samo miejsce w układzie gościa i zalogowanego. To nie jest `/dashboard` ani panel administratora.
2. Gdy bloku ulubionych kolekcji nie ma (gość, konto bez ulubionych albo błąd ich odczytu), książki stoją bezpośrednio nad „Wypróbuj”.
3. Do puli wchodzi książka z trzema warunkami naraz: opublikowana, promowana i z zapisaną okładką. Zapisana okładka to niepusta ścieżka `cover_image_path` po obcięciu spacji. Sam identyfikator przepisu okładki, bez ścieżki, karty nie daje. Szkic promowany, opublikowana bez promocji oraz promowana bez ścieżki zostają poza stroną główną. W panelu flagi dalej przełącza się niezależnie i ta historyjka nie dodaje tam ostrzeżenia o braku okładki.
4. Jest najwyżej 8 kart, liczonych już po tym filtrze. Gdy kwalifikuje się 8 lub mniej, widać wszystkie, od najnowszej według daty utworzenia (przy remisie wyższe `id` pierwsze), w stałej kolejności między odświeżeniami. Gdy kwalifikuje się więcej, każde wczytanie landingu losuje 8 i pokazuje je w kolejności losowania. Ręcznej pozycji na stronie nie ma. Losowanie robi odczyt; przeglądarka nie losuje drugi raz.
5. Karta to cała okładka jak u administratora na stronie książki: zdjęcie na cały prostokąt, tytuł wersalikami, podtytuł (gdy jest) i kolor tytułu. Proporcja jest 3:4, jak u karty kolekcji na szerokim rzędzie. Opisu książki i oznaczeń flag na karcie nie ma.
6. Poniżej 600 px jest poziomy rząd pełnych okładek. Szerokość karty wypełnia rząd, więc w pierwszym kadrze mieści się jedna okładka, a kolejne są poza nim. Dalej idzie się gestem w bok; przewinięcie zatrzymuje się na następnej okładce. Strzałek w tym rzędzie nie ma.
7. Od 600 px rząd ma tę samą geometrię co szeroki rząd „Moje ulubione kolekcje”: przewijanie w bok i strzałki w lewo oraz w prawo, ukryte, gdy nie ma dokąd przewinąć. Około dwóch kart od 600 px, trzech od 900 px i czterech od 1200 px; gdy książek jest więcej, niż mieści kadr, z brzegu widać fragment następnej. Wąski układ kolekcji (mała miniatura i nazwa jeden pod drugim) nie jest wzorem dla książek. Strzałki tylko przewijają rząd.
8. Karta niczego nie otwiera: to nie jest odnośnik, nie ma wskaźnika kliknięcia i nie zmienia trasy. Tytuł i podtytuł na okładce są dostępne dla czytnika ekranu.
9. Ścieżka zapisana, ale zdjęcie się nie wczytuje, nadal jest kartą: ikona oraz tytuł i podtytuł, tak jak u administratora. Brak ścieżki wyklucza książkę z puli, zanim powstanie karta.
10. Nagłówek sekcji brzmi „Książki kucharskie”.
11. Pusta pula chowa całą sekcję, także wtedy, gdy promowane książki istnieją, ale żadna nie ma okładki. Błąd odczytu też chowa sekcję; „Wypróbuj” i reszta landingu działają dalej. Ładowanie książek nie blokuje pozostałych sekcji i nie zostawia pustego miejsca.
12. Odczyt idzie przez funkcję brzegową na roli usługowej, dostępną bez logowania i z kontem, z tym samym wynikiem. Tabela książek zostaje bez polityk dla gościa i konta. Front nie czyta jej bezpośrednio. Zdjęcie jest z publicznego bucketa zdjęć przepisów albo z adresu http(s) zapisanego w ścieżce, tak jak okładka w panelu, bez ponownego sprawdzania, czy przepis źródłowy nadal jest publiczny.
13. Lokalny seed zostaje przy trzech książkach opublikowanych i niepromowanych. Te trzy mają już okładki, więc sekcja pojawi się po włączeniu promocji przez administratora. Promocja książki bez okładki jej nie pokaże.
14. Poza tą historyjką: kliknięcie i jego cel, strona książki, spis przepisów, katalog wszystkich książek, zmiana flag w panelu oraz komunikat w panelu, że promocja bez okładki nie wchodzi na stronę główną.

Dopowiedzenia z kodu, bez nowej decyzji: ikona zapasowa to `restaurant_menu`, jak na okładce w panelu (9). Bucket zdjęć przepisów to `recipe-images` (12). „Ten sam wynik” to ta sama pula i ten sam kształt odpowiedzi u gościa i konta; przy więcej niż ośmiu książkach każde wywołanie losuje własną ósemkę (12). „Widać wszystkie” przy ośmiu lub mniej dotyczy książek, które weszły do puli; zero książek chowa sekcję (4, 11). Strzałki szerokiego rzędu nazywają kierunek przewinięcia, tak jak strzałki ulubionych kolekcji (7).

## Otwarte kwestie

Brak.

## Definition of Done

- Scenariusze 1–11 i 13 mają testy jednostkowe Vitest sekcji na stronie domowej: miejsce, wspólne karty gościa i ról, filtr puli, kolejność do ośmiu, brak drugiego losowania w przeglądarce, progi rzędu, karta bez trasy, zapasowa ikona, brak sekcji przy pustej puli, błędzie i w trakcie ładowania.
- Scenariusz 12 oraz filtr, limit i losowanie odczytu mają testy jednostkowe tam, gdzie wykonywany jest odczyt. Gdy reguły są w funkcji brzegowej, dochodzi `deno test`.
- `ng lint` i `ng build` przechodzą. Bez testów E2E.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
