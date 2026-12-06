# PS-133: Miniatury na liście przepisów książki kucharskiej

## Opis

Jako **administrator** (rola `admin`),
chcę **widzieć miniaturę zdjęcia wariantu na spisie przepisów książki**,
aby **rozpoznać przepis po obrazku, zanim otworzę tytuł**.

Zgłoszenie: na liście przepisów książki, między ikoną `drag_indicator` a tytułem, ma się pojawić miniatura. Gdy przepis nie ma obrazka, widać placeholder. Zrzut: szczegóły książki „Kuchnia Azjatycka” w panelu administratora.

---

## Kontekst

- PS-130: książki tylko dla administratora, przez funkcję `admin` (`service_role`). RLS `cookbooks` włączone, bez polityk dla konta użytkownika.
- PS-131: `/admin/cookbooks/:id` pokazuje spis wariantów (`cookbook_recipes.recipe_id`). Wiersz ma uchwyt przeciągania, tytuł, nazwę wariantu, autora, strzałki i „Usuń”. Publiczny, nieusunięty wariant ma łącze tytułu do swojej strony w nowej karcie. Poniżej 960 px akcje zawijają się pod wiersz, z wcięciem za uchwytem.
- PS-132: flagi na liście książek. Na szczegółach zostają nieklikalne oznaczenia. Ta historyjka ich nie zmienia.
- Dziś `AdminCookbookRecipeDto` i `admin_get_cookbook_with_recipes` nie zwracają `recipes.image_path`. Dodanie przepisów zwraca te same szczegóły. Wyszukiwanie w oknie „Dodaj przepisy” ścieżki nie niesie.
- Bucket `recipe-images` jest publiczny. Adres przy wariantach w formularzu przepisu: pusta ścieżka to brak obrazka, pełny `http(s)` bez zmian, sama ścieżka przez publiczny URL bucketa.
- Lista „Mój plan” ma kwadrat 48×48 px, `object-fit: cover`, lekkie zaokrąglenie i placeholder z ikoną `restaurant_menu`.

---

## Zakres

### W zakresie

- Miniatura na spisie `/admin/cookbooks/:id`, między uchwytem a blokiem tekstu.
- Pole `image_path` (nullable) w DTO wiersza i w funkcji szczegółów książki. Nowe wiersze po dodaniu przepisów dostają je z tej samej odpowiedzi.
- Adres z publicznego bucketa, bez zmiany polityk RLS. Placeholder przy braku ścieżki, pustej ścieżce i błędzie wczytania.
- Układ poniżej 960 px: miniatura przy tytule, zawinięte akcje równo z tekstem. Testy jednostkowe.

### Poza zakresem

- Okno „Dodaj przepisy do książki”, lista książek, publikacja i promocja, publiczna strona książki, karty przepisów, pasek kolekcji, wgrywanie i podmiana zdjęć, powiększanie miniatury. Testy E2E.

### Zależności

PS-131 (spis, kolejność, stany strony) i publiczny bucket `recipe-images`. Kontrakt w `shared/contracts/types.ts` oraz ten sam kształt DTO w typach funkcji `admin`. Ścieżki HTTP bez zmian.

---

## Reguły

- **R1. Miejsce i dostęp.** Wyłącznie spis na `/admin/cookbooks/:id`. Widzi go tylko administrator, tym samym `canMatch` co reszta `/admin`. Gość, użytkownik i premium tej listy nie mają. Nagłówek, flagi, „Dodaj przepisy do książki” i powrót zostają. Stany strony bez zmian: „Ładowanie książki...”, „Nie udało się wczytać książki.” z „Ponów”, „Ta książka nie ma jeszcze przepisów.”, „Nie znaleziono książki.”. W tych stanach nie ma wierszy, więc nie ma miniaturek.
- **R2. Źródło zdjęcia.** Wiersz to jeden wariant (`cookbook_recipes.recipe_id`). Miniatura bierze `recipes.image_path` tego wariantu, nie zdjęcie innego wariantu z tej samej grupy. Dwa warianty tego samego tytułu mogą mieć różne zdjęcia. `AdminCookbookRecipeDto` dostaje `image_path: string | null`. To samo pole zwraca `admin_get_cookbook_with_recipes`. Odpowiedź dodania przepisów buduje szczegóły tą samą funkcją, więc nowe wiersze też mają miniaturę. Wyszukiwanie w oknie „Dodaj przepisy” zostaje bez ścieżki. Usunięcie i zmiana kolejności nie pobierają spisu ponownie: miniatura zostaje przy wierszu już obecnym na liście. Odczyt ścieżki zostaje w funkcji `admin` na `service_role`, po roli `admin` z JWT. Polityk RLS nie zmieniamy.
- **R3. Adres.** Bucket `recipe-images` jest publiczny. Adres powstaje tak jak przy wariantach w formularzu przepisu: po obcięciu końców pusta ścieżka to brak obrazka; pełny adres `http://` lub `https://` bez zmian; sama ścieżka przez publiczny URL bucketa `recipe-images`.
- **R4. Wygląd.** Miniatura stoi między uchwytem przeciągania a blokiem tekstu (tytuł, wariant, autor). Kwadrat 48×48 px, `object-fit: cover`, lekko zaokrąglone rogi, stały rozmiar. Wzorzec z listy „Mój plan”, nie z dużych kart przepisów. Długi tytuł miniatury nie kurczy i nie rozciąga.
- **R5. Brak obrazka.** Brak ścieżki, pusta ścieżka albo błąd wczytania pliku: placeholder z ikoną `restaurant_menu` na neutralnym tle, bez tekstu zastępczego. To samo dla przepisu usuniętego i niepublicznego, jeśli nie ma zdjęcia. Jeśli taki przepis nadal ma `image_path`, miniatura się pokazuje. Napisy „Przepis został usunięty” i „Przepis nie jest już publiczny” oraz brak łącza zostają jak w PS-131. Błąd jednego pliku nie przełącza strony w błąd wczytania książki.
- **R6. Dekoracja.** Miniatura jest dekoracją. Nie otwiera podglądu, nie jest osobnym linkiem i nie wchodzi w kolejność tabulacji. Obrazek i placeholder są ukryte przed czytnikiem. Link tytułu bez zmian.
- **R7. Kolejność.** Przeciąganie i strzałki przenoszą cały wiersz razem z miniaturą. Uchwyt zostaje jedynym miejscem chwytu. Chwyt za miniaturę albo tekst przeciągania nie zaczyna. Upuszczenie w tym samym miejscu, skrajne strzałki, błąd zapisu kolejności i „Usuń” działają jak w PS-131; miniatura jedzie z wierszem.
- **R8. Wąski ekran.** Poniżej 960 px miniatura zostaje przy tytule, w jednym rzędzie z uchwytem i tekstem. Akcje, które dziś zawijają się pod wiersz, wyrównują się do tekstu, a nie do lewej krawędzi uchwytu: wcięcie obejmuje uchwyt i miniaturę. Od 960 px wiersz jest w jednej linii: uchwyt, miniatura, tekst, akcje.

---

## Scenariusze

1. **Miniatura przy tytule.** *Given* administrator na `/admin/cookbooks/:id` ze spisem, *Then* każdy wiersz ma między uchwytem a tytułem kwadrat 48×48 ze zdjęciem tego wariantu albo placeholder. Link tytułu, wariant, autor, strzałki i „Usuń” zostają (R1, R4).
2. **Własne zdjęcie wariantu.** *Given* dwa warianty tego samego tytułu z różnymi ścieżkami, *Then* każdy wiersz pokazuje `image_path` swojego `recipe_id` (R2).
3. **Nowe wiersze.** *When* dodanie przepisów się uda, *Then* dopisane wiersze mają miniaturę z tej samej odpowiedzi szczegółów. Okno wyszukiwania zdjęć nie pokazuje (R2).
4. **Adres.** Pusta albo sama biała ścieżka daje placeholder. Adres `http://` lub `https://` jest użyty bez zmian. Sama ścieżka w buckecie idzie przez publiczny URL `recipe-images` (R3, R5).
5. **Brak i błąd pliku.** *When* ścieżki nie ma albo plik się nie wczyta, *Then* widać ikonę `restaurant_menu` na neutralnym tle, bez tekstu. Spis zostaje na ekranie (R5).
6. **Usunięty i niepubliczny.** *Given* wiersz z napisem o usunięciu albo o utracie publikacji, *When* ma `image_path`, *Then* miniatura się pokazuje i łącza tytułu nie ma. *When* ścieżki nie ma, *Then* jest placeholder, a napis zostaje (R5, R6).
7. **Dekoracja.** Klik miniatury nie otwiera podglądu. Tabulacja pomija miniaturę i trafia w dotychczasowe kontrolki. Łącze tytułu działa jak dotąd (R6).
8. **Przenoszenie.** Przeciągnięcie uchwytem albo strzałka przenosi cały wiersz z miniaturą. Chwyt za miniaturę przeciągania nie zaczyna. Błąd kolejności przywraca wiersze razem ze zdjęciami (R7).
9. **Stany strony.** Ładowanie, błąd, pusta książka i „Nie znaleziono książki.” wyglądają jak dziś, bez wierszy i bez miniatur (R1).
10. **Wąski ekran.** Poniżej 960 px miniatura zostaje przy tytule, a zawinięte akcje zaczynają się na wysokości tekstu, nie przy lewej krawędzi uchwytu (R8).
11. **Dostęp.** Osoba bez roli `admin` strony nie widzi. Gość, użytkownik i premium spisu nie dostają. RLS konta i polityki bucketa bez zmian (R1, R2).

---

## Przypadki brzegowe

- Dwa warianty jednego tytułu w jednej książce mają osobne miniatury (R2).
- Przepis usunięty albo niepubliczny z zachowaną ścieżką pokazuje miniaturę i nie ma łącza (R5).
- Wiersz bez odczytanego przepisu (`is_deleted` i brak ścieżki) ma placeholder oraz „Przepis został usunięty” (R5).
- Błąd wczytania jednego pliku zamienia tylko tę miniaturę na placeholder (R5).
- „Usuń” zdejmuje cały wiersz razem z miniaturą. Przeciągnięcie i strzałki jej nie gubią (R7).
- Poniżej 960 px miniatura nie schodzi do osobnej linii pod uchwytem (R8).

---

## Decyzje i założenia

### Decyzje użytkownika

Runda 1 zakończyła się bez pytań (`STATUS: BRAK_PYTAŃ`). Użytkownik nie wybierał opcji. Rundy 2 nie było.

### Założenia (przyjęte przy zapisie)

1. Ekran to wyłącznie lista przepisów na `/admin/cookbooks/:id`. Widzi ją tylko administrator. Gość, użytkownik i premium tej listy nie mają.
2. Wiersz to jeden wariant (`cookbook_recipes.recipe_id`). Miniatura bierze `recipes.image_path` tego wariantu, nie zdjęcie innego wariantu z tej samej grupy. Dwa warianty tego samego tytułu mogą mieć różne zdjęcia.
3. Dziś `AdminCookbookRecipeDto` i `admin_get_cookbook_with_recipes` nie zwracają ścieżki. Trzeba dodać `image_path` (nullable) do tego DTO i do funkcji, która buduje szczegóły książki. Ta sama odpowiedź wraca po dodaniu przepisów, więc nowe wiersze też dostaną miniaturę. Wyszukiwanie w oknie „Dodaj przepisy” zostaje bez zmian.
4. Bucket `recipe-images` jest publiczny. Adres miniatury powstaje tak jak przy wariantach w formularzu przepisu: pusta ścieżka to brak obrazka, pełny adres http(s) bez zmian, sama ścieżka przez publiczny URL bucketa. Polityk RLS nie zmieniamy.
5. Miniatura stoi między uchwytem przeciągania a blokiem tekstu (tytuł, wariant, autor). Kwadrat 48×48 px, `object-fit: cover`, lekko zaokrąglone rogi, stały rozmiar. Wzorzec z listy „Mój plan”, nie z dużych kart przepisów.
6. Brak ścieżki, pusta ścieżka albo błąd wczytania pliku: placeholder z ikoną `restaurant_menu` na neutralnym tle, bez tekstu zastępczego. To samo dla przepisu usuniętego i niepublicznego, jeśli nie ma zdjęcia. Jeśli taki przepis nadal ma `image_path`, miniatura się pokazuje.
7. Miniatura jest dekoracją. Nie otwiera podglądu, nie jest osobnym linkiem i nie wchodzi w kolejność tabulacji. Link tytułu bez zmian.
8. Przeciąganie i strzałki przenoszą cały wiersz razem z miniaturą. Uchwyt zostaje jedynym miejscem chwytu. Stany strony (ładowanie, błąd, pusta książka, „Nie znaleziono książki”) bez zmian.
9. Poniżej 960 px miniatura zostaje przy tytule. Akcje, które dziś zawijają się pod wiersz, wyrównują się do tekstu, a nie do lewej krawędzi uchwytu.
10. Poza zakresem: okno „Dodaj przepisy do książki”, lista książek, publikacja i promocja, publiczna strona książki, karty przepisów, pasek kolekcji, wgrywanie i podmiana zdjęć, powiększanie miniatury.

### Doprecyzowania (nie zmieniają sensu założeń 1–10)

11. Ten sam kształt `AdminCookbookRecipeDto` jest w `shared/contracts/types.ts` i w typach funkcji `admin`. Pole `image_path` dochodzi w obu, bo odpowiedź szczegółów mapuje się z RPC. Usunięcie i zmiana kolejności nie pobierają spisu ponownie, więc miniatura zostaje przy wierszu już obecnym na liście.
12. „Pusta ścieżka” obejmuje samą białą, tak jak adres wariantów w formularzu (obcięcie końców). Obrazek i placeholder są ukryte przed czytnikiem. Błąd jednego pliku nie przełącza strony w błąd wczytania książki.
13. Wcięcie zawiniętych akcji poniżej 960 px obejmuje uchwyt i miniaturę, żeby akcje zaczynały się równo z tekstem. Od 960 px wiersz jest w jednej linii.

### Otwarte kwestie

Brak. Elementy z założenia 10 zostają poza tą historyjką. Publicznej strony książki nadal nie ma.

---

## Miernik sukcesu

Administrator na spisie książki widzi przy każdym wariancie jego zdjęcie albo placeholder. Nowe wiersze po dodaniu też je mają. Kolejność przenosi miniaturę z wierszem. Gość, użytkownik i premium tej listy nie dostają. Okno dodawania, lista książek i karty przepisów wyglądają jak dotąd.

---

## Definition of Done

- Działają scenariusze 1–11 na szerokim ekranie i poniżej 960 px.
- `image_path` wraca z `admin_get_cookbook_with_recipes` i z odpowiedzi dodania przepisów, tylko dla roli `admin`. RLS i polityki bucketa bez zmian. Przy zmianie funkcji `security definer`: ponowne `revoke` / `grant` i kontrola uprawnień.
- Testy jednostkowe: Vitest (miejsce miniatury, własne zdjęcie wariantu, adres http(s) i ścieżka bucketa, placeholder przy braku i błędzie pliku, usunięty i niepubliczny ze zdjęciem i bez, dekoracja poza tabulacją, łącze tytułu, przeniesienie z wierszem, stany strony, wąski ekran, okno dodawania bez miniaturek) oraz `deno test` (`image_path` w szczegółach, null gdy brak, różne ścieżki dwóch wariantów, ta sama odpowiedź po dodaniu, wyszukiwanie bez ścieżki, odmowa bez roli `admin`, RLS konta bez zmian). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna: książka ze zdjęciem i bez, dwa warianty tego samego tytułu, dodanie przepisu, usunięty i niepubliczny, błąd pliku, przeciąganie i strzałki, tabulacja, poniżej 960 px, okno „Dodaj przepisy” bez miniaturek. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-133 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-06 | analiza | Utworzono historyjkę PS-133 (miniatury na spisie przepisów książki). | Zgłoszenie użytkownika. Runda 1 bez pytań; założenia przyjęte przy zapisie. |
