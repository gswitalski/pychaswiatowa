# PS-147 — plan implementacji widoków

## Cel i miejsce zmiany

Rozszerzyć istniejący ekran `/admin/cookbooks/:id` o akcję
„Generuj podtytuł i opis AI” oraz modalny, edytowalny podgląd pary wyników.
Generowanie i zapis pozostają chronione przez istniejącą trasę i backend
admina; ręczna edycja inline obu pól nadal działa.

## Pliki i komponenty

- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.ts/.html/.scss/.spec.ts`
  — przycisk, stany strony, otwieranie modala i odświeżenie danych.
- nowy `admin-cookbook-ai-text-dialog.component.ts/.html/.scss/.spec.ts`
  — generowanie, formularz podglądu, anulowanie i wspólne zatwierdzenie.
- `src/app/core/services/admin-api.service.ts/.spec.ts` — dwa wywołania
  funkcji `admin`.
- `shared/contracts/types.ts` — kontrakty zgodne z planem API.

Nie dodawać trasy, guarda, bezpośredniego dostępu do tabel ani zmian w
publicznym komponencie książki. Nie dodawać logiki AI ani sekretów do
przeglądarki.

## Serwis i kontrakt widoku

Dodać do `AdminApiService`:

- `generateCookbookAiText(id)` →
  `POST admin/cookbooks/{id}/ai-text/generate`, body `{}`;
- `saveCookbookAiText(id, command)` →
  `POST admin/cookbooks/{id}/ai-text`, body z `subtitle`, `description` oraz
  `expected_subtitle`/`expected_description`.

Dialog otrzymuje `cookbookId`, zapisany tytuł, podtytuł i opis. Wynik generowania
jest stanem tymczasowym dialogu. Strona nie zmienia `cookbook()` przed
zatwierdzeniem.

## Przycisk i generowanie

Przycisk jest widoczny wyłącznie, gdy `pageState() === 'ready'` i książka jest
wczytana. Podczas ręcznej edycji inline lub trwającego zapisu książki jest
nieaktywny, żeby nie odrzucić zmian. Kliknięcie otwiera modal i uruchamia
jedno generowanie. Sygnały strony/dialogu powinny rozdzielać:
`isGenerating`, `isSaving`, `error` oraz wersję żądania.

Podczas generowania:

- modal pokazuje `role="status"` i komunikat ładowania;
- drugi klik i ponowne żądanie są zablokowane;
- pola i zatwierdzenie są nieaktywne do otrzymania kompletnej pary;
- błąd pozostawia modal otwarty i udostępnia „Spróbuj ponownie”;
- `401` prowadzi do `/login` z `returnUrl`, `403` do `/forbidden`,
  `404` pokazuje „Nie znaleziono książki.”, a brak spisu wyjaśnia brak
  publicznych, nieusuniętych przepisów.

## Podgląd, walidacja i akcje

Po sukcesie dialog pokazuje dwa pola tekstowe po polsku: podtytuł i opis.
Walidacja działa lokalnie przy polach i przed zapisem:

- podtytuł: 0–150 znaków;
- opis: 0–500 znaków;
- licznik znaków, komunikat inline i `aria-describedby`;
- przekroczenie limitu blokuje zatwierdzenie, lecz nie usuwa poprawek.

Przed zatwierdzeniem „Anuluj”, Escape, zamknięcie modala i klik poza nim
zamykają bez wywołania zapisu. „Zapisz podtytuł i opis” wysyła oba pola
w jednym żądaniu, wraz z wartościami bazowymi. W trakcie tego żądania
blokuje się ponowne wysłanie i zamknięcie modala do wyniku zapisu.
Po `409` konfliktu dialog
pozostaje otwarty z poprawkami i wyjaśnieniem, że ręczna zmiana nastąpiła
wcześniej. Po innym błędzie również zachowuje poprawki i pozwala ponowić.

Po sukcesie dialog zwraca `AdminCookbookDetailsDto`; strona podmienia książkę
i spis, czyści błędy miniaturek/okładki i pokazuje komunikat sukcesu. Tytuł,
kolor, okładka, spis, flagi, publikacja i promocja pozostają bez zmian.

## Zgodność z ręczną edycją

Przycisk nie używa niezapisanej wartości tytułu z formularza — API pobiera
zapisany tytuł. Aktywną edycję inline administrator kończy jawnie istniejącym
przyciskiem zapisu lub anulowania przed otwarciem dialogu. Po zamknięciu bez
zapisu pola inline działają jak wcześniej. Jednoczesna
zmiana ręczna jest wykrywana przez `expected_*`, a nie rozstrzygana
optymistycznym nadpisaniem.

## Testy Vitest

Rozszerzyć testy strony, dialogu i serwisu zgodnie z GWT **1–10**:

- przycisk tylko w stanie ready, poprawne dane dialogu, brak działania na
  loading/error/not-found i blokada w aktywnej edycji inline: 1, 6;
- jedno żądanie, spinner, blokada drugiego kliknięcia i ponowienie po błędzie:
  1, 7;
- podgląd obu pól, niezapisane lokalne zmiany, limity 150/500, liczniki i
  blokada zatwierdzenia: 4;
- anulowanie, Escape i zamknięcie bez wywołania zapisu: 6;
- wspólny payload obu pól, wartości `expected_*`, blokada zamknięcia w
  trakcie zapisu, sukces i odświeżenie strony: 5;
- błąd zapisu, `409`, `401`, `403`, `404` z zachowaniem poprawek: 7, 8, 9;
- brak kwalifikujących przepisów i komunikat bez zapisu: 3;
- ręczna edycja po anulowaniu oraz brak wpływu na tytuł, okładkę, spis i
  flagi: 5, 6, 10;
- `AdminApiService` sprawdza metody, ścieżki, body i mapowanie błędów.

Uruchomić odpowiednie testy Vitest, lint i `npm run build`. Nie tworzyć ani nie
uruchamiać testów Playwright/E2E.

## Czynności ręczne po CI/staging

Po przejściu CI i istniejącym deployu staging sprawdzić w przeglądarce,
zgodnie z konwencją projektu:

1. Jako administrator, przy szerokości 1280 px: otwarcie przycisku, stan
   ładowania, poprawny podgląd, edycję obu pól, liczniki, anulowanie,
   ponowienie, Escape, błąd generowania, wspólny zapis i wynik po odświeżeniu.
2. Sprawdzić książkę z pustym spisem oraz spisem bez publicznych/nieusuniętych
   przepisów; potwierdzić brak zapisu. Sprawdzić długi spis oraz zachowanie
   po przekroczeniu limitu pola.
3. Ręcznie edytować pole inline przed i po anulowaniu dialogu. Zmienić pole
   równolegle w drugim oknie i potwierdzić komunikat konfliktu bez utraty
   ręcznego zapisu.
4. Powtórzyć przy szerokości poniżej 960 px. Jako user/premium/gość
   potwierdzić brak akcji albo odmowę po bezpośredniej próbie API.
5. Jeśli staging nie ma istniejącego `OPENAI_API_KEY`, oznaczyć
   `NIE_WYKONANO (OPENAI_API_KEY)`; nie tworzyć nowego sekretu. Dla każdej
   ścieżki zapisać `PASS`, `FAIL`, `NIE_WYKONANO` lub
   `WYMAGA_WERYFIKACJI`.

## Założenia

- Jeden dialog reprezentuje jedną propozycję i wspólne zatwierdzenie; AI nigdy
  nie nadpisuje pól automatycznie.
- Modal pozostaje otwarty po błędzie generowania, walidacji lub zapisu, a
  użytkownik nie traci ręcznych poprawek.
- Puste podtytuł i opis są poprawnymi wartościami zapisu, ale wynik AI musi
  zwrócić oba pola jako niepuste, kompletne teksty w limitach.
- Widok korzysta wyłącznie z istniejącego API admina i istniejącego mechanizmu
  komunikatów; nie wprowadza osobnej konfiguracji modelu ani sekretów.
- Po sukcesie odświeżenie danych z odpowiedzi backendu utrzymuje spójność z
  publicznym widokiem, który już wyświetla zapisane pola.

## Historia zmian wymagań

Brak zmian historyjki PS-147. Plan doprecyzowuje jedynie modal, komunikat
konfliktu ręcznej edycji, limity wejściowe/wyjściowe i ręczne sprawdzenie
responsywności.
