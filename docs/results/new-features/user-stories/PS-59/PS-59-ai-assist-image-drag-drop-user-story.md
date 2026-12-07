# PS-59: Przeciąganie zdjęć do asysty AI

## Opis

Jako zalogowany użytkownik na ekranie „Dodaj przepis (AI)” albo „Dodaj wariant przepisu (AI)”,
chcę upuścić jedno lub kilka zdjęć przepisu w trybie „Obraz”,
aby dopisać je do listy analizy bez szukania „Dodaj zdjęcia” i bez utraty formularza.

## Kontekst

Tryb „Obraz” na `/recipes/new/assist` i `/recipes/:id/edit/assist` przyjmuje dziś zdjęcia przyciskiem „Dodaj zdjęcia”, skrótem Ctrl+V, „Wklej ze schowka” i aparatem. Oba ekrany dzielą jeden szablon (`RecipeNewAssistPageComponent`; wariant tylko go rozszerza). Lista mieści do 5 zdjęć PNG, JPEG lub WebP, po najwyżej 10 MB, łącznie do 15 MB po kompresji. Pliki dopisują się na koniec. Kolejność zmienia się strzałkami. Analiza i jeden kredyt szkicu (`draft`) schodzą po „Dalej”.

Sekcja nie obsługuje upuszczenia pliku. Okładka dania w formularzu przepisu już przyjmuje jeden plik przeciąganiem i pokazuje „Upuść plik obrazu z dysku”, gdy gest nie niesie pliku. Gość nie wchodzi na te trasy (guard zalogowanego użytkownika). Free, Premium i administrator zostają przy obecnym dostępie do asysty.

## Zakres

1. Upuszczenie plików na sekcję zdjęć w trybie „Obraz” na obu ekranach dopisuje je tą samą ścieżką co wybór z dysku.
2. W trakcie przeciągania nad tą sekcją widać stan „upuść”: podświetlenie i krótki napis, bez zasłony na cały ekran.
3. Na tych dwóch ekranach upuszczenie pliku poza sekcją albo poza trybem „Obraz” nie otwiera go w przeglądarce i niczego nie zmienia w formularzu.
4. Napis strefy wspomina przeciąganie wielu plików obok Ctrl+V. Dotychczasowe przyciski zostają.
5. Testy jednostkowe gestu. Baza, uprawnienia wierszy i kontrakt analizy bez zmian.

## Poza zakresem

- Okładka dania (`RecipeImageUploadComponent`): nadal jeden plik, bez dopisywania do listy asysty.
- Zmiana kolejności przez przeciąganie miniaturek. Zostają strzałki.
- Przełączanie trybu upuszczeniem, pobieranie adresu obrazka ze strony, zapis zdjęć analizy do magazynu plików i ustawianie ich jako okładki.
- Nowa pula kredytów, zmiana limitu ról, zmiana momentu powstania przepisu albo wariantu (nadal dopiero po dalszym zapisie).
- Własny gest przeciągania na telefonie tam, gdzie przeglądarka go nie wysyła.

## Zależności

PS-100 (lista do pięciu zdjęć i te same limity), PS-92 (schowek), PS-93 (aparat), PS-64 (kredyt `draft` przy „Dalej”), PS-118 i PS-119 (ekran wariantu i tryb „Opis AI”). Komunikat gestu bez pliku jest taki jak przy okładce dania.

## Kryteria akceptacji

Sekcja zdjęć to blok trybu „Obraz”: wskazówka, pusta strefa albo lista z licznikiem oraz przyciski dodawania. Nagłówek karty, przełącznik źródła, baner kredytów i reszta strony do niej nie należą.

### Wejście plików

1. **Pusta sekcja.** *Given* zalogowany użytkownik (Free, Premium albo administrator) jest w trybie „Obraz” na „Dodaj przepis (AI)” albo „Dodaj wariant przepisu (AI)”, lista jest pusta i nie trwa analiza, *When* upuszcza na sekcję dwa pliki JPEG albo PNG, *Then* oba dopisują się w kolejności gestu, licznik pokazuje „2 / 5”, a w trakcie przeciągania sekcja jest podświetlona i widać „Upuść zdjęcia tutaj”. „Dalej” nie startuje analizy samym upuszczeniem.
2. **Lista już ma zdjęcia.** *Given* na liście są 1–4 gotowe zdjęcia, *When* użytkownik upuszcza kolejne poprawne pliki na dowolne miejsce sekcji (miniaturę, licznik, wskazówkę albo przyciski), *Then* pliki dopisują się na koniec, dotychczasowa kolejność zostaje, a strzałki nadal ją zmieniają. Upuszczenie nie zastępuje listy.
3. **Poza sekcją w trybie „Obraz”.** *Given* tryb „Obraz” i dowolna lista, *When* użytkownik upuszcza pliki na nagłówek, przełącznik źródła albo poza kartą, *Then* lista, tekst i link zostają bez zmian, przeglądarka nie otwiera pliku, a sekcja zdjęć się nie podświetla.
4. **Inny tryb źródła.** *Given* włączony jest „Tekst”, „Link URL” albo „Opis AI” i pola mają treść, *When* użytkownik upuszcza zdjęcie w dowolnym miejscu ekranu, *Then* tryb się nie zmienia, treść pól nie znika, plik nie wchodzi do analizy, a przeglądarka go nie otwiera.

### Odrzucenia i limity

5. **Mieszany gest.** *Given* tryb „Obraz” i miejsce na liście, *When* jeden gest niesie poprawne zdjęcie oraz plik innego formatu (np. GIF albo PDF) albo plik, który po tej samej kompresji co dziś przekracza 10 MB, *Then* poprawne zdjęcia wchodzą na listę, a odrzucone dostają dotychczasowe komunikaty formatu i zbyt dużego pliku.
6. **Gest bez pliku.** *Given* tryb „Obraz”, *When* użytkownik upuszcza na sekcję adres obrazka ze strony albo inny gest bez pliku, *Then* lista się nie zmienia, adres nie jest pobierany, a w sekcji widać „Upuść plik obrazu z dysku”. Taki gest poza sekcją albo poza trybem „Obraz” nie pokazuje tego napisu i niczego nie dodaje.
7. **Limit pięciu.** *Given* lista ma 4 zdjęcia, *When* użytkownik upuszcza 3 pliki, *Then* dochodzi tylko jedno, a widać dotychczasowy komunikat o maksymalnie 5 zdjęciach i pominięciu nadmiaru. *Given* lista ma już 5, *When* upuszcza kolejne, *Then* nic nie dochodzi i widać ten sam komunikat. Łączne 15 MB nadal ocenia „Dalej”, jak przy wyborze plików.

### Analiza, kredyty, dotychczasowe akcje

8. **W trakcie analizy.** *Given* po „Dalej” trwa analiza zdjęć, *When* użytkownik przeciąga albo upuszcza kolejne pliki, *Then* gest jest ignorowany, sekcja nie wchodzi w stan „upuść”, lista zostaje, a drugie żądanie nie startuje.
9. **Brak kredytów.** *Given* pula `draft` jest pusta, *When* użytkownik upuszcza poprawne zdjęcia w trybie „Obraz”, *Then* pliki wchodzą na listę, upuszczenie nie zużywa kredytu, a „Dalej” zostaje wyłączone tak jak dziś.
10. **Klik i przyciski.** *Given* pusta strefa albo lista, *When* użytkownik klika pustą strefę, „Dodaj zdjęcia”, „Wklej ze schowka”, aparat albo używa Ctrl+V, *Then* zachowanie jest dotychczasowe: klik pustej strefy tylko przygotowuje wklejenie, a przyciski zostają. Napis pustej strefy wspomina Ctrl+V i przeciąganie wielu plików; przy liście podpowiedź przy Ctrl+V też wspomina przeciąganie na sekcję.
11. **Bez regresji zapisu i okładki.** *Given* użytkownik dodał zdjęcia upuszczeniem, *When* klika „Dalej”, a potem zapisuje przepis albo wariant, *Then* powstają tak jak dziś, zdjęcia analizy nie trafiają do magazynu i nie stają się okładką, a jedno żądanie analizy zużywa 1 kredyt `draft` niezależnie od liczby zdjęć. Okładka w formularzu nadal przyjmuje jeden plik przeciąganiem.

## Przypadki brzegowe

- Podświetlenie obejmuje całą sekcję, gaśnie po wyjściu wskaźnika z niej i nie mruga przy przejściu między miniaturą a przyciskiem. Miniatury zostają widoczne. Nie ma pełnoekranowej zasłony.
- W trakcie kompresji pojedynczego zdjęcia kolejny gest nadal dopisuje pliki, o ile nie osiągnięto limitu i nie trwa analiza. „Dalej” jest wtedy nieaktywne, jak dziś.
- Przechwycenie dotyczy plików. Przeciągnięcie zaznaczonego tekstu do pola tekstu albo opisu działa jak dotychczas. Gest, który niesie jednocześnie plik i tekst, jest traktowany jak plik.
- Jeden plik w geście też się dopisuje. Ten sam plik upuszczony drugi raz nie jest odrzucany jako duplikat.
- Zmiana przełącznika źródła nadal czyści zdjęcia albo pola tak jak dziś. Samo upuszczenie przełącznika nie rusza.
- Gość nie wchodzi na asystę. Na telefonie zostają aparat i wybór pliku; przeciąganie jest dodatkiem tam, gdzie przeglądarka wysyła upuszczenie pliku.
- `?source=image` nadal otwiera tryb „Obraz”. Upuszczenie nie zmienia adresu strony.

## Decyzje i założenia

### Decyzje użytkownika

1. Upuszczenie dodaje zdjęcia tylko w trybie „Obraz”. W tekście, linku i opisie plik nie wchodzi do analizy i nic nie jest kasowane, a przeglądarka go nie otwiera.
2. Celem jest cała sekcja zdjęć, pusta albo z listą i przyciskami. Przy przeciąganiu się podświetla, a pliki dopisują się na koniec także przy 1–4 zdjęciach. Upuszczenie poza sekcją nic nie dodaje.

### Założenia

1. Historia dotyczy tylko trybu „Obraz” na obu ekranach asysty. Okładka dania zostaje bez zmian. Kolejność miniaturek zmienia się strzałkami, nie przeciąganiem kafelków. Kafelki nie są źródłem przeciągania.
2. Upuszczenie tylko dokłada pliki. Analiza i jeden kredyt szkicu schodzą po „Dalej”. Pula kredytu na generowanie zdjęcia dania się nie zmienia. Brak kredytów nie blokuje dodania plików.
3. Jeden gest może nieść wiele plików i dopisuje je. Zostają PNG, JPEG i WebP, najwyżej 5 zdjęć, 10 MB na plik, 15 MB łącznie, ta sama kompresja oraz te same komunikaty złego formatu, zbyt dużego pliku i nadmiaru.
4. Plik, który nie jest obrazem, jest pomijany, a poprawne zdjęcia z tego samego gestu wchodzą na listę. Adres obrazka ze strony nie jest pobierany. Prośba „Upuść plik obrazu z dysku” pojawia się tylko przy geście bez pliku upuszczonym na sekcję w trybie „Obraz”.
5. Kliknięcie pustej strefy dalej tylko przygotowuje Ctrl+V. Przyciski „Dodaj zdjęcia”, „Wklej ze schowka” i aparat zostają. Napis pustej strefy i podpowiedź przy liście wspominają przeciąganie wielu plików obok Ctrl+V. Stan „upuść” to podświetlenie sekcji i napis „Upuść zdjęcia tutaj”.
6. Na tych dwóch ekranach przeglądarka nie otwiera upuszczonego pliku. Poza trybem „Obraz” i poza sekcją dzieje się to bez komunikatu i bez podświetlenia. Przeciąganie tekstu do pól nie jest blokowane.
7. Przepis i wariant powstają tak jak dziś, dopiero po dalszym zapisie. Zdjęcia analizy nie trafiają do magazynu i nie stają się okładką. Baza, uprawnienia wierszy i kontrakt analizy bez zmian.
8. Przy pięciu zdjęciach sekcja nadal przyjmuje gest, nic nie dopisuje i pokazuje dotychczasowy komunikat limitu.

### Otwarte kwestie

- Testy jednostkowe nie sprawdzą, czy dana przeglądarka telefonu w ogóle wysyła upuszczenie pliku.
- Odcień podświetlenia bierze tokeny Material przy implementacji i nie zmienia zachowania z tej historyjki.

## Definition of Done

- Scenariusze 1–11 mają testy jednostkowe Vitest komponentu asysty (oba ekrany dzielą szablon): dopisanie na pustą sekcję i na listę, podświetlenie, upuszczenie poza sekcją, brak zmiany trybu tekstu, linku i opisu, mieszany gest, gest bez pliku, limit 5, ignorowanie w trakcie analizy, brak kredytu, klik pustej strefy oraz brak wywołania analizy samym upuszczeniem. Bez testów E2E i bez `deno test`, bo kontrakt i funkcje brzegu się nie zmieniają.
- `ng lint` i `ng build` przechodzą.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
