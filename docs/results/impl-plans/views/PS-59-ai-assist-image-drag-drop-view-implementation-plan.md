# Plan implementacji widoku PS-59 — przeciąganie zdjęć do asysty AI

## 1. Zakres i istniejące punkty integracji

Zmiana dotyczy wspólnego standalone `RecipeNewAssistPageComponent`, używanego
przez `/recipes/new/assist` oraz przez `RecipeVariantAiAssistPageComponent`
dla `/recipes/:id/edit/assist`. Nie dodawać tras, guardów, komponentu API ani
osobnego komponentu listy. Istniejące `images`, `addFiles(files)`, limity,
kompresja, komunikaty, `isLoading()` i tryb `source() === 'image'` pozostają
źródłem prawdy.

Pliki:

- `src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.ts`
- `src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.html`
- `src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.scss`
- `src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.spec.ts`

## 2. Stan i obsługa zdarzeń

Dodać lokalny sygnał, np. `isDragOver`, oraz licznik zagnieżdżonych wejść albo
równoważny mechanizm, aby przejście między miniaturą, licznikiem i przyciskiem
nie powodowało migania. Stan aktywować wyłącznie, gdy:

- `source() === 'image'`,
- `!isLoading()`,
- zdarzenie niesie pliki (`dataTransfer.types` zawiera `Files`).

Obsłużyć na całej sekcji zdjęć (pusta strefa, lista, licznik, wskazówki i
przyciski):

- `dragenter` — zatrzymać domyślne zachowanie dla gestu pliku i wejść w stan
  „upuść”;
- `dragover` — `preventDefault()` i utrzymać stan;
- `dragleave` — opuścić stan dopiero po wyjściu poza sekcję;
- `drop` — `preventDefault()`, wyczyścić stan, a następnie przekazać
  `Array.from(event.dataTransfer.files)` do `addFiles(files)`.

Upuszczenie bez pliku na sekcji nie wywołuje `addFiles`; ustawia istniejący
komunikat `CLIPBOARD_IMAGE_UI_MESSAGES.noImage` (tekst „Upuść plik obrazu z
dysku”). Upuszczenie pliku i tekstu traktować jak gest pliku. W trakcie
kompresji `addFiles` nadal działa zgodnie z obecnym zachowaniem, a podczas
analizy gest ignorować i nie podświetlać sekcji.

Zabezpieczyć przed otwarciem pliku przez przeglądarkę poza strefą: dodać
obsługę `document:dragover` i `document:drop`, która wywołuje
`preventDefault()` tylko dla zdarzeń z plikami. Nie blokować przeciągania
zaznaczonego tekstu do pól. Globalny handler nie zmienia `source`, pól ani
listy; obsługuje także tryby `text`, `url` i `variant_instruction`.

## 3. Szablon i dostępność

Objąć istniejący pusty `.image-paste-area` oraz stan listy wspólnym kontenerem
drop zone, aby cały blok zdjęć był jedną strefą. Nie obejmować nagłówka karty,
przełącznika źródła, banera kredytów ani dolnego komunikatu strony. Zachować
przyciski „Dodaj zdjęcia”, „Wklej ze schowka” i aparat oraz ich działanie.

W stanie drag over:

- dodać klasę, np. `.image-drop-zone--dragover`;
- pokazać krótki napis `Upuść zdjęcia tutaj`;
- zachować widoczne miniatury i nie używać pełnoekranowej zasłony.

Poza stanem drag over pusty tekst i podpowiedź przy liście rozszerzyć o
informację o przeciąganiu wielu plików obok Ctrl+V. Atrybuty ARIA zachować;
stan wizualny nie może być jedyną informacją, a napis powinien być dostępny
dla czytnika. Po zmianie źródła lub rozpoczęciu analizy stan drag over musi
zostać wyzerowany.

W SCSS użyć wyłącznie tokenów `--mat-sys-*`, istniejących zaokrągleń i
responsywności. Podświetlenie ma obejmować kontener sekcji, nie całą stronę;
nie zmieniać wyglądu `RecipeImageUploadComponent`.

## 4. Zachowanie i błędy

- Poprawne pliki są dopisywane na końcu przez istniejące `addFiles`, więc
  zachowują kolejność gestu, nie zastępują listy i nadal podlegają limitom 5,
  10 MB na plik, 15 MB łącznie oraz istniejącej kompresji.
- Format, rozmiar i nadmiar są raportowane dotychczasowymi komunikatami;
  mieszany gest dodaje poprawne pliki i odrzuca pozostałe.
- Sam drop nie uruchamia `onNext`, analizy ani pobrania kredytu.
- Upuszczenie na nagłówek, przełącznik lub poza kartę nie zmienia formularza,
  nie podświetla sekcji i nie otwiera pliku.
- Upuszczenie w `text`, `url` lub `variant_instruction` nie zmienia trybu i
  treści pól.
- Okładka dania, kolejność przez strzałki, `?source=image`, zapis draftu,
  ekran wariantu oraz istniejące akcje kliknięcia i Ctrl+V pozostają bez zmian.

## 5. Testy jednostkowe Vitest

Rozszerzyć istniejący `recipe-new-assist-page.component.spec.ts`, testując
metody komponentu i zdarzenia DOM z `DataTransfer`/`FileList`; nie dodawać
E2E. Pokryć scenariusze GWT:

- 1–2: drop dwóch plików na pustą sekcję i drop na listę dopisujący na końcu,
  licznik oraz brak wywołania analizy;
- 3–4: drop poza sekcją i w każdym innym trybie nie zmienia stanu, a globalny
  handler blokuje otwarcie pliku;
- 5–7: gest mieszany, brak pliku, limit pięciu i właściwe komunikaty;
- 8–9: brak podświetlenia i ignorowanie drop podczas analizy oraz możliwość
  dodania bez kredytów;
- 10: zachowanie istniejących kliknięć, przycisków i Ctrl+V;
- 11: istniejący przepływ `Dalej` nadal wysyła jeden draft i nie dotyka
  okładki.

Dodatkowo sprawdzić: enter/leave bez migania między dziećmi, wyzerowanie stanu
po dropie i zmianie trybu, drop pliku z tekstem, drop po osiągnięciu limitu,
brak blokowania przeciągania tekstu oraz klasę i napis stanu drag over.

## 6. Weryfikacja

Uruchomić:

```text
npm run test:run -- src/app/pages/recipes/recipe-new-assist/recipe-new-assist-page.component.spec.ts
npm run lint
npm run build
```

Nie uruchamiać ani nie planować testów E2E. Ręcznie sprawdzić desktopowy drop
jednego i wielu plików, drop poza strefą, zmianę trybu, stan analizy oraz
widok wariantu; telefon pozostaje obsługiwany przez picker i aparat.

## 7. Założenia

1. Cała sekcja zdjęć, włącznie z przyciskami, jest jedną strefą; nowe pliki
   zawsze trafiają na koniec.
2. Do wykrycia gestu wystarcza `DataTransfer.types`/`files`; brak własnego
   gestu mobilnego i brak obsługi URL obrazka.
3. Globalne zapobieganie domyślnej akcji dotyczy wyłącznie gestów z plikiem,
   aby przeciąganie tekstu pozostało natywne.
4. Komunikat „Upuść plik obrazu z dysku” jest używany tylko dla dropu bez
   pliku na aktywnej sekcji, zgodnie z istniejącym komunikatem schowka.
5. Nie zmieniamy kontraktu analizy, limitów, ról, kredytów, tras ani zachowania
   okładki; plan API zawiera wyłącznie formalne „Nie dotyczy”.
