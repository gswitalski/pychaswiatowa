# PS-185: Korekta edytorska istniejącego przepisu

Źródło: [PS-185 — „Korekta edytorska istniejącego  przepisu”](https://gswitalski.atlassian.net/browse/PS-185).

Slug: `existing-recipe-ai-editorial-correction`.

Typ w Jirze: Story.

## Cel

Jako właściciel przepisu chcę jednym przyciskiem obok edycji uruchomić korektę edytorską AI według reguł szkicu portalu, przejrzeć wynik w formularzu i dopiero wtedy zapisać, abym doprowadził już zapisany przepis do języka i formatu portalu bez ręcznego przepisywania.

## Zakres

W zakresie:

- Przycisk korekty obok ikony „Edytuj przepis” na szczegółach własnego, aktualnie otwartego wariantu: `/recipes/…` i `/explore/recipes/…`. Widzi go każdy właściciel (`user`, `premium`, `admin`), także konto Free. Działa dla przepisu prywatnego, współdzielonego i publicznego.
- Po kliknięciu system koryguje bieżący wariant AI według reguł szkicu portalu: język i format, uzupełnienie pustych czasów, porcji, diety, kategorii, tagów, kuchni i trudności, przepisanie opisu według zasad szkicu, tłumaczenie na polski gdy treść nie jest po polsku. Składniki i kroki zmieniają się tylko językiem i układem. Wskazówki: poprawa języka istniejących, bez dopisywania nowych. Pola już wypełnione zostają. Nazwa rodziny, nazwa wariantu, widoczność, zdjęcie oraz flagi Termorobot, Grill i Air fryer bez zmian z AI.
- Jedna udana korekta zużywa 1 kredyt puli szkicu. Administrator-właściciel bez limitu, jak przy szkicu. Przy braku kredytów klik nie uruchamia AI i pokazuje ten sam dialog wyczerpania co asysta przy `402`.
- Po udanej korekcie otwiera się formularz edycji tego wariantu z nową treścią i krótką listą zmian AI (do 5 punktów, jak przy „Opisie AI”). Zapis do bazy dopiero po „Zapisz zmiany” przez istniejące `PUT /recipes/{id}`. „Anuluj” wraca bez zmiany zapisanego przepisu. Kredyt zostaje zużyty także bez zapisu formularza.
- Nieudana korekta zwraca kredyt i nie zmienia przepisu. Przepis usunięty jest niedostępny. Ponowne uruchomienie ze szczegółów jest możliwe i znów zużywa 1 kredyt, jeśli się uda.
- Korekta w tym zakresie nie dostaje etykiety AI dla czytelnika. `text_origin` i `diet_warning` wariantu z „Opisu AI” po zapisie zostają bez zmian. Po zapisie publiczny przepis od razu pokazuje nową treść.

Poza zakresem:

- `/admin/recipes`, lista „Moje przepisy”, tryb gotowania, korekta cudzego przepisu przez administratora.
- Zmiana składników i kroków poza językiem i układem; dopisywanie wskazówek; nadpisywanie już wypełnionych metadanych; zmiana nazwy rodziny, nazwy wariantu, widoczności, zdjęcia i flag urządzeń.
- Automatyczny zapis bez akceptacji w formularzu; nowa pula kredytów; etykieta AI dla czytelnika; ślad pomocy redakcyjnej (PS-162).
- Korekta wszystkich wariantów rodziny naraz; poprawa wstecz bez kliknięcia właściciela.
- Testy E2E.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- Ikona edycji jest w `pych-recipe-detail-view` przy `headerMode === 'ownerActions'`. Na explore ten tryb jest tylko dla właściciela. Na `/recipes/…` nagłówek zawsze ma `ownerActions`; `onEdit` wymaga właściciela. Lista admina linkuje do explore. „Moje przepisy” i tryb gotowania nie mają ikony edycji.
- Formularz `/recipes/:id/edit`: „Zapisz zmiany” woła `PUT /recipes/{id}`; „Anuluj” wraca na szczegóły bez zapisu. Lista „Co zmieniło AI” jest dziś tylko przy „Opisie AI” (`changes_summary`, do 5 punktów).
- PUT wymaga JWT; własność sprawdza Edge Function i RPC `update_recipe_with_tags`. Zapis `name` aktualizuje `recipe_families` i trigger kopiuje nazwę na warianty. `text_origin` i `diet_warning` nie są w body PUT.
- RLS `recipes`: SELECT dla `authenticated` (własny albo `PUBLIC`). Brak polityk zapisu z konta.
- Szkic: `POST /ai/recipes/draft`, pula `draft`, rezerwacja i zwrot jak dziś. Admin bez limitu. Dialog wyczerpania otwiera się przy `402`.
- Reguły szkicu: polski, opis PS-34, format składników i kroków, wskazówki ze źródła, metadane. PS-184: łyżeczki i ułamki Unicode. PS-161: etykieta wariantu z „Opisu AI”.

Zależności: US-005 (edycja), US-036 / PS-91 (szkic), PS-34 (opis), PS-64 (kredyty), PS-108 / PS-109 (rodzina i warianty), PS-116 (RLS), PS-118 / PS-119 (lista zmian AI), PS-161 (etykieta „Opisu AI”), PS-184 (jednostki).

## Kryteria akceptacji (Given–When–Then)

Wspólna reguła korekty, o ile scenariusz nie mówi inaczej: AI stosuje reguły szkicu portalu do bieżącego wariantu; uzupełnia tylko puste czasy, porcje, dietę, kategorię, tagi, kuchnię i trudność; może przepisać opis; tłumaczy na polski, gdy treść nie jest po polsku; składniki i kroki zmienia tylko językiem i układem; nie zmienia nazwy rodziny, nazwy wariantu, widoczności, zdjęcia ani flag Termorobot, Grill i Air fryer.

1. **Przycisk właściciela.** *Given* właściciel (`user`, `premium` albo `admin`) ogląda szczegóły własnego przepisu na `/recipes/…` albo `/explore/recipes/…`, *When* strona się pokazuje, *Then* obok ikony „Edytuj przepis” jest przycisk korekty edytorskiej. *Given* gość, inny zalogowany użytkownik albo administrator przy cudzym przepisie, *When* ogląda ten sam przepis tam, gdzie w ogóle go widzi, *Then* przycisku korekty nie ma. Przycisku nie ma na `/admin/recipes`, na liście „Moje przepisy” ani w trybie gotowania.
2. **Udane uruchomienie.** *Given* właściciel z kredytem szkicu (albo administrator) klika przycisk, *When* korekta się udaje, *Then* otwiera się `/recipes/{id}/edit` z treścią po korekcie i krótką listą zmian AI. Zapisany przepis w bazie jeszcze się nie zmienia. Widać stan ładowania; ponowny klik w trakcie nie startuje drugiej korekty.
3. **Zakres treści.** *Given* przepis z błędami języka i formatu, pustym opisem albo opisem poza zasadami szkicu, *When* korekta się udaje, *Then* formularz pokazuje poprawiony język i układ, opis według zasad szkicu oraz — gdy trzeba — treść po polsku. Składniki i kroki zostają tymi samymi pozycjami i czynnościami. Istniejące wskazówki mogą dostać poprawiony język; nowych wskazówek nie przybywa.
4. **Puste i wypełnione pola.** *Given* część czasów, porcji, diety, kategorii, tagów, kuchni albo trudności jest pusta, a część wypełniona, *When* korekta się udaje, *Then* puste pola mogą zostać uzupełnione, a wypełnione zostają bez zmiany wartości. Flagi Termorobot, Grill i Air fryer zostają jak przed korektą, także gdy treść wspomina urządzenie.
5. **Pola poza AI.** *Given* formularz po korekcie, *When* właściciel go przegląda, *Then* nazwa rodziny, nazwa wariantu, widoczność i zdjęcie są takie jak przed korektą. Późniejszy ręczny zapis nowej nazwy rodziny nadal zmienia nazwę wszystkich wariantów, jak dziś.
6. **Zapis po akceptacji.** *Given* formularz po udanej korekcie, *When* właściciel klika „Zapisz zmiany”, *Then* zapis idzie przez `PUT /recipes/{id}`, szczegóły pokazują nową treść, a przy przepisie publicznym ta treść jest od razu widoczna dla czytelnika. Normalizacja składników po zapisie działa jak dziś.
7. **Anulowanie.** *Given* formularz po udanej korekcie, *When* właściciel klika „Anuluj”, *Then* wraca bez zmiany zapisanego przepisu. Kredyt za tę udaną korektę zostaje zużyty.
8. **Kredyty i Free.** *Given* właściciel Free, Premium albo inny nie-admin bez pozostałego kredytu szkicu, *When* klika przycisk, *Then* AI się nie uruchamia i widać ten sam dialog wyczerpania puli szkicu co asysta przy `402`. Przycisk jest widoczny także na koncie Free z kredytem; udana korekta zużywa 1 kredyt szkicu. Administrator-właściciel nie traci kredytu.
9. **Niepowodzenie.** *Given* korekta kończy się błędem modelu, sieci albo odrzuceniem wyniku, *When* operacja się kończy, *Then* kredyt wraca (poza administratorem), przepis zostaje bez zmian, formularz edycji się nie otwiera, a właściciel widzi komunikat błędu na szczegółach.
10. **Brak dostępu i usunięcie.** *Given* przepis usunięty albo wywołanie korekty przez osobę, która nie jest właścicielem, *When* żądanie dochodzi do serwera, *Then* korekta się nie udaje, kredyt nie zostaje zużyty na stałe, a zapisany przepis się nie zmienia. Gość bez JWT nie uruchamia korekty.
11. **Ponowienie i wariant.** *Given* rodzina z kilkoma wariantami, *When* właściciel koryguje aktualnie otwarty wariant, *Then* zmienia się tylko treść tego wariantu w formularzu; pozostałe warianty zostają. Po powrocie na szczegóły ponowne kliknięcie znów uruchamia korektę i przy sukcesie zużywa kolejny 1 kredyt.
12. **Etykiety i pochodzenie.** *Given* zwykły przepis albo wariant z „Opisu AI”, *When* właściciel zapisuje korektę, *Then* czytelnik nie dostaje nowej etykiety AI z tej korekty. `text_origin` i `diet_warning` zostają takie jak przed zapisem. Ślad PS-162 nie powstaje.

## Przypadki brzegowe

- Przepis już zgodny z regułami: korekta i tak może przejść; lista zmian może być krótka albo pusta; kredyt przy sukcesie zostaje zużyty.
- Pusty opis: AI może napisać opis według zasad szkicu. Puste wskazówki zostają puste.
- AI nie umie uzupełnić pustego pola: pole zostaje puste; właściciel może je uzupełnić ręcznie przed zapisem.
- Kategoria z AI bez dopasowania do istniejącej kategorii: pole kategorii zostaje puste, jak przy szkicu.
- Właściciel może poprawić dowolne pole w formularzu przed zapisem, w tym nazwę, widoczność i zdjęcie — to zwykła edycja, nie wynik AI.
- Odświeżenie formularza albo wejście na edycję bez zapisu: baza ma starą treść; kredyt za udaną korektę już jest zużyty.
- Przepis usunięty w trakcie korekty: wynik nie otwiera zapisu usuniętego przepisu; nieudana albo niedokończona korekta nie zostawia zmiany w bazie; kredyt wraca, gdy korekta się nie uda.
- `GET /recipes/{id}` oddaje też cudzy przepis `PUBLIC`; przycisk i tak zależy od właściciela, a zapis i korekta wymagają własności po stronie Edge Function.
- Równoległa ręczna edycja: zapis formularza nadpisuje treść tak jak dzisiejsze `PUT`.
- Model może czasem złamać regułę szkicu. Właściciel widzi wynik w formularzu i akceptuje albo anuluje. To ograniczenie generowania, nie osobny komunikat poza listą zmian i zdaniem, że to pomoc AI.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Zakres korekty: AI stosuje reguły szkicu portalu — poprawia język i format, uzupełnia puste czasy, porcje, dietę, kategorię i tagi oraz może przepisać opis według zasad portalu, bez zmiany składników i kroków poza językiem i układem.
2. Kredyty: jedna udana korekta zużywa 1 kredyt szkicu; przy braku kredytów przycisk nie uruchamia AI i pokazuje ten sam dialog co asysta. Przycisk widzi każdy właściciel, także konto Free.

Runda 2: brak dalszych pytań.

Założenia z analizy, sprawdzone w kodzie i włączone do zakresu:

- Aktorem jest wyłącznie właściciel. Przycisk obok ikony edycji. Poza zakresem: `/admin/recipes`, „Moje przepisy”, tryb gotowania.
- Korekta dotyczy bieżącego wariantu. Nazwa rodziny, nazwa wariantu, widoczność i zdjęcie bez zmian z AI. Zapis nazwy rodziny dziś zmienia nazwę wszystkich wariantów.
- Wypełnione czasy, porcje, dieta, kategoria, tagi, kuchnia i trudność zostają; AI uzupełnia tylko puste. Kuchnia i trudność w tej samej regule co pozostałe metadane szkicu. Flagi urządzeń bez zmian. Wskazówki: język istniejących, bez nowych.
- Opis może zostać przepisany według zasad szkicu. Treść nie po polsku jest tłumaczona na polski.
- Po udanej korekcie formularz z listą zmian. Zapis po „Zapisz zmiany”. „Anuluj” bez zmiany bazy. Kredyt zużyty także bez zapisu. Nieudana korekta zwraca kredyt. Usunięty przepis niedostępny.
- Zapis przez `PUT /recipes/{id}`. RLS bez polityk zapisu z konta. Własność sprawdza Edge Function.
- Brak etykiety AI dla czytelnika. `text_origin` i `diet_warning` bez zmian.
- Przycisk dla przepisu prywatnego, `SHARED` i publicznego. Po zapisie publiczny od razu pokazuje nową treść.
- Ponowienie ze szczegółów znów zużywa 1 kredyt przy sukcesie. Admin bez limitu. Role właściciela: `user`, `premium`, `admin`. PS-162 poza zakresem.
- Przy znanym braku kredytów UI nie woła AI i otwiera dialog asysty z `402`. W trakcie korekty drugi klik nie startuje drugiego wywołania.
- Miernik sukcesu: właściciel z kredytem widzi formularz po korekcie, zapisuje albo anuluje; bez akceptacji baza zostaje bez zmian.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Dokładna ikona, etykieta dostępności, kształt nowego wywołania AI i testy jednostkowe zostają planom implementacji.

## Definition of Done

- Kryteria 1–12 spełnione. W przeglądarce: właściciel na szczegółach własnego przepisu (`/recipes/…` oraz własny publiczny na `/explore/recipes/…`) widzi przycisk obok edycji; gość i inny użytkownik na explore go nie widzą. Przy kredycie udana korekta otwiera formularz z listą zmian; „Anuluj” zostawia starą treść na szczegółach; ponowne wejście, korekta i „Zapisz zmiany” pokazują nową treść. Przy braku kredytów widać dialog wyczerpania i AI się nie uruchamia. Konto Free z kredytem widzi przycisk. Jeśli lokalnie nie ma klucza modelu, żywa korekta: `NIE_WYKONANO` z powodem; wtedy ocena promptu i testów `deno`.
- Vitest obejmuje widoczność przycisku dla właściciela i jego brak dla osoby niebędącej właścicielem, blokadę przy braku kredytów z dialogiem, przejście do formularza po sukcesie oraz to, że anulowanie nie woła zapisu.
- `deno test` obejmuje własność, odrzucenie usuniętego przepisu, rezerwację i zwrot kredytu szkicu, brak zużycia przy niepowodzeniu oraz to, że wynik korekty nie ustawia `text_origin` ani `diet_warning`.
- `npm run lint` i `npm run build` przechodzą bez błędów. Przy zmianie funkcji Deno także `deno lint` w zmienionym zakresie.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
|
