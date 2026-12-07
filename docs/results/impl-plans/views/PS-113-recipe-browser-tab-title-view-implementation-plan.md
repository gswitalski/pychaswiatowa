# PS-113 — plan implementacji widoków

## Cel i zakres

Ustawić tytuł dokumentu na „PychaŚwiatowa” dla całej aplikacji oraz na
przyciętą nazwę dania po udanym wyświetleniu szczegółu na trasach
`/recipes/:id-:slug` i `/explore/recipes/:id-:slug`. Nie zmieniać nagłówka
strony, `h1`, `pageTitle`, wariantów, manifestu ani metadanych SEO.

Implementacja dotyczy tylko frontendu i obejmuje GWT 1–9. Tytuł ma być
niezależny dla każdej karty, korzystać z Angular `Title` i nie wykonywać
dodatkowych żądań API.

## Etapy i pliki

1. **Stała marka i serwis tytułu**
   - zmienić statyczny `<title>` w `src/index.html` na dokładne
     „PychaŚwiatowa”;
   - dodać singleton w `src/app/core/services/` odpowiedzialny za
     `setBrandTitle()`, `setRecipeTitle(name)` i rozpoznanie, czy bieżąca
     nawigacja pozostaje w szczególe przepisu;
   - serwis używa Angular `Title`, ustawia pełną wartość po `trim` i przy
     pustej/null wartości zawsze wraca do marki;
   - na zakończeniu nawigacji do trasy innej niż oba kanoniczne szczegóły
     ustawia markę; nawigacja tylko po query params wariantu nie czyści
     istniejącej nazwy.
2. **Integracja ze szczegółem właściciela i publicznym**
   - w `RecipeDetailPageComponent` oraz
     `ExploreRecipeDetailPageComponent` ustawiać nazwę dopiero po przyjęciu
     aktualnej odpowiedzi i potwierdzeniu, że przepis jest wyświetlany,
     bez błędu, a `recipe.name.trim()` nie jest puste;
   - przy wejściu bez znanej nazwy, błędzie `400`/`403`/`404` lub innym
     błędzie, pustym/null `name` oraz opuszczeniu szczegółu ustawiać markę;
   - podczas przełączania wariantu zachować poprzednią nazwę, ponieważ
     istniejący przepis pozostaje w stanie; po odpowiedzi ustawić nazwę
     z tej odpowiedzi;
   - nie zmieniać computed `pageTitle`: nadal może zawierać
     `nazwa · wariant` i nie jest źródłem tytułu karty;
   - nie zmieniać normalizacji sluga, `requestId`, redirectu gościa ani
     parametrów API.
3. **Pozostałe trasy i fallback**
   - objąć marką pierwsze renderowanie, logowanie, formularze, listy,
     kolekcje, panel administratora i inne strony przez tytuł statyczny
     oraz reset serwisu przy nawigacji poza szczegół;
   - nie dodawać tytułów per-route, ponieważ PS-113 wymaga jednej marki
     poza szczegółem i nie rozszerza zakresu o nazwy ekranów.
4. **Testy Vitest**
   - dodać testy serwisu dla marki, nazwy po `trim`, pustej/null nazwy,
     przejścia poza szczegół oraz nawigacji query bez resetu;
   - rozszerzyć testy obu stron szczegółów o sukces właściciela i explore,
     markę przed odpowiedzią, błędy, pustą nazwę, opóźnioną odpowiedź
     starszego żądania i przełączenie wariantu bez migotania marki;
   - sprawdzić, że `pageTitle` nadal zachowuje dotychczasową wartość
     z wariantem, a tytuł dokumentu używa wyłącznie `recipe.name`;
   - dodać test statycznego `<title>` lub test integracyjny bootstrapu;
   - uruchomić właściwe testy Vitest, `ng lint` i `ng build`; bez E2E.

## Proponowany interfejs i reguły

Serwis tytułu powinien udostępniać małe API:

- `setBrandTitle(): void` — ustawia dokładnie „PychaŚwiatowa”;
- `setRecipeTitle(name: string | null | undefined): void` — ustawia
  `name.trim()` albo markę, gdy wynik jest pusty;
- subskrypcja `Router` resetująca tytuł po nawigacji poza kanoniczny
  szczegół przepisu.

Komponent strony wywołuje `setRecipeTitle` wyłącznie w ścieżce sukcesu
aktualnego `requestId`. `handleLoadError`, `handleInvalidId` i odpowiednik
dla pustej nazwy wywołują `setBrandTitle`. Nie czyścić tytułu przy samym
rozpoczęciu ładowania, jeśli poprzedni przepis nadal jest widoczny.

## Mapowanie kryteriów

- GWT 1–2: statyczny `<title>` i reset przy nawigacji poza szczegół.
- GWT 3–4: identyczna integracja obu stron szczegółów, bez roli w tytule.
- GWT 5: zachowanie tytułu podczas ładowania wariantu i aktualizacja po
  odpowiedzi bez `variant_name`.
- GWT 6–7: marka dla nieznanej nazwy, błędu i opuszczenia szczegółu.
- GWT 8: przekazanie całego `trim()` bez skracania ani wielokropka.
- GWT 9: brak zmian w manifeście, Open Graph i `meta description`.

## Założenia

- Najmniejsza wspólna warstwa to singleton `BrowserTabTitleService`
  w `core/services`, a nie nowy `TitleStrategy`: `TitleStrategy` nie ma
  dostępu do asynchronicznego stanu `recipe` bez dokładania resolverów.
- Rozpoznanie szczegółu opiera się na istniejących kanonicznych trasach
  z matcherów; legacy `/recipes/:id` i `/explore/recipes/:id` pozostaje
  ekranem normalizacji i pokazuje markę.
- Tytuł nie jest ustawiany z `pageTitle`, ponieważ ten tekst celowo może
  zawierać nazwę wariantu.
- Jeśli szybka nawigacja zmieni trasę przed odpowiedzią, `requestId`
  chroni przed starszym przepisem, a reset nawigacji chroni przed
  pozostawieniem jego tytułu.
- Wariant query nie jest traktowany jako opuszczenie szczegółu; tytuł
  pozostaje nazwą poprzedniego przepisu do czasu odpowiedzi.
- Zmiana `src/index.html` jest jedyną zmianą poza kodem komponentów,
  serwisem i testami. Manifest pozostaje „Pychaswiatowa”.

## Czynności ręczne

1. Otworzyć aplikację na stronie listy, logowania, formularza, kolekcji
   i panelu administratora. Potwierdzić dokładnie „PychaŚwiatowa”.
2. Otworzyć szczegół właściciela z nazwą „  Żurek  ”. Przed odpowiedzią
   i przy ładowaniu potwierdzić markę, po pokazaniu przepisu „Żurek”.
3. Otworzyć publiczny szczegół jako gość, użytkownik zalogowany i
   administrator. Potwierdzić ten sam tytuł bez roli i bez wariantu.
4. Przełączyć wariant przy widocznym „Żurek”. Potwierdzić, że tytuł nie
   mruga do marki i nie zawiera `· Wegańska`; po odpowiedzi nadal jest
   przyciętą nazwą dania.
5. Wymusić odpowiedź 400, 403 lub 404 oraz pustą/null nazwę. Potwierdzić
   „PychaŚwiatowa”, także gdy poprzedni przepis pozostał w pamięci strony.
6. Przejść ze szczegółu do listy, edycji i innej strony. Potwierdzić
   natychmiastowy powrót do marki.
7. Otworzyć przepis z bardzo długą nazwą. Potwierdzić w `document.title`
   pełną nazwę po `trim`, bez aplikacyjnego wielokropka.
8. Otworzyć drugą kartę z innym przepisem i potwierdzić niezależne
   `document.title` obu kart.
9. Potwierdzić, że manifest nadal zawiera `Pychaswiatowa` i że nie pojawiły
   się Open Graph ani `meta description`. Zapisać status jako `PASS`,
   `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.

## Definition of Done

- GWT 1–9 mają testy jednostkowe Vitest.
- `index.html` i obie strony szczegółów ustawiają wymagane wartości.
- `h1`, `pageTitle`, warianty, API i manifest zachowują dotychczasowe
  zachowanie.
- `ng lint` i `ng build` przechodzą.
- Nie dodano testów E2E ani zmian backendowych.
