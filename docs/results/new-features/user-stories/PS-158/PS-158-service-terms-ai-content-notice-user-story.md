# PS-158: Uzupełnienie regulaminu serwisu

Źródło: [PS-158 — „Uzupełnienie regulaminu serwisu”](https://gswitalski.atlassian.net/browse/PS-158).

Slug: `service-terms-ai-content-notice`.

## Cel

Jako osoba czytająca regulamin chcę zobaczyć, czym jest wizualizacja i jakie są granice wariantu AI, diety oraz urządzeń, aby nie brać obrazu za zdjęcie ugotowanej potrawy i nie brać przepisu za poradę lekarza ani dietetyka.

## Zakres

W zakresie:

- Uzupełnienie istniejącego regulaminu serwisu (`/legal/terms`) o pięć tematów. Tekst jest projektem tej funkcji w epiku. Plan dopina brzmienie zdań; historyjka trzyma sens.
- Wizualizacja nie jest zdjęciem ugotowanej potrawy. Chodzi o obraz wygenerowany, w tym samym sensie co etykieta wizualizacji potrawy.
- Wariant AI może mieć błędy.
- Przy alergii i diecie użytkownik sprawdza skład. Zasada dotyczy alergii i diety, nie tylko słów celiakii, laktozy i cukrzycy.
- Urządzenia opisane w przepisie to sprzęt kuchenny. Użytkownik trzyma się instrukcji producenta.
- Treści przepisów i wariantów nie zastępują porady lekarza ani dietetyka.
- Przy publikacji zmienia się data „Ostatnia aktualizacja”. Data publikacji 28.02.2026 zostaje.

Poza zakresem:

- Regulamin subskrypcji, polityka prywatności, strona wydawcy, cennik, kasa i stopka. Nie dostają tego uzupełnienia i nie dostają nowej trasy.
- Osobna strona „Jak tworzymy treści”.
- Przegląd prawnika.
- Zmiana działania etykiet i rysowanie etykiet na ekranach.
- Techniczne znakowanie plików.
- Mocniejszy dopisek o diecie na ekranie wariantu AI. Zostaje w historyjce etykiety wariantu AI.
- Baner, mail i ponowna akceptacja regulaminu. Powiadomienie z wyprzedzeniem jest poza tym przyrostem.
- Poradnia i artykuł o zdrowiu.
- Osobny temat o zdjęciu tylko zmodyfikowanym przez AI.
- Dane firmy w nagłówku regulaminu.

## Zależności i stan obecny

Zależności kodowej nie ma. Przełącznika nie ma. Zapis pochodzenia (PS-156) i wybór pochodzenia przy wgraniu (PS-157) są już w produkcie; tekst regulaminu można było pisać równolegle z tym zapisem. Publikacja etykiet zdjęcia, okładki i wariantu AI wymaga, żeby uzupełniony regulamin był już na środowisku. Ta publikacja idzie razem z publikacją etykiet. Ta historyjka etykiet nie rysuje i ich obowiązku nie zdejmuje.

- Regulamin serwisu jest publiczny. Gość i zalogowany czytają ten sam plik `public/assets/legal/terms.md` na `/legal/terms`, w obu układach strony, bez wymogu roli. Osobny plik regulaminu subskrypcji jest na `/legal/subscription`.
- Data publikacji to 28.02.2026. Ostatnia aktualizacja to 04.11.2026.
- Sekcja „Funkcje AI” mówi, że wyniki AI mogą mieć błędy i wymagają weryfikacji, oraz że funkcje AI mają limity planów. Sekcja „Odpowiedzialność” zostawia przy usługodawcy wyłączenie skutków kulinarnych, alergii, nietolerancji i skutków zdrowotnych.
- Sekcja „Wymagania techniczne” wymaga urządzenia z dostępem do internetu, przeglądarki i adresu e-mail. To zdanie zostaje bez zmiany sensu. Nie opisuje sprzętu kuchennego z przepisu.
- Sekcja „Zmiany Regulaminu” zostaje: usługodawca może zmieniać regulamin, informuje w serwisie i w miarę możliwości mailem z wyprzedzeniem, a dalsze korzystanie po wejściu zmian w życie oznacza akceptację, o ile prawo nie wymaga innego trybu. Samo wstawienie tekstu tego punktu nie realizuje.
- Pięć tematów wchodzi do sekcji „Funkcje AI” albo bezpośrednio przy niej. Numer punktu wybiera plan.

## Kryteria akceptacji (Given–When–Then)

1. **Pięć tematów.** *Given* gość otwiera `/legal/terms`, *When* czyta uzupełniony regulamin, *Then* widzi pięć tematów: wizualizacja nie jest zdjęciem ugotowanej potrawy; wariant AI może mieć błędy; przy alergii i diecie sprawdza skład; sprzęt kuchenny z przepisu wymaga instrukcji producenta; przepisy i warianty nie zastępują porady lekarza ani dietetyka. Dotychczasowe zdania o błędach wyników AI i o limitach zostają. Sekcja o odpowiedzialności za alergie i skutki zdrowotne zostaje obok nowego tekstu. Data publikacji zostaje 28.02.2026, a data „Ostatnia aktualizacja” zmienia się przy tej publikacji.
2. **Regulamin subskrypcji.** *Given* uzupełnienie jest na `/legal/terms`, *When* gość otwiera `/legal/subscription`, *Then* pięciu tematów tam nie ma.
3. **Brak nowej strony.** *Given* uzupełnienie jest w regulaminie serwisu, *When* gość szuka strony o tym, jak powstają treści, *Then* osobnej strony i trasy „Jak tworzymy treści” nie ma. Polityka prywatności, strona wydawcy, cennik, kasa i stopka zostają bez tego uzupełnienia.
4. **Obowiązek etykiety.** *Given* etykiety zdjęcia, okładki i wariantu AI mają wejść dopiero po opublikowaniu tego regulaminu, *When* gość wchodzi na `/legal/terms`, *Then* to wejście etykiet nie rysuje i obowiązku etykiety nie zdejmuje.

## Przypadki brzegowe

- Zalogowany czyta ten sam regulamin co gość. Role i uprawnienia zostają.
- Zdanie o komputerze lub telefonie z internetem zostaje bez zmiany sensu. Nowy temat dotyczy sprzętu kuchennego opisanego w przepisie.
- Sprawdzanie składu jest zasadą dla alergii i diety. Nie zawęża się do celiakii, laktozy i cukrzycy. Mocniejszy dopisek na ekranie zostaje poza tą historyjką.
- Wizualizacja w regulaminie to obraz wygenerowany. Osobnego tematu o zdjęciu tylko zmodyfikowanym przez AI nie ma.
- Nie powstaje poradnia ani artykuł o zdrowiu.
- Wejście na regulamin nie pokazuje banera, nie wysyła maila i nie prosi o ponowną akceptację. Istniejący punkt o zmianach regulaminu zostaje. Samo opublikowanie tekstu nie jest poinformowaniem użytkowników z wyprzedzeniem.
- Brak etykiet na ekranach w tym przyroście jest oczekiwany.
- Poprawka prawnika po epiku może zmienić zdania. Pięć tematów i funkcje etykiet zostają.

## Decyzje i założenia

Runda pytań zakończona bez dodatkowych pytań. Poniższe punkty są założeniami historyjki.

Decyzje z opisu w Jirze:

- Regulamin można pisać równolegle z zapisem pochodzenia. Publikacja etykiet i uzupełnionego regulaminu idzie razem.
- Brzmienie zdań dopina plan. Sens pięciu tematów zostaje.

Założenia:

1. Pięć tematów wchodzi do sekcji „Funkcje AI” albo bezpośrednio przy niej. Plan wybiera numer punktu. Dotychczasowe zdania o błędach wyników AI i o limitach zostają. Sekcja o odpowiedzialności za alergie i skutki zdrowotne zostaje obok nowego tekstu.
2. „Urządzenia” to sprzęt kuchenny opisany w przepisie. Użytkownik ma trzymać się instrukcji producenta. Zdanie o komputerze lub telefonie z internetem zostaje bez zmiany sensu.
3. Sprawdzanie składu przy alergii i diecie jest zasadą regulaminu dla alergii i diety, nie tylko dla słów celiakii, laktozy i cukrzycy. Mocniejszy dopisek na ekranie zostaje w historyjce etykiety wariantu AI.
4. Zdanie, że treści nie zastępują porady lekarza ani dietetyka, dotyczy przepisów i wariantów. Nie powstaje poradnia ani artykuł o zdrowiu.
5. „Wizualizacja” to obraz wygenerowany, ten sam sens co etykieta wizualizacji potrawy. Osobnego tematu o zdjęciu tylko zmodyfikowanym przez AI nie dodajemy.
6. Historyjka trzyma sens pięciu tematów. Brzmienie zdań dopina plan. Późniejsza poprawka prawnika może zmienić zdania bez zmiany tematów i etykiet.
7. Przy publikacji zmienia się data „Ostatnia aktualizacja”. Data publikacji 28.02.2026 zostaje.
8. Regulamin subskrypcji, polityka prywatności, strona wydawcy, cennik, kasa i stopka zostają bez tego uzupełnienia i bez nowej trasy. Osobnej strony „Jak tworzymy treści” nie ma.
9. Brak zależności kodowej i brak przełącznika. „Opublikowany” znaczy, że uzupełniony regulamin jest już na środowisku, zanim użytkownicy dostaną etykiety. Ta historyjka etykiet nie rysuje i ich obowiązku nie zdejmuje.
10. Nie ma banera, maila ani ponownej akceptacji regulaminu. Istniejący punkt o zmianach regulaminu zostaje. Powiadomienie z wyprzedzeniem jest poza tym przyrostem.
11. Wejście na `/legal/terms` zostaje publiczne. Role i uprawnienia bez zmian.

## Otwarte kwestie

Nie wchodzą do tej funkcji:

- Przegląd prawnika poza epikiem.
- Techniczne znakowanie plików poza przyrostem.
- Punkt o poinformowaniu użytkowników o zmianie regulaminu. Sama publikacja tekstu go nie realizuje.
- Dane firmy w nagłówku regulaminu. Zostają bez zmian.

## Definition of Done

- Kryteria 1–4 spełnione: gość widzi pięć tematów w regulaminie serwisu, regulamin subskrypcji jest bez tego uzupełnienia, nie ma strony „Jak tworzymy treści”, a wejście w regulamin nie rysuje etykiet i nie zdejmuje ich obowiązku.
- Testy jednostkowe: Vitest sprawdza, że widok regulaminu serwisu ładuje `terms.md` z pięcioma tematami, a plik regulaminu subskrypcji tego uzupełnienia nie zawiera. `deno test` nie dotyczy, bo funkcja brzegowa się nie zmienia.
- `npm run lint` i `npm run build` przechodzą. Bez testów Playwright.
- Ekran `/legal/terms` sprawdzony w przeglądarce jako gość, szerokość 1280: widać pięć tematów, data publikacji zostaje 28.02.2026, data ostatniej aktualizacji jest zmieniona. `/legal/subscription` tego uzupełnienia nie pokazuje.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
