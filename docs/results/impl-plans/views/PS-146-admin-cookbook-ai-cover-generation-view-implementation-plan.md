# PS-146 — plan implementacji widoków

## Cel i miejsce zmiany

Rozszerzyć istniejącą stronę `/admin/cookbooks/:id` o przycisk
„Generuj okładkę AI” oraz modalny podgląd wyniku. Widoczność nadal wynika z
admin-only trasy i stanu strony; backend pozostaje źródłem prawdy.

## Pliki i komponenty

- `src/app/pages/admin/admin-cookbooks/admin-cookbook-detail-page.component.ts/.html/.scss/.spec.ts`
- nowy `src/app/pages/admin/admin-cookbooks/admin-cookbook-ai-cover-dialog.component.ts/.html/.scss/.spec.ts`
- `src/app/core/services/admin-api.service.ts/.spec.ts`
- `shared/contracts/types.ts` zgodnie z planem API

Nie dodawać trasy, guarda, bezpośredniego dostępu do tabel ani Storage uploadu
z przeglądarki. Obraz przesyła wyłącznie `AdminApiService` do funkcji `admin`.

## Serwis i kontrakt widoku

Dodać metody `generateAiCookbookCover(id)` oraz
`saveAiCookbookCover(id, command)` wywołujące odpowiednio endpointy
`POST /admin/cookbooks/{id}/ai-cover/generate` i
`POST /admin/cookbooks/{id}/ai-cover`.

Generowanie korzysta po stronie API z Nano Banana (`gemini-3-pro-image-preview`)
przez istniejący klient Gemini i timeout 90 sekund; widok nie dodaje konfiguracji
dostawcy, klucza ani obsługi osobnego modelu.

W stronie dodać sygnały: `isGeneratingAiCover`, `isSavingAiCover`,
`aiCoverError` oraz referencję/fokus przycisku. Stan wyniku pozostaje wyłącznie
w dialogu i jest niszczony po zamknięciu lub ponowieniu. Nie zmieniać
`cookbook()` przed zatwierdzeniem.

## Przycisk i generowanie

W sekcji nagłówka, przy okładce i próbniku koloru, dodać przycisk widoczny
wyłącznie przy `pageState() === 'ready'` i załadowanej książce. Nie pokazywać
go w `loading`, `error` ani `not-found`. Kliknięcie najpierw wywołuje
`cancelEditing()`, otwiera dialog i uruchamia generowanie.

Podczas generowania:

- modal pokazuje `role="status"` z komunikatem ładowania;
- „Użyj tej okładki”, „Wygeneruj ponownie” i ponowne generowanie są wyłączone;
- drugi klik nie wysyła żądania;
- błąd dostawcy, brak klucza i timeout pokazują
  „Nie udało się wygenerować okładki.”, bez zmiany strony;
- po `401` nawigacja do logowania z `returnUrl`, po `403` do `/forbidden`,
  po `404` komunikat „Nie znaleziono książki.”.

## Dialog podglądu

Nowy standalone dialog Material ma nazwę
„Okładka wygenerowana przez AI”, szerokość `min(960px, calc(100vw - 32px))`
i maksymalną wysokość niewymagającą przewijania strony pod spodem. Podgląd
używa `object-fit: cover` i centralnego kadrowania 3:4, nakłada tytuł
wersalikami do trzech linii oraz podtytuł do dwóch, dokładnie jak istniejąca
karta okładki. Kolor pochodzi z odpowiedzi API; frontend nie oblicza go
ponownie.

Akcje:

- „Wygeneruj ponownie” zamyka/usuwa poprzedni URL obiektu i pobiera nowy
  wynik, bez zapisu;
- „Użyj tej okładki” wysyła MIME, base64 i obliczony `title_color`, blokując
  dialog do odpowiedzi;
- „Odrzuć”, Escape, krzyżyk i klik poza dialogiem nie wywołują API i oddają
  fokus przyciskowi generowania.

Base64 konwertować tylko do lokalnego `Blob`/URL do podglądu; przed zapisem
wysłać kontraktowe `data_base64`. Zwolnić URL obiektu przy ponowieniu,
odrzuceniu i zniszczeniu komponentu.

## Zapis i odświeżenie

Po sukcesie zapisu dialog zwraca `AdminCookbookDetailsDto`, strona aktualizuje
książkę i spis, zeruje błędy obrazu, zamyka modal i pokazuje
„Ustawiono okładkę książki.”. Dzięki `cover_recipe_id = NULL` istniejące
wiersze spisu automatycznie wracają do etykiety „Ustaw jako okładkę”.
Próbnik koloru korzysta z nowej wartości i zachowuje dotychczasowe
natychmiastowe zapisy.

Błąd zapisu pokazuje „Nie udało się zapisać okładki.”, zostawia podgląd i
pozwala ponowić zatwierdzenie. Przy błędzie `401/403/404` stosować obecne
mapowanie strony, bez optymistycznej zmiany okładki.

## Testy Vitest

Rozszerzyć testy strony i dialogu o scenariusze **1–12**: obecność przycisku
i stany strony (**1**), utratę szkicu (**2**), podgląd tytułu/podtytułu i
koloru (**2, 4**), brak zapisu przed zatwierdzeniem (**2, 5, 6**),
ponowienie/odrzucenie/fokus (**6, 12**), obliczenie koloru na canvasie,
fallback `#FFFFFF` i funkcję pomocniczą (**4, 6, 8**), blokady drugiego kliknięcia
(**9**), sukces i odświeżenie spisu (**5, 10**), błędy generowania i zapisu
(**7, 8**), brak książki i nawigację uprawnień (**7, 11**) oraz responsywność
i komunikaty ARIA (**10, 12**). Test serwisu ma sprawdzać obie ścieżki,
body i mapowanie błędów. Dostawca obrazu jest atrapą; bez E2E/Playwright.

Uruchomić `ng lint`, odpowiednie testy Vitest i `ng build`. Ręczne przejście
zmienionego ekranu wykonać osobno według konwencji, w 1280 px oraz poniżej
960 px.

## Założenia

- Dialog używa tej samej prezentacji 3:4 co istniejąca okładka. API zachowuje
  format obrazu zwrócony przez Nano Banana; centralne kadrowanie do 3:4 jest
  tylko wizualne, zgodnie z istniejącym `object-fit: cover`.
- Po otrzymaniu obrazu pomocnicza funkcja przeglądarkowa rysuje go na canvasie
  w kadrze 3:4, liczy średnią luminancję względną górnych około 40% i wybiera
  `#000000`/`#FFFFFF` według kontrastu WCAG 4,5:1. Przy błędzie dekodowania lub
  canvas zwraca `#FFFFFF`; admin może potem zmienić kolor próbnikiem.
- Modal pozostaje otwarty po błędzie generowania i zapisu; odrzucenie zawsze
  zostawia książkę, kolor i pliki bez zmian.
- Przycisk wymaga tylko stanu `ready` i zapisanej książki; pusty podtytuł,
  opis, spis lub brak poprzedniej okładki nie blokują akcji.
- Format obrazu pozostaje taki, jaki zwróci Gemini; nie zakładać 2:3 ani nie
  wykonywać dodatkowego kadrowania w przeglądarce poza `object-fit: cover`.

## Czynności ręczne

Uruchomić aplikację i jako administrator sprawdzić stronę książki: przycisk,
ładowanie, podgląd, kolor dla jasnej/ciemnej góry, ponowienie, odrzucenie,
Escape, fokus, zapis oraz powrót etykiet wierszy spisu. Powtórzyć przy
szerokości 1280 px i poniżej 960 px. Sprawdzić błędy dostawcy, brak
`GEMINI_API_KEY`, timeout 90 sekund i błąd zapisu. Jako user/premium/gość potwierdzić
brak przycisku lub odmowę po bezpośrednim wywołaniu. Zapisać status
`PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`; bez klucza wpisać
`NIE_WYKONANO (GEMINI_API_KEY)`.
