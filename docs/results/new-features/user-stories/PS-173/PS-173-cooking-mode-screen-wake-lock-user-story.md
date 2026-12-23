# PS-173: Utrzymanie ekranu w trybie gotowania

Źródło: [PS-173 — „Utrzymanie ekranu w trybie gotowania”](https://gswitalski.atlassian.net/browse/PS-173).

Slug: `cooking-mode-screen-wake-lock`.

## Cel

Jako osoba gotująca chcę, żeby ekran nie gasł w trakcie trybu, abym mógł czytać kroki bez ciągłego budzenia telefonu.

## Zakres

W zakresie:

- Włączenie utrzymania ekranu po udanym pokazaniu trybu z krokami i zwolnienie przy zejściu z trybu.
- Utrzymanie tylko w trybie gotowania, na obu trasach PS-171.
- Brak obsługi API, odmowa albo nieudane żądanie: tryb działa i pokazuje krótką informację, że ekran może zgasnąć.
- Ponowna próba po powrocie karty z tła; przy niepowodzeniu ta sama krótka informacja.
- Ten sam dostęp co tryb PS-171: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Utrzymanie ekranu na szczegółach i innych stronach.
- Powiadomienia systemowe.
- Zmiana decyzji produktowych przy braku obsługi na iPhonie.
- Przełącznik utrzymania, osobne pytanie o zgodę i komunikat sukcesu, gdy ekran jest utrzymywany.
- Timery, zapis lokalny, pasek na szczegółach, Fullscreen API.
- Zmiana zapisu przepisów, ról, kredytów AI, płatności, RLS i kontraktów.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171 (zakończone): tryb na `/recipes/:id-:slug/cooking` i `/explore/recipes/:id-:slug/cooking`, poza layoutami. Gość z `/recipes/…/cooking` trafia na explore. Odczyt z istniejących GET szczegółów z `record_visit=false`. Ekran: ładowanie, błąd, brak kroków `item` z powrotem na szczegóły, kroki, Wstecz/Dalej, wyjście.
- PS-172 (zakończone): składniki w trybie. Nie blokuje tej historyjki.
- W aplikacji nie ma Screen Wake Lock ani obsługi `visibilitychange`. Szczegóły i pozostałe strony nie utrzymują ekranu.
- PWA: `manifest.webmanifest` ma `display: standalone`; service worker jest wyłączony w trybie deweloperskim.
- PS-116: RLS na `recipes` bez zmian. Historyjka nie woła API.

Zależność: PS-171.

## Kryteria akceptacji (Given–When–Then)

1. **Obsługa utrzymania.** *Given* przeglądarka z obsługą utrzymania ekranu, *When* użytkownik wchodzi w „Gotuj” i tryb pokazuje kroki, *Then* ekran jest utrzymywany włączony przez czas trybu. Informacji o możliwym gaśnięciu nie widać.
2. **Wyjście.** *Given* aktywne utrzymanie w trybie, *When* użytkownik wychodzi do szczegółów przyciskiem wyjścia albo systemowym Wstecz z kroku 1, *Then* utrzymanie jest zwalniane.
3. **Brak obsługi albo odmowa.** *Given* przeglądarka bez obsługi albo z odmową utrzymania, *When* użytkownik wchodzi w „Gotuj”, *Then* tryb działa normalnie i widać krótką informację, że ekran może zgasnąć. Informacja nie blokuje nawigacji.
4. **Poza trybem.** *Given* użytkownik na szczegółach albo innej stronie, *When* nie jest w trybie, *Then* aplikacja nie utrzymuje ekranu.
5. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* otwiera „Gotuj”, *Then* utrzymanie działa tak samo. Rola nie zmienia zachowania. Gość nie dostaje osobnego logowania w trybie.
6. **Nawigacja kroków.** *Given* aktywne utrzymanie, *When* użytkownik używa Wstecz albo Dalej na ekranie albo systemowego albo przeglądarkowego Wstecz albo Dalej między krokami, *Then* utrzymanie zostaje.
7. **Odświeżenie i własny adres.** *Given* odświeżenie trybu albo otwarcie adresu trybu, *When* tryb ponownie pokazuje kroki, *Then* aplikacja znów włącza utrzymanie albo, przy braku obsługi lub odmowie, pokazuje tę samą krótką informację.
8. **Karta w tle.** *Given* utrata utrzymania, gdy karta trybu jest w tle, *When* użytkownik wraca do trybu, *Then* aplikacja ponawia próbę. Przy niepowodzeniu widać tę samą krótką informację. Przy udanej próbie informacja znika, jeśli była widoczna.

## Przypadki brzegowe

- Ładowanie, błąd wczytania i brak kroków `item` nie włączają utrzymania. Przy braku kroków tryb wraca na szczegóły jak w PS-171.
- Utrata dostępu i zniszczenie widoku trybu zwalniają utrzymanie tak jak wyjście.
- Przekierowanie gościa z `/recipes/…/cooking` samo w sobie utrzymania nie włącza.
- Gdy pierwsze żądanie nie przejdzie, a tryb nadal pokazuje kroki, kolejne dotknięcie albo klik w trybie może ponowić próbę. Udane ponowienie chowa informację.
- Dwie karty trybu są niezależne: każda utrzymuje ekran tylko wtedy, gdy ta karta jest widoczna.
- iPhone Safari / PWA: przed implementacją sprawdzenie na urządzeniu. Samo `navigator.wakeLock` nie wystarcza, gdy PWA zgłasza API i nie utrzymuje ekranu. Brak obsługi nie zmienia zakresu: tryb działa z tą samą krótką informacją.
- Baner Clickio i brak zgody nie blokują trybu ani utrzymania.
- Stany ładowania, błędu, braku dostępu i składników zostają jak w PS-171 i PS-172.

## Decyzje i założenia

Runda 1: `BRAK_PYTAŃ`. Nie było pytań do użytkownika.

Decyzje z epiku i z Jiry:

- Gość na publicznym przepisie ma to samo utrzymanie ekranu co zalogowany.
- Utrzymanie tylko w trybie gotowania. Brak obsługi: tryb działa z krótką informacją.
- Wynik sprawdzenia iPhone’a może dodać tylko komunikat; nie cofa PS-171 ani tej historyjki.
- Krótka informacja o możliwym gaśnięciu jest widoczna w trybie, bez blokowania nawigacji.

Założenia z analizy historyjki, włączone do zakresu:

- Włączenie po udanym pokazaniu kroków, także po odświeżeniu i z własnego adresu. Zwolnienie przy każdym zejściu z trybu.
- Informacja o gaśnięciu tylko wtedy, gdy utrzymanie nie działa. Gdy ekran jest utrzymywany, informacji nie ma. Użytkownik nie dostaje przełącznika ani osobnego pytania o zgodę.
- Dostęp, trasy i odczyt zostają jak w PS-171. Nowe tabele, migracje, RLS i kontrakty nie są potrzebne.
- Miernik zostaje przy PS-171: zdarzenie GA otwarcia trybu. Ta historyjka nie dodaje osobnego zdarzenia utrzymania.
- Dokładny napis i miejsce informacji zostają planowi widoków.
- Publiczne tabele zgodności nie zastępują sprawdzenia na iPhonie.

## Otwarte kwestie

- Przed implementacją sprawdzić na iPhonie Safari oraz PWA z ekranu głównego, czy ekran faktycznie zostaje włączony. Brak urządzenia: `NIE_WYKONANO` z powodem, bez zmiany zakresu.
- Napis i miejsce krótkiej informacji zostają planowi widoków.

## Definition of Done

- Kryteria 1–8 spełnione. W przeglądarce sprawdzono włączenie po wejściu w „Gotuj” na obu trasach, zwolnienie przy wyjściu i przy systemowym Wstecz z kroku 1, brak utrzymania na szczegółach, komunikat przy braku obsługi albo odmowie oraz ponowną próbę po powrocie karty z tła. Sprawdzono gościa na publicznym przepisie i zalogowanego. Przed implementacją sprawdzono iPhone Safari i PWA albo zapisano `NIE_WYKONANO` z powodem.
- Testy Vitest obejmują żądanie utrzymania po udanym pokazaniu kroków, brak żądania przy ładowaniu, błędzie i braku kroków `item`, zwolnienie przy wyjściu i zniszczeniu widoku, komunikat przy braku API albo odrzuconym żądaniu, brak komunikatu przy aktywnym utrzymaniu, ponowną próbę po powrocie widoczności oraz brak utrzymania poza stroną trybu.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
