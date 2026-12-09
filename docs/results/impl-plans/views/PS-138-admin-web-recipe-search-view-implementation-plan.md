# PS-138 — plan implementacji widoków

## Cel i routing

Rozszerzyć istniejącą stronę `/recipes/new/assist` o opcję
„Wyszukaj w internecie”, widoczną wyłącznie dla administratora. Opcja otwiera
dialog z instrukcją, wywołuje nowy endpoint API i po sukcesie przekazuje draft
do tego samego formularza `/recipes/new`. Asysta wariantu
`/recipes/:id/edit/assist`, tekst, obraz i link zachowują dotychczasowe
działanie.

Nie dodawać osobnej trasy ani guardu UI. Widoczność opiera się na aktualnej
roli `AuthService`, a serwer pozostaje źródłem prawdy i odrzuca żądania
nieadministracyjne.

## Pliki i komponenty

- `src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.ts/.html/.scss/.spec.ts`
- nowy dialog
  `src/app/pages/recipes/recipe-new-assist/components/recipe-web-search-dialog/`
  (`.ts`, `.html`, `.scss`, `.spec.ts`)
- `src/app/pages/recipes/services/ai-recipe-draft.service.ts`
- `src/app/pages/recipes/services/recipe-draft-state.service.ts`
- `src/app/pages/recipes/recipe-form/recipe-form-page.component.ts/.html/.scss/.spec.ts`
- `src/app/pages/recipes/recipe-form/components/recipe-image-upload/*`
  tylko jeśli potrzebne będzie podanie tymczasowego pliku do istniejącego
  komponentu
- `shared/contracts/types.ts` zgodnie z planem API

## Asysta administratora

W `RecipeNewAssistPageComponent`:

- rozszerzyć typ źródła o `web_search`;
- renderować toggle „Wyszukaj w internecie” tylko dla
  `authService.appRole() === 'admin'` i tylko gdy `isVariantAssist() === false`;
- nie pokazywać tej opcji premium, userowi ani gościowi;
- kliknięcie otwiera `MatDialog` z jednym polem tekstowym, limitem 500 znaków
  i licznikiem;
- walidować po `trim`: 3–500 znaków i co najmniej jedna litera;
- przy pustym/niepoprawnym polu nie wywoływać API i pozostać na asyście;
- podczas wyszukiwania zablokować dialog, toggle, powrót i drugi submit;
- pokazać spinner oraz komunikat inline po nieudanym odczycie/wyborze;
- po sukcesie wywołać `RecipeDraftStateService.setDraft`, przekazać kontekst
  wyszukania i nawigować do `/recipes/new`.

Dialog powinien używać Reactive Forms, OnPush, Material i atrybutów
accessibility. `Dalej` na stronie pozostaje zachowaniem istniejących źródeł;
dla `web_search` akcja jest wykonywana przez dialog, aby instrukcja nie
zajmowała stale formularza tekstowego.

## Stan draftu i formularz

Rozszerzyć tymczasowy kontekst `RecipeVariantDraftContext` albo wprowadzić
osobny `RecipeWebSearchDraftContext` o:

- `sourceUrl: string`;
- `sourceImage: File | null`;
- `sourceImageWarning: string | null`.

Stan ma TTL istniejącego draftu, nie trafia do URL, Storage ani bazy. Po
`consumeDraft()` powinien zostać wyczyszczony niezależnie od tego, czy
użytkownik zapisze przepis.

`RecipeFormPageComponent` po wejściu w trybie tworzenia:

- wypełnia istniejące pola draftem;
- ustawia widoczność `PUBLIC` wyłącznie dla kontekstu web search;
- zachowuje `PRIVATE` dla tekstu, obrazu i linku;
- przekazuje `sourceImage` do sekcji zdjęcia jako pending file;
- pokazuje krótką, nieedytowalną notatkę „Źródło: {URL}” przed zapisem;
- pokazuje ostrzeżenie, gdy zdjęcia nie dołączono;
- pozwala usunąć albo podmienić zdjęcie istniejącym komponentem;
- nie dodaje pola źródła i nie włącza automatycznego zapisu.

Należy rozdzielić „notatkę źródłową” od `user_recipe_notes`: nie wysyłać jej
do `CreateRecipeCommand`, opisu, wskazówek ani żadnego endpointu zapisu.
Po zapisaniu formularz używa istniejącego przepływu: tworzy przepis, a
następnie uploaduje pending `File`. Jeśli upload się nie powiedzie, przepis
pozostaje zapisany, a użytkownik dostaje istniejący komunikat o zapisie bez
zdjęcia.

## Usługa API i mapowanie błędów

`AiRecipeDraftService` doda metodę, np. `searchWebRecipe(instruction)`,
wywołującą `POST /ai/recipes/web-search-draft`. Nie używać metody
`generateDraft` z `source: text`, ponieważ admin-only, brak kredytów, URL
źródła i zdjęcie mają odmienny kontrakt.

Mapowanie:

- `400` — komunikat walidacji instrukcji;
- `401` — „Brak autoryzacji. Zaloguj się ponownie.”;
- `403` — komunikat braku uprawnień, bez ujawniania szczegółów roli;
- `422` — „Nie udało się znaleźć wiarygodnego przepisu. Spróbuj opisać
  poszukiwanie inaczej.”;
- `429/500` — standardowy komunikat błędu asysty.

Odpowiedź sukcesu zapisuje draft, URL i tymczasowy obraz w stanie nawigacji.
Konwersja base64 do `File` musi odrzucać MIME spoza JPEG/PNG/WebP oraz plik
większy niż 10 MB, nawet jeśli backend już wykonał walidację.

## Formularz, widoczność i zdjęcie

Wartość `PUBLIC` jest ustawiana przy przyjęciu draftu, ale użytkownik nadal
może przełączyć istniejące pole na `PRIVATE` lub `SHARED`. Nie modyfikować
semantyki widoczności ani formularza dla pozostałych trybów.

Komponent zdjęcia powinien dostać pending file przed pierwszym renderem
formularza albo otrzymać jawny input/metodę `setPendingFile`. Nie emulować
kliknięcia inputa i nie tworzyć osobnego uploadu. Existing `onSubmit()` ma
wykorzystać ten sam `pendingImageFile`, a obraz web search nie może uruchomić
generowania AI ani puli `image`.

## Testy Vitest

- toggle web search widoczny wyłącznie dla admina na nowym przepisie; ukryty
  na asyście wariantu, dla usera, premium i gościa — scenariusz **10**;
- dialog: walidacja trim/3–500/litera, pusty submit, licznik, focus,
  blokada podczas requestu i drugi klik — scenariusz **8**;
- serwis: właściwy endpoint/body, sukces, `401/403/422/429/500`, bez
  wywołania kredytów — scenariusze **1/9/10/11**;
- sukces: jeden draft, nawigacja do `/recipes/new`, pola po polsku,
  metadane, flaga frytkownicy, URL i obraz — scenariusze **1–3/7**;
- formularz: `PUBLIC` tylko po web search, `PRIVATE` dla text/image/url,
  możliwość przełączenia widoczności, pending image, usunięcie/podmiana,
  brak obrazu bez blokowania zapisu — scenariusze **4–6**;
- notatka z URL nie jest częścią `CreateRecipeCommand`, opisu, wskazówek ani
  `user_recipe_notes` — scenariusz **7**;
- pozostanie na asyście po błędzie/braku przepisu i brak wywołania formularza
  — scenariusz **9**;
- regresja istniejących trybów tekst/obraz/link oraz asysty wariantu;
- `ng lint`, `ng build`; bez Playwright/E2E.

## Responsywność i dostępność

- dialog ma maksymalną szerokość `calc(100vw - 32px)` i działa przy 375 px;
- przycisk wyszukiwania ma `aria-busy`, spinner i czytelną nazwę;
- komunikaty błędów i ostrzeżenia używają `role="alert"`/`aria-live`;
- po zamknięciu lub błędzie focus wraca do toggle’a;
- podczas requestu nie można zmienić źródła ani uruchomić drugiego żądania;
- adres źródła jest tekstem, nie aktywnym automatycznym zapisem ani ukrytym
  polem wysyłanym do backendu zapisu.

## Założenia

- Jedna opcja admina jest częścią istniejącej asysty, bez nowej strony
  i bez osobnego guarda.
- API zwraca jedną fotografię jako base64; frontend tworzy z niej `File` i
  korzysta z istniejącego uploadu po utworzeniu przepisu.
- `PUBLIC` jest wartością początkową, nie blokadą zmiany przez administratora.
- Brak zdjęcia nigdy nie odrzuca draftu ani zapisu.
- URL jest widoczny tylko w nietrwałej notatce formularza i nie jest
  automatycznie dopisywany do opisu.

## Czynności ręczne

Uruchomić aplikację i jako administrator przejść `/recipes/new/assist`:
sprawdzić widoczność opcji, dialog, instrukcję, sukces z obrazem i bez obrazu,
notatkę URL, widoczność `PUBLIC → PRIVATE/SHARED`, usunięcie/podmianę zdjęcia
oraz zapis bez automatycznego drugiego przepisu. Jako user/premium sprawdzić
brak opcji, a na asyście wariantu brak opcji niezależnie od roli. Sprawdzić
desktop 1280 px i układ dialogu przy 375 px, focus, klawiaturę, loading,
drugi klik i pozostanie na stronie po błędzie. Zapisać status jako `PASS`,
`FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
