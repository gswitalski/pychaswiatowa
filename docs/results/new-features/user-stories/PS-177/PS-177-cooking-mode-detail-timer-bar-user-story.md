# PS-177: Pasek timerów na szczegółach przepisu

Źródło: [PS-177 — „Pasek timerów na szczegółach przepisu”](https://gswitalski.atlassian.net/browse/PS-177).

Slug: `cooking-mode-detail-timer-bar`.

Rodzic: [PS-170 — „Tryb gotowania krok po kroku”](https://gswitalski.atlassian.net/browse/PS-170).

## Cel

Jako osoba, która wyszła z trybu gotowania, chcę na szczegółach tego samego wariantu widzieć aktualne timery i wrócić do „Gotuj”, abym pilnował czasu bez zostawania na pełnym ekranie.

## Zakres

W zakresie:

- Pasek tylko na szczegółach tego wariantu, na `/recipes/…` i `/explore/recipes/…`.
- Każdy timer z lokalnego zapisu tego wariantu: działający z bieżącym czasem, wstrzymany z zamrożonym czasem i oznaczeniem wstrzymania, zakończony jako zakończony.
- Przyklejenie przy górze treści szczegółów, pod nagłówkiem strony, żeby nazwa i pozostały czas były widoczne także po przewinięciu do składników i kroków.
- Wejście z paska do „Gotuj” tego wariantu na zapamiętanym kroku, tak jak dzisiejszy przycisk „Gotuj”. Wejście zostaje na przyklejonym pasku.
- Istniejący przycisk „Gotuj” zostaje. Pauza, wznowienie, zatrzymanie, zamknięcie zakończonego, zmiana czasu, start nowego timera i „Zacznij od nowa” zostają w „Gotuj”.
- Ten sam dostęp co szczegóły i tryb: `user`, `premium`, `admin` oraz gość na publicznym przepisie.

Poza zakresem:

- Globalny pasek na planie, liście zakupów, książkach, explore, trybie „Gotuj” i innych stronach.
- Sterowanie timerem z paska. Pasek na planie, zakupach i książkach.
- Zapis na koncie, powiadomienia systemowe, zmiana RLS i kontraktów.
- Zmiana zapisu przepisów, ról, kredytów AI i płatności.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-171–PS-176 i PS-178 są zakończone. Szczegóły: `/recipes/:id-:slug` i `/explore/recipes/:id-:slug`, wspólny `RecipeDetailViewComponent`. Przycisk „Gotuj” jest w treści szczegółów; bez kroków `item` jest nieaktywny z informacją „Brak kroków do gotowania.” Wejście: `/recipes/{id}-{slug}/cooking` albo `/explore/recipes/{id}-{slug}/cooking`, z `?variant=`, jeśli był.
- U zalogowanego nagłówek strony (`pych-page-header`) jest przyklejony; u gościa nagłówka strony nie ma, a przyklejony jest nagłówek publiczny. Tryb „Gotuj” jest poza layoutami. FAB „Mój plan” i dolny pasek należą do App Shell zalogowanego; gość ma stopkę publiczną.
- Od PS-176 singleton `CookingProgressService` trzyma krok i timery wariantu w `localStorage` (`pycha:cooking-mode:progress:v1`). Stany: `running` / `paused` / `finished`. Limit 5. Zegar i sygnał działają także poza trybem. Szczegóły nie czytają tego zapisu i nie pokazują paska timerów.
- Notatka na szczegółach zgłasza niezapisane zmiany; zejście ze strony, w tym dzisiejsze „Gotuj”, pyta o potwierdzenie. Wejście na szczegóły zapisuje `recipe_detail_visits`. Historyjka nie woła API. RLS `recipes` bez zmian.

Zależności: PS-174, PS-176. PS-175 nie jest wymagane: pasek pokazuje każdy timer zapisu, także uruchomiony z propozycji.

## Kryteria akceptacji (Given–When–Then)

1. **Pasek z timerami zapisu.** *Given* szczegóły tego wariantu i w zapisie działający timer, *When* użytkownik jest na szczegółach, *Then* widzi pasek z nazwą, bieżącym pozostałym czasem i wejściem do „Gotuj”. Istniejący przycisk „Gotuj” zostaje.
2. **Wstrzymany i zakończony.** *Given* w zapisie wstrzymany timer, *When* szczegóły tego wariantu, *Then* pasek pokazuje zamrożony czas i oznaczenie wstrzymania. *Given* zakończony timer, *Then* pasek pokazuje go jako zakończony. Wznowienie zostaje w „Gotuj”.
3. **Przyklejenie.** *Given* pasek na szczegółach, *When* użytkownik przewija do składników i kroków, *Then* pasek zostaje przy górze treści, pod nagłówkiem strony u zalogowanego albo pod nagłówkiem publicznym u gościa, a nazwa i czas są nadal widoczne. Pasek nie zasłania trwale „Mój plan”, dolnego paska ani stopki.
4. **Wejście z paska.** *Given* pasek, *When* użytkownik klika wejście do trybu, *Then* otwiera się „Gotuj” tego wariantu na zapamiętanym kroku, na tej samej trasie i z tym samym `?variant=` co dzisiejsze „Gotuj”. Wejście z paska zostaje dostępne po przewinięciu.
5. **Zamknięcie i reset.** *Given* zakończony timer na pasku, *When* użytkownik wchodzi w „Gotuj” i zamyka timer albo używa „Zacznij od nowa”, *Then* po powrocie na szczegóły tego timera nie ma na pasku.
6. **Inny wariant i przepis.** *Given* timery wariantu A, *When* użytkownik otwiera szczegóły wariantu B albo innego przepisu, *Then* pasek timerów A się nie pokazuje. Timery A zostają w zapisie A i liczą dalej.
7. **Brak sterowania.** *Given* pasek na szczegółach, *When* użytkownik szuka pauzy, wznowienia, zatrzymania, zmiany czasu albo startu, *Then* tych akcji na pasku nie ma; są w „Gotuj”.
8. **Brak timerów i same stany.** *Given* brak timerów w zapisie, *Then* paska nie ma. *Given* same wstrzymane albo same zakończone, jeszcze niezamknięte, *Then* pasek zostaje.
9. **Gość i role.** *Given* gość na publicznym przepisie albo zalogowany `user`, `premium` albo `admin` z dostępem, *When* jest na szczegółach z timerami w zapisie, *Then* widzi ten sam pasek. Rola nie zmienia paska. Gość nie dostaje osobnego logowania.
10. **Odświeżenie, login i dwie karty.** *Given* pasek z działającym albo wstrzymanym timerem, *When* odświeżenie szczegółów, login albo logout z zachowanym dostępem albo druga karta, *Then* pasek czyta ten sam zapis i zegar. Pozostały czas działającego maleje; wstrzymany zostaje zamrożony.
11. **Koniec na szczegółach.** *Given* karta szczegółów na wierzchu, *When* timer dochodzi do zera, *Then* pasek przechodzi w stan zakończony, a sygnał gra według PS-176. W tle i przy zgaszonym ekranie sygnału nie ma; po powrocie widać zakończony timer bez spóźnionego dźwięku.
12. **Inna strona.** *Given* plan, lista zakupów, książki, explore, tryb „Gotuj” albo inna strona, *When* wariant ma timery, *Then* globalnego paska nie ma. Sygnał końca działa przy otwartej karcie; powrót zwykłą nawigacją.
13. **Brak kroków `item`.** *Given* przepis bez kroków `item` i timery nadal w zapisie, *When* szczegóły tego wariantu, *Then* „Gotuj” jest nieaktywne jak dziś, pasek może pokazać timery, a wejście z paska stosuje tę samą blokadę co przycisk.
14. **Ładowanie, błąd i dostęp.** *Given* ładowanie, błąd, brak dostępu albo utrata dostępu, *Then* paska nie ma, tak jak nie ma treści szczegółów. Zapis zostaje i wraca po ponownym dostępie.
15. **Niezapisana notatka.** *Given* niezapisana notatka na szczegółach, *When* zejście z paska do „Gotuj”, *Then* widać to samo pytanie o niezapisane zmiany co przy dzisiejszym „Gotuj”.
16. **Pomiar.** *Given* wejście na szczegóły, *When* szczegóły się pokazują, *Then* `recipe_detail_visits` zapisuje się jak dziś. Ta historyjka nie dodaje osobnego zdarzenia GA; miernik otwarcia trybu zostaje przy PS-171.

## Przypadki brzegowe

- Pasek dotyczy wyłącznie wariantu faktycznie pokazanego na szczegółach. Zmiana wariantu chowa pasek poprzedniego.
- Limit 5 z PS-174/PS-176 zostaje. Pasek pokazuje wszystkie timery zapisu tego wariantu, bez zwijania, które chowałoby nazwę albo czas. Przy pięciu timerach na wąskim ekranie pasek może urosnąć w pionie.
- Uszkodzony albo nieczytelny zapis lokalny działa jak brak timerów: paska nie ma (PS-176).
- Pauza, wznowienie, zatrzymanie, zmiana czasu i start nowego timera w „Gotuj” widać na pasku dopiero po powrocie na szczegóły.
- Gość z `/recipes/…` nadal trafia na explore. Pasek jest na tej trasie szczegółów, która faktycznie pokazuje przepis.
- Ktokolwiek w tej przeglądarce otworzy ten sam wariant i ma dostęp, widzi te same timery na pasku.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Pasek pokazuje każdy timer z zapisu tego wariantu: działający z bieżącym czasem, wstrzymany z zamrożonym czasem i oznaczeniem wstrzymania, zakończony jako zakończony. Wznowienie zostaje w „Gotuj”.
2. Pasek zostaje przyklejony przy górze treści szczegółów, pod nagłówkiem strony, więc nazwa i pozostały czas są widoczne także po przewinięciu do składników i kroków.

Runda 2: `BRAK_PYTAŃ`.

Decyzje z epiku i z Jiry:

- Pasek tylko na szczegółach tego samego wariantu. Nazwa i pozostały czas oraz wejście do „Gotuj”.
- Zakończony timer zostaje do zamknięcia w „Gotuj” albo przez „Zacznij od nowa”.
- Pauza, zatrzymanie, zmiana czasu i start nowego timera tylko w trybie.
- Bez globalnego paska, bez sterowania z paska, bez paska na planie, zakupach i książkach.

Założenia z analizy historyjki, włączone do zakresu:

- Dostęp jak do szczegółów i trybu: `user`, `premium`, `admin` oraz gość na publicznym przepisie. Rola nie zmienia paska. Gość nie dostaje osobnego logowania.
- Historyjka nie woła API, nie zapisuje postępu w bazie i nie zmienia RLS, ról, kredytów AI ani płatności. Pasek czyta ten sam lokalny zapis co PS-176 (`pycha:cooking-mode:progress:v1`), przypisany do `id` wczytanego wariantu, nie do konta i nie do trasy `/recipes` vs `/explore`.
- Pasek jest na obu trasach szczegółów (`/recipes/…` i `/explore/recipes/…`). Wejście z paska otwiera „Gotuj” tego wariantu na zapamiętanym kroku, tak jak dzisiejszy przycisk „Gotuj” (ta sama trasa i `?variant=`). Wejście do „Gotuj” zostaje na przyklejonym pasku, żeby po przewinięciu dało się wrócić do trybu bez wracania na górę strony.
- Przyklejenie: u zalogowanego pasek siada pod przyklejonym nagłówkiem strony szczegółów; u gościa nagłówka strony nie ma, więc pasek siada pod przyklejonym nagłówkiem publicznym, nadal u góry treści szczegółów. Pasek nie zasłania trwale „Mój plan”, dolnego paska ani stopki.
- Pasek dotyczy wyłącznie wariantu faktycznie pokazanego na szczegółach. Zmiana wariantu chowa pasek poprzedniego; timery poprzedniego zostają w jego zapisie i liczą dalej. Inny przepis nie pokazuje tych timerów.
- Brak timerów w zapisie: paska nie ma. Same wstrzymane albo same zakończone, jeszcze niezamknięte: pasek zostaje. Limit 5 z PS-174/PS-176 zostaje; pasek pokazuje wszystkie timery zapisu tego wariantu, bez zwijania, które chowałoby nazwę albo czas.
- Pauza, wznowienie, zatrzymanie, zamknięcie zakończonego, zmiana czasu, start nowego timera i „Zacznij od nowa” zostają w „Gotuj”. Pasek tylko pokazuje skutek zamknięcia albo resetu po powrocie na szczegóły.
- Istniejący przycisk „Gotuj” zostaje. Gdy nie ma kroków `item`, „Gotuj” jest nieaktywne jak dziś; jeśli w zapisie nadal są timery, pasek może je pokazać, a wejście z paska stosuje tę samą blokadę co przycisk.
- Ładowanie, błąd, brak dostępu i utrata dostępu: paska nie ma, tak jak nie ma treści szczegółów. Zapis zostaje i wraca po ponownym dostępie (PS-176).
- Odświeżenie szczegółów, login/logout z zachowanym dostępem i druga karta: pasek czyta ten sam zapis i zegar. Pozostały czas działającego timera maleje na pasku; wstrzymany zostaje zamrożony.
- Gdy timer kończy się na szczegółach przy karcie na wierzchu, pasek przechodzi w stan zakończony, a sygnał gra według PS-176. W tle i przy zgaszonym ekranie sygnału nie ma; po powrocie widać zakończony timer bez spóźnionego dźwięku.
- Globalnego paska nie ma na planie, liście zakupów, książkach, explore, trybie „Gotuj” ani innych stronach. Na innej stronie sygnał końca działa przy otwartej karcie; powrót zwykłą nawigacją.
- Niezapisana notatka na szczegółach: zejście z paska do „Gotuj” pyta o niezapisane zmiany tak jak dzisiejsze „Gotuj”.
- Ta historyjka nie dodaje osobnego zdarzenia GA. Miernik otwarcia trybu zostaje przy PS-171. Wejście na szczegóły nadal zapisuje `recipe_detail_visits` jak dziś.
- Przy pięciu timerach na wąskim ekranie pasek może urosnąć w pionie; dokładne zawijanie, kolejność, format czasu i napisy stanów (w tym wstrzymania i końca) zostają w planie widoków. Oznaczenia mogą brać te same stany co lista w trybie: działa, wstrzymany, zakończony.
- Miernik sukcesu: na szczegółach tego wariantu widać aktualne timery z zapisu (w tym wstrzymane) także po przewinięciu i da się wrócić do „Gotuj” na zapamiętanym kroku, bez sterowania timerem z paska.
- Zakres wyłączony: globalny pasek, sterowanie z paska, pasek na planie/zakupach/książkach, zapis na koncie, powiadomienia systemowe, zmiana RLS i kontraktów.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Zawijanie, kolejność, format czasu i napisy stanów zostają planowi widoków.

## Definition of Done

- Kryteria 1–16 spełnione. W przeglądarce sprawdzono pasek z działającym, wstrzymanym i zakończonym timerem, przyklejenie po przewinięciu, wejście z paska na zapamiętany krok, brak sterowania na pasku, zmianę wariantu, brak timerów, gościa na obu trasach, odświeżenie, login/logout z dostępem, dwie karty, brak globalnego paska na innej stronie oraz nieaktywne „Gotuj” bez kroków `item`. Szerokość 1280 i 375, bo przyklejenie i pięć timerów zmieniają układ. Dźwięk, wibracja i zgaszony ekran: jeśli automatyczna przeglądarka ich nie oddaje, `NIE_WYKONANO` z powodem.
- Testy Vitest obejmują pokazanie timerów zapisu (działa / wstrzymany / zakończony), brak paska bez timerów, pasek przy samych wstrzymanych albo zakończonych, osobny zapis wariantu, liczenie z zegara, wstrzymany czas zamrożony, wejście do „Gotuj” z tą samą trasą i `?variant=`, brak sterowania na pasku, blokadę wejścia bez kroków `item`, brak paska przy ładowaniu, błędzie i braku dostępu oraz to, że pasek nie pojawia się poza szczegółami.
- `deno test` nie jest wymagany, o ile historyjka nie zmienia funkcji Deno: odczyt zostaje na istniejących GET szczegółów.
- `npm run lint` i `npm run build` przechodzą bez błędów.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
