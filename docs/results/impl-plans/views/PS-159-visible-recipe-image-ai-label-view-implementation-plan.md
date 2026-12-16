# PS-159 — plan implementacji widoków

## Decyzja architektoniczna

Rozszerzyć istniejący `pych-recipe-image` o pochodzenie i stan błędu obrazu
oraz dodać współdzielony, mały komponent prezentacyjny etykiety, np.
`src/app/shared/components/recipe-image-ai-label/`. Komponent przyjmuje
`RecipeImageOrigin | null`, pokazuje wyłącznie dla działającego obrazu
`significant_modification` lub `full_visualization`, a zwraca pełne zdanie
widoczne i dostępne dla czytnika. Ikona oficjalna UE jest dekoracyjna
(`aria-hidden`); plik ikony należy umieścić w `public/` albo `src/assets/`
zgodnie z istniejącym sposobem dostarczania assetów.

Teksty:

- `significant_modification` — „Zdjęcie zmodyfikowane z wykorzystaniem AI”;
- `full_visualization` — „Wizualizacja potrawy wygenerowana przez AI”.

Nie używać tooltipa ani samej ikony jako jedynej informacji. Komponent nie
zmienia `src`, nie zapisuje tekstu w pliku i nie korzysta z kredytów.

## Współdzielone komponenty i dane

- `src/app/shared/components/recipe-card/`: dodać `imageOrigin` do
  `RecipeCardData`, mapperów oraz nazwy dostępnej linku. Renderować etykietę
  tylko obok faktycznie wyświetlanego `<img>`; po `error` wyzerować obraz i
  etykietę, a `aria-label` linku wrócić do nazwy przepisu.
- `src/app/pages/recipes/recipe-detail/components/recipe-image/`: przekazać
  pochodzenie i obsłużyć błąd ładowania tak, aby placeholder nie miał etykiety.
  `recipe-detail-view` podaje dane bieżącego wariantu.
- Warianty w szczególe i formularzu: `RecipeVariantSummaryDto` przenosi
  `image_origin`; miniatura formularza pokazuje etykietę przy podglądzie po
  zapisaniu/wybraniu pochodzenia, ale nie w oknie generatora ani w miniaturach
  importu przed powstaniem obrazu.

## Miejsca użycia

1. Karty i listy: listy prywatne, publiczne, eksploracja, strona główna,
   pulpit i ostatnio odwiedzane — przez `RecipeCardComponent` i mappery.
2. Szczegóły przepisu — przez `RecipeImageComponent`; przełączenie wariantu
   aktualizuje jednocześnie ścieżkę i etykietę.
3. Kolekcje — `collection-cover`, szczegół kolekcji i drzewo w sidebarze:
   użyć pochodzenia wskazanego przepisu, bez modelu pochodzenia kolekcji.
4. Szuflada planu — miniatura pokazuje pełne zdanie również w wąskim układzie.
5. Publiczny spis książki — użyć etykiety przy miniaturach przepisów, ale nie
   przy `cover_image_path` książki ani promocji okładki.
6. Admin — `admin-cookbook-detail-page` używa etykiety przy miniaturach
   przepisów publicznych, niepublicznych i usuniętych, jeśli obraz istnieje.
7. Formularz wariantów — obok podglądu obrazu, przy zachowaniu istniejących
   przycisków wyboru z PS-157; pochodzenie fotografii, puste lub brak pliku
   nie renderują etykiety.

## UX, responsywność i dostępność

Etykieta będzie elementem sąsiadującym z obrazem, a nie nakładką zasłaniającą
fotografię. Na szerokości 375 px w drzewie kolekcji i szufladzie planu pełne
zdanie ma się łamać i pozostać czytelne; dobrać rozmiar, `line-height`,
`overflow-wrap` i odstępy w Sass bez obcinania do samej ikony. Ikona ma
`aria-hidden="true"`, tekst jest zwykłym widocznym tekstem. Nazwa linku karty
zawiera zdanie tylko wtedy, gdy jego obraz jest aktualnie widoczny.

Stan `imageFailed` należy resetować przy zmianie danych wejściowych. Wszystkie
widoki zachowują własne placeholdery, loadingi, lazy loading i obsługę błędu;
po błędzie nie pozostaje osierocona etykieta.

## Testy Vitest

- komponent etykiety: oba teksty, wspólna ikona, dekoracyjność ikony, brak
  etykiety dla fotografii, `null` i nieznanej wartości;
- `recipe-card`: przekazanie pochodzenia, dostępna nazwa linku, zniknięcie
  etykiety i nazwy AI po błędzie obrazu;
- `recipe-image` i `recipe-detail-view`: etykieta bieżącego wariantu,
  placeholder bez etykiety oraz zmiana wraz z wariantem;
- mappery list, kolekcja, sidebar i plan: poprawne przeniesienie origin;
- `recipe-variants-section` i formularz: podgląd pochodzenia, brak etykiety
  w generatorze/importach i zachowanie przycisków PS-157;
- publiczna książka i admin cookbook: miniatura z origin, brak etykiety
  okładki książki, tabela admina i okno klasyfikacji bez obrazu.

Nie planować testów Playwright/E2E.

## Założenia planu widoków

1. Oficjalna ikona UE zostanie dostarczona jako lokalny asset zatwierdzony
   przez istniejący pipeline aplikacji; jeśli repozytorium nie ma właściwego
   pliku, implementacja doda asset z legalnego źródła wskazanego przez zespół,
   zamiast zastępować go ikoną Material.
2. Współdzielony komponent etykiety będzie używany w każdym miejscu obrazu,
   natomiast specjalistyczne komponenty nadal kontrolują URL, placeholder i
   błąd ładowania.
3. `image_origin` jest opcjonalny w starszych odpowiedziach podczas wdrażania;
   brak pola zachowuje obecny wygląd bez etykiety.
4. Etykieta nie jest renderowana przy okładce książki, promocji okładki,
   tabeli przepisów administratora ani oknie klasyfikacji bez obrazu.
5. Sprawdzenie przeglądarkowe po implementacji obejmie kartę i szczegóły jako
   gość, prywatny przepis właściciela, wąską miniaturę drzewa/szuflady, formularz
   oraz spis książki administratora przy szerokościach 1280 i 375 px.
