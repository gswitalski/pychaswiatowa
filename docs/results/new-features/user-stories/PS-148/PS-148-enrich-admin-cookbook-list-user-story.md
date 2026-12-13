# PS-148: Rozszerzenie listy książek kucharskich w panelu administratora

Źródło: [PS-148 — „Rozszerzyc listę książek”](https://gswitalski.atlassian.net/browse/PS-148).

## Cel

Jako administrator chcę widzieć na liście książek kucharskich miniaturę okładki, podtytuł i liczbę przepisów, aby rozpoznać książkę i ocenić wielkość jej spisu bez otwierania szczegółów.

## Zakres

- Rozszerzenie istniejącej listy `/admin/cookbooks` o trzy informacje tylko do odczytu: miniaturę zapisanej okładki, podtytuł i liczbę pozycji w spisie danej książki.
- Uzupełnienie odpowiedzi chronionego `GET /admin/cookbooks` o dane listy, bez usuwania ani zmiany znaczenia obecnych pól.
- Zachowanie dotychczasowej kolejności, stanów listy, nawigacji, publikacji, promocji i usuwania.

Poza zakresem: [PS-149](https://gswitalski.atlassian.net/browse/PS-149), publiczne widoki i API, ekran szczegółów książki oraz zmiany sposobu edycji podtytułu, okładki lub spisu. Historyjka nie wprowadza sortowania po nowych polach, filtrowania, paginacji ani zmian uprawnień, RLS lub dostępu do plików.

## Zależności i stan obecny

- Lista PS-130 używa `GET /admin/cookbooks`. Backend sortuje malejąco po `created_at`, a przy remisie malejąco po `id`; ekran i kontrakt listy nie mają jawnej paginacji. Lista pokazuje tytuł, opis, przełączniki publikacji i promocji oraz akcje edycji i usunięcia.
- API listy już zwraca `subtitle`, ale ekran go nie pokazuje. Kolumna tekstowa `subtitle` jest zdefiniowana jako `NOT NULL` z domyślną wartością `''`, więc podtytuł można pozostawić pusty. `cover_image_path` istnieje w danych książki, ale nie jest zwracane w obecnej odpowiedzi listy.
- PS-136 i PS-146 zapisują okładkę w `cover_image_path`; okładka wygenerowana przez AI może mieć `cover_recipe_id = null`. Ekran szczegółów już obsługuje adresy HTTP(S) oraz ścieżki w Storage (`recipe-images`).
- Od PS-131 spis książki opiera się na `cookbook_recipes`. Klucz `(cookbook_id, recipe_id)` reprezentuje jedno przypisanie wariantu, a administracyjny odczyt spisu uwzględnia pozycje niepubliczne i pozycje z przepisem usuniętym logicznie, dopóki przypisanie istnieje.
- Trasa panelu wymaga roli administratora. Handler listy weryfikuje sesję i rolę przed odczytem przez `service_role`; tabele `cookbooks` i `cookbook_recipes` mają włączone RLS i cofnięte uprawnienia dla `anon` oraz `authenticated`.

## Kryteria akceptacji (Given–When–Then)

1. **Dane na liście.** *Given* administrator ma dostęp do panelu, a książka ma zapisany podtytuł, dostępną okładkę i przypisane przepisy, *When* wczyta listę, *Then* w wierszu tej książki widzi jej podtytuł, miniaturę okładki i liczbę pozycji spisu, wraz z dotychczasowymi informacjami i akcjami.
2. **Licznik spisu administracyjnego.** *Given* spis zawiera dwa różne warianty tego samego przepisu, pozycję niepubliczną i pozycję z przepisem usuniętym logicznie (łącznie cztery przypisania), *When* administrator wczyta listę, *Then* licznik wynosi `4`; po usunięciu jednego przypisania ze spisu i ponownym wczytaniu listy wynosi `3`. Książka bez przypisań pokazuje `0`.
3. **Źródło miniatury.** *Given* książka ma w `cover_image_path` dostępną ścieżkę Storage albo adres HTTP(S), *When* lista wyświetla ten wiersz, *Then* miniatura pochodzi z zapisanej okładki także wtedy, gdy `cover_recipe_id` nie jest ustawione.
4. **Brak lub błąd danych opcjonalnych.** *Given* książka nie ma podtytułu, nie ma okładki lub jej obraz się nie wczytuje, *When* lista wyświetla ten wiersz, *Then* brakujący podtytuł zastępuje kreska (`—`), a brakujący lub niedostępny obraz — znacznik zastępczy; problem jednego obrazu nie ukrywa pozostałych danych książki ani innych wierszy.
5. **Kontrakt listy.** *Given* ważna sesja administratora, *When* klient pobiera `GET /admin/cookbooks`, *Then* odpowiedź zachowuje dotychczasową strukturę `data` i istniejące pola oraz dostarcza dla każdej zwróconej książki `cover_image_path` (lub `null`) i liczbę pozycji jako całkowitą liczbę nieujemną. Do ustalenia wartości nie trzeba pobierać szczegółów każdej książki z frontendu.
6. **Brak regresji listy.** *Given* panel zawiera kilka książek, także z jednakowym `created_at`, *When* administrator wczyta listę lub skorzysta z jej akcji, *Then* pozostaje dotychczasowa kolejność malejąco po `created_at` i `id`, bez nowych kontrolek stronicowania; dodawanie, otwieranie szczegółów, edycja, zmiana flag i usuwanie działają jak wcześniej. Dotychczasowe stany ładowania, pustej listy oraz błędu pobierania z opcją „Ponów” pozostają dostępne.
7. **Dostęp i widoki publiczne.** *Given* brak ważnej sesji administratora, *When* osoba bez sesji lub zalogowana z inną rolą próbuje wejść na listę albo wywołać jej endpoint, *Then* obowiązuje dotychczasowa odmowa dostępu i dane listy nie są zwracane. Nowe dane listy administracyjnej nie zmieniają publicznych odpowiedzi ani zasad widoczności książek.

## Przypadki brzegowe

- Starsze i nowo utworzone puste książki nie wymagają uzupełniania danych: pusty podtytuł (także same białe znaki) oznacza kreskę, brak ścieżki lub błąd wczytania obrazu oznacza znacznik zastępczy, a pusty spis daje `0`.
- Błąd pobrania listy lub wyliczenia liczników nie jest prezentowany jako pusty spis ani jako licznik `0`; obowiązuje dotychczasowy stan błędu pobierania listy.

## Decyzje i założenia

Runda 1: `BRAK_PYTAŃ`; bez dodatkowych decyzji użytkownika. Jira nie zawierała komentarzy.

- „Liczba przepisów” oznacza liczbę wszystkich bieżących przypisań w administracyjnym spisie książki, nie liczbę unikatowych grup przepisów ani liczbę pozycji widocznych publicznie.
- Podtytuł i miniatura korzystają z zapisanych danych książki. Brak `cover_recipe_id` nie przesądza o braku okładki; miniatura nie wymaga tworzenia osobnego pliku.
- Bez zmian w dostępie, publicznej prezentacji książek i sposobie wczytywania listy z perspektywy administratora. Zmiany w spisie, podtytule lub okładce są widoczne po ponownym pobraniu listy, bez wymogu aktualizacji w czasie rzeczywistym.

## Otwarte kwestie

Brak otwartych kwestii produktowych. W planach pozostają wybór metody zbiorczego liczenia, nazwy pola licznika w DTO listy i układu nowych informacji na wąskim ekranie.

## Definition of Done

- Kryteria 1–7 spełnione; w przeglądarce zweryfikowano listę dla administratora, w tym wąski ekran i znacznik zastępczy, oraz brak dostępu dla osoby bez roli administratora.
- Testy jednostkowe Vitest obejmują prezentację podtytułu, licznika `0` i wartości dodatniej, oba źródła obrazu, brak lub błąd obrazu oraz zachowanie dotychczasowych akcji i stanów listy.
- `deno test` obejmuje rozszerzony kontrakt listy, zachowanie kolejności, odmowę dostępu i licznik zgodny z administracyjnym spisem, w tym pustą książkę, warianty, przypisania niepubliczne i dotyczące usuniętych logicznie przepisów.
- `npm run lint`, `npm run build` oraz lint i sprawdzenie typów zmienionych funkcji Deno przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
