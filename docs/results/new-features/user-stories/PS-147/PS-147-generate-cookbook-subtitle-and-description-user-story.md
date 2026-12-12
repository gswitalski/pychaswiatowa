# PS-147: Generowanie podtytułu i opisu książki kucharskiej

## Cel

Jako administrator edytujący książkę kucharską chcę jednym przyciskiem wygenerować podtytuł i opis na podstawie jej tytułu oraz nazw przepisów ze spisu, aby szybciej przygotować teksty oddające zawartość książki i móc je poprawić przed zapisem.

## Zakres

- Jeden przycisk „Generuj podtytuł i opis AI” na istniejącym ekranie edycji książki (`/admin/cookbooks/:id`).
- Para propozycji po polsku, edytowalny podgląd obu pól, anulowanie i wspólne zatwierdzenie. Podtytuł ma maksymalnie 150 znaków, a opis 500.
- Generowanie i zapis wyłącznie dla administratora, bez obciążania jego kredytów AI. Dotychczasowa ręczna edycja pozostaje dostępna.

Poza zakresem: generowanie tytułu i okładki, zmiany wyglądu lub reguł widoczności publicznego widoku, modyfikacja spisu, publikacji i promocji oraz zmiany w systemie kredytów AI.

## Zależności i stan obecny

- PS-130, PS-131 i PS-137: zapisane dane książki i spis wariantów przepisów; limity pól są już egzekwowane w bazie. Dostęp do tabel książek i spisu nie jest nadany zwykłym kontom; panel korzysta z chronionego API administracyjnego.
- PS-145: ekran szczegółów książki pozwala już ręcznie edytować oba pola. PS-146: ten sam ekran ma osobną akcję generowania okładki.
- PS-144: istniejący widok publiczny (`/cookbooks/:id`) odczytuje i wyświetla zapisany podtytuł i opis, jeśli książka spełnia dotychczasowe warunki widoczności.

## Kryteria akceptacji (Given–When–Then)

1. **Uruchomienie.** *Given* administrator jest na wczytanym ekranie edycji książki, *When* wybiera „Generuj podtytuł i opis AI”, *Then* rozpoczyna się przygotowanie jednej pary tekstów, a ekran sygnalizuje trwającą operację i nie pozwala uruchomić jej drugi raz w tym samym czasie.
2. **Źródło danych.** *Given* książka ma zapisany tytuł i zawiera publiczne, nieusunięte przepisy oraz pozycje, które nie spełniają tych warunków, *When* administrator zleca generowanie, *Then* backend przekazuje do AI jako dane książki wyłącznie aktualny zapisany tytuł oraz nazwy kwalifikujących się przepisów należących do tej książki. Nie przekazuje treści przepisów, nazw niekwalifikujących się pozycji ani dotychczasowego podtytułu, opisu i innych metadanych. Operacja nie obciąża kredytów AI administratora.
3. **Brak kwalifikujących się przepisów.** *Given* spis jest pusty albo wszystkie pozycje są niepubliczne lub usunięte, *When* administrator próbuje wygenerować teksty, *Then* system wyjaśnia, że w książce nie ma publicznych, nieusuniętych przepisów, nie wywołuje AI i nie zmienia zapisanych pól.
4. **Podgląd i walidacja.** *Given* generowanie zakończyło się poprawnie, *When* administrator otwiera podgląd wyniku, *Then* widzi polski podtytuł i opis i może edytować każde pole. Obowiązują limity odpowiednio 150 i 500 znaków; przekroczenie limitu jest komunikowane przy polu i uniemożliwia zapis. Sam wynik generowania ani edycja podglądu nie zmieniają zapisanych pól.
5. **Wspólne zatwierdzenie.** *Given* podgląd zawiera poprawne wartości obu pól, *When* administrator zatwierdza zapis, *Then* zapisywana jest cała para z podglądu, wraz z ręcznymi poprawkami, i ekran edycji pokazuje zapisany wynik. Nie zmieniają się tytuł, okładka ani jej ustawienia, spis, status publikacji i promocja.
6. **Anulowanie.** *Given* administrator ma otwarty podgląd, *When* anuluje go przed zatwierdzeniem, *Then* propozycje i poprawki z podglądu są odrzucane, a dotychczasowe pola pozostają bez zmian. Ręczna edycja obu pól nadal działa.
7. **Błąd generowania.** *Given* nie można uzyskać kompletnej, poprawnej propozycji obu tekstów (np. dostawca zwrócił błąd lub przekroczył czas), *When* próba generowania kończy się niepowodzeniem, *Then* administrator widzi komunikat o błędzie i może spróbować ponownie; żadna część wyniku nie jest zapisywana.
8. **Błąd zapisu.** *Given* administrator zatwierdza parę z podglądu, *When* zapis nie powiedzie się, *Then* system informuje o błędzie, nie zapisuje żadnego z pól i zachowuje poprawki w podglądzie, aby można było ponowić zapis lub zrezygnować.
9. **Dostęp.** *Given* osoba nie ma ważnej sesji administratora, *When* próbuje użyć funkcji z poziomu ekranu lub bezpośrednio przez API, *Then* akcja nie jest dostępna w interfejsie, a backend odmawia generowania i zapisu bez wywoływania AI ani zmiany danych.
10. **Widok publiczny.** *Given* książka spełnia dotychczasowe warunki publicznej widoczności, *When* po zatwierdzeniu tekstów ktoś wczyta jej publiczny widok, *Then* widzi zapisany podtytuł i opis w dotychczasowych miejscach. Zapis tekstów sam nie udostępnia publicznie książki, która nie spełnia tych warunków.

## Przypadki brzegowe

- Pusty dotychczasowy podtytuł lub opis nie blokuje generowania. Wartości dokładnie na granicy limitu są dopuszczalne.
- Niezapisane zmiany tytułu w formularzu nie są źródłem generowania. Odrzucenie podglądu nie może zapisać ich przy okazji.
- Jeżeli książka zniknie między otwarciem ekranu a generowaniem lub zapisem, administrator otrzymuje informację, że książki nie znaleziono; nie dochodzi do wywołania AI po stwierdzeniu braku książki ani do zapisu.

## Decyzje i założenia

Runda 1: `BRAK_PYTAŃ`; bez dodatkowych decyzji użytkownika. Jira nie zawierała komentarzy.

- Przyjęto jeden przycisk i jeden wspólny podgląd. Generowanie jest propozycją, a nie automatycznym nadpisaniem pól; błędy i anulowanie nie zmieniają zapisanych tekstów.
- Przyjęto zapisany tytuł i wyłącznie nazwy publicznych, nieusuniętych przepisów z bieżącego spisu. Identyczne nazwy mogą zostać pominięte jako powtórzenia techniczne, o ile nie zmienia to informacji o zawartości; nie wpływa to na spis książki.
- Brak obciążenia kredytów administratora oraz zachowanie dotychczasowych zasad edycji i widoczności.

### Do rozstrzygnięcia przez planera

Obsługa długiego spisu, wybór modelu tekstowego i mechanizm wspólnego zapisu bez częściowej aktualizacji.

## Definition of Done

- Kryteria 1–10 spełnione; główny przepływ, anulowanie oraz odmowa dostępu zweryfikowane w przeglądarce zgodnie z konwencją projektu.
- Testy jednostkowe Vitest obejmują podgląd, limity, zatwierdzenie, anulowanie i komunikaty błędów; `deno test` z atrapą dostawcy obejmuje autoryzację, filtrowanie wejścia, brak wywołania AI bez kwalifikujących się przepisów, brak obciążenia kredytów i zachowanie zapisu przy błędzie.
- Lint i build frontendu (`npm run lint`, `npm run build`) oraz lint i sprawdzenie typów zmienionych funkcji Deno przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
