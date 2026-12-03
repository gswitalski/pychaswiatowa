# PS-121 — plan implementacji widoków: oznaczenie kolekcji jako ulubionej

## Zakres i założenia

Przełącznik pojawi się wyłącznie na liście „Moje kolekcje” i w nagłówku
szczegółów. Oba miejsca użyją metody API z planu
`PS-121-mark-collection-as-favorite-api-implementation-plan.md`.

Założenia:
1. Stan `is_favorite` będzie częścią `CollectionListItemDto` i
   `CollectionDetailDto`; nie powstanie osobny lokalny model duplikujący DTO.
2. Logika zapisu pozostanie w stronach, a komponenty prezentacyjne wyemitują
   zdarzenie z kolekcją lub żądanym stanem. Dzięki temu lista i szczegóły będą
   miały wspólną obsługę optymistycznego zapisu.
3. Przełącznik będzie przyciskiem Material z ikoną `favorite`/`favorite_border`,
   tekstem dostępnym „Ulubiona”, tooltipem zależnym od stanu i
   `aria-pressed`. Nie będzie drugiego wyróżnienia ani zmiany kolejności.
4. Podczas zapisu przycisk zostanie zablokowany; kolejne kliknięcia nie wyślą
   drugiego żądania. Po błędzie lokalny stan wraca do wartości sprzed kliknięcia.
5. Błąd 401 użyje istniejącego wzorca sesji i nawigacji do logowania z powrotem
   na bieżący adres; pozostałe błędy pokażą „Nie udało się zapisać. Spróbuj
   ponownie.”.
6. Formularze, sidebar, wyszukiwarka, dialog „Dodaj do kolekcji”, dolny pasek
   i landing/dashboard/explore nie dostaną żadnych zmian.
7. Poniżej 960 px zostanie użyty ten sam komponent i zachowanie CSS; nie powstaje
   osobny wariant mobilny.

## Routing i pliki

Routing pozostaje bez zmian:

- `/collections` ładuje `CollectionsListPageComponent`;
- `/collections/:id` ładuje `CollectionDetailsPageComponent`.

Planowane pliki:

- `src/app/core/services/collections-api.service.ts` — `setCollectionFavorite`.
- `src/app/pages/collections/collections-list/models/collections-list.model.ts`
  — ewentualne pola stanu zapisu.
- `src/app/pages/collections/collections-list/components/collection-list/*`
  — input/output, przycisk i stany disabled.
- `src/app/pages/collections/collections-list/collections-list-page.component.*`
  — aktualizacja optymistyczna, rollback, snackbar i obsługa 401.
- `src/app/pages/collections/collection-details/models/collection-details.model.ts`
  — `is_favorite` oraz stan zapisu.
- `src/app/pages/collections/collection-details/components/collection-header/*`
  — input/output i przycisk w nagłówku.
- `src/app/pages/collections/collection-details/collection-details-page.component.*`
  — aktualizacja optymistyczna, rollback, snackbar i obsługa 401.
- istniejące specyfikacje komponentów/serwisu lub nowe specyfikacje obok plików.

## Model interakcji

### Lista

`CollectionListComponent` otrzymuje kolekcje i emituje np. `toggleFavorite`
z `{ collection, nextValue }`. Przycisk zatrzymuje propagację i domyślną
nawigację, więc kliknięcie nie otwiera szczegółów; nazwa nadal nawiguje, a
„Edytuj” i „Usuń” zachowują obecne zdarzenia. `CollectionsListPageComponent`
przed wywołaniem API zapisuje poprzednią wartość, ustawia nową od razu i
oznacza konkretny rekord jako zapisywany. Sukces zachowuje stan; błąd przywraca
poprzedni stan i pokazuje komunikat.

### Szczegóły

`CollectionHeaderComponent` otrzymuje `name`, `description`, `isFavorite` oraz
stan zapisu i emituje żądany stan. Strona szczegółów aktualizuje tylko flagę
w swoim sygnale, bez przeładowania przepisów. Po sukcesie pozostawia stan;
po błędzie wykonuje rollback. Powrót na listę pobierze stan z API, więc nie
potrzebuje ręcznej synchronizacji między stronami.

### Stany i błędy

- loading listy/szczegółów pozostaje bez zmian; przełącznik pojawia się dopiero
  przy załadowanym rekordzie;
- `saving` blokuje tylko odpowiedni przełącznik i może pokazywać spinner lub
  stan wizualny bez zmiany układu;
- sukces nie wymaga dodatkowego komunikatu;
- błąd zapisu: snackbar „Nie udało się zapisać. Spróbuj ponownie.” i rollback;
- 401: rollback, „Sesja wygasła. Zaloguj się ponownie.” oraz przejście do
  logowania z `returnUrl` bieżącego adresu;
- 404 na szczegółach pozostaje istniejącym stanem „Nie znaleziono kolekcji.
  Być może została usunięta.”;
- empty/error/loading listy i pusta kolekcja pozostają jak dziś.

## Angular Material, dostępność i responsywność

- Użyć `MatButtonModule`, `MatIconModule`, `MatTooltipModule` i w razie potrzeby
  `MatProgressSpinnerModule` już zgodnie z importami komponentów.
- Przycisk ma `type="button"`, nazwę dostępną „Ulubiona”, dynamiczny tooltip
  „Oznacz jako ulubioną”/„Usuń z ulubionych” i `[attr.aria-pressed]`.
- Klawiatura korzysta z natywnego buttona; Enter/Spacja uruchamiają tę samą
  ścieżkę co kliknięcie.
- Nie używać kliknięcia na całym wierszu ani ikony dekoracyjnej jako jedynej
  informacji. Zachować kolejność alfabetyczną `name`.
- CSS ma umieścić kontrolkę przy akcjach listy i przy nazwie w nagłówku,
  z zachowaniem zawijania długich nazw/opisów; poniżej 960 px kontrolka nie
  znika i nie dodaje pozycji dolnego paska.

## Testy Vitest

Testy komponentów Angular muszą importować `zone.js` i
`zone.js/testing`, używać `NoopAnimationsModule`, `detectChanges()` po
interakcjach i natywnych asercji Vitest.

Pokrycie:

- scenariusz 1: lista pokazuje stan, `aria-pressed`, tooltip, klawiaturę,
  zatrzymanie na liście i brak wpływu na nazwę/edycję/usuwanie;
- scenariusz 2: nagłówek przełącza stan w obie strony, także dla pustej
  kolekcji, bez zmiany listy przepisów;
- scenariusz 3: dwie kolekcje zachowują niezależne stany;
- scenariusz 4: formularz nie ma przycisku, edycja zachowuje flagę;
- scenariusz 5: usuwanie i istniejące akcje pozostają bez regresji;
- scenariusz 6: sortowanie i miejsca bez akcji nie dostają nowej ikony;
- scenariusz 7: brak kontrolki w formularzu, sidebarze, wyszukiwaniu, dialogu
  i dolnym pasku; ten sam przycisk na szerokim i wąskim widoku;
- scenariusz 8: optymistyczny stan, rollback, komunikat i pominięcie drugiego
  kliknięcia;
- scenariusz 9: rollback, komunikat sesji i `returnUrl`;
- scenariusz 10: szczegół cudzej/nieistniejącej kolekcji zachowuje istniejący
  błąd;
- scenariusz 11: kontrolka jest dostępna dla właściwych ekranów użytkownika,
  nie dla gościa;
- scenariusz 12: stan z GET po odświeżeniu/wejściu ponownie, bez sekcji na
  landing/dashboard/explore;
- scenariusz 13: ponowne ustawienie tej samej wartości nie zmienia metadanych;
- scenariusz 14: flaga przepisu pozostaje niezależna.

Serwis API powinien mieć osobne testy poprawnego wywołania PUT, propagacji
401/404/500 i braku danych odpowiedzi. Nie planuje się testów E2E.

## Weryfikacja

```text
npm run test:run -- --runInBand
npm run lint
npm run build
```

Weryfikacja API jest opisana w planie endpointu; ten plan nie dodaje zmian
backendowych ani ręcznych konfiguracji.
