# PS-156 — plan implementacji widoków

## Warstwa bez zmian

Nie dotyczy: historyjka wprowadza wyłącznie kolumny danych, migrację istniejących
wierszy i jawne wartości w seedach. Nie zmienia ekranów, routingu, serwisów
Angular, DTO ani widoku szczegółów.

## Zakres implementacji

Implementacja widoków nie dodaje komponentów `pych`, sygnałów, `input()` /
`output()`, tras, stanów loading/error/empty ani zmian responsywności. Nie
zmienia menu, formularza przepisu, ekranu książki ani etykiet prezentowanych
użytkownikowi. Wybór pochodzenia przy wgraniu pozostaje osobną historyjką.

Plan API określa migrację i typy bazy; nie zmienia kontraktów odczytu. Frontend
ma nadal mapować dotychczasowe DTO bez nowych pól.

## Pokrycie scenariuszy i weryfikacja

Scenariusze 1–10 są pokryte w planie API przez migrację, seedy i testy SQL /
`deno test`. Po stronie widoków brak zachowania do przetestowania. Nie
uruchamiać Vitest dla niezmienionych komponentów i nie planować testów
Playwright ani przejścia w przeglądarce; dla tej historyjki weryfikacja ekranu
jest „nie dotyczy”.
