# PS-184: Poprawa generowania jednostek dla łyżeczek

Źródło: [PS-184 — „poprawa generowania jednostek dla łyżeczek”](https://gswitalski.atlassian.net/browse/PS-184).

Slug: `preserve-spoon-units-in-drafts`.

Typ w Jirze: Story.

## Cel

Jako osoba dodająca przepis z asystą AI chcę, żeby łyżeczki i łyżki ze źródła zostały w szkicu jako łyżeczki i łyżki, z ułamkami ½, ¼ i ¾, abym odmierzał małe ilości tak jak w kuchni, a nie w mililitrach typu 5 ml, 2,5 ml i 1,25 ml.

## Zakres

W zakresie:

- Szkic AI zachowuje łyżeczkę i łyżkę, gdy źródło ich używa. Łyżeczka nie staje się 5 ml, pół łyżeczki nie staje się 2,5 ml, ¼ łyżeczki nie staje się 1,25 ml, łyżka nie staje się 15 ml.
- Ułamki ½, ¼ i ¾ przy łyżeczce i łyżce zapisuje się znakiem Unicode, także gdy źródło miało „pół”, „1/2” albo „0,5”. Zapis „1/2” w szkicu nie występuje.
- Ilość większa niż 1 z takim ułamkiem: liczba mieszana bez spacji, np. „1½ łyżeczki”, „1¾ łyżki”.
- Inne ułamki, np. jedna trzecia, zostają zapisem dziesiętnym albo zwykłym „1/3”.
- Ta sama zasada w składnikach, krokach i wskazówkach szkicu.
- Ścieżki ze wspólną regułą składników: tekst, zdjęcia, link URL, wyszukiwanie w internecie (tylko administrator) oraz wariant AI (tekst, zdjęcia, link, „Opis AI”).
- Normalizacja składników rozpoznaje ½, ¼, ¾ i liczby mieszane typu 1½ jako ilość dziesiętną, żeby lista zakupów nie zgubiła ilości.
- Mililitry zostają ogólną jednostką objętości, gdy źródło podało ml albo większą miarę (szklanka, filiżanka, litr).

Poza zakresem:

- Poprawa wstecz już zapisanych przepisów z 5 ml, 2,5 ml, 1,25 ml albo 15 ml.
- Zamiana mililitrów ze źródła z powrotem na łyżeczki albo łyżki.
- Wymuszanie Unicode przy ręcznej edycji przepisu.
- Pokazywanie ½ na liście zakupów; lista zostaje przy liczbie z normalizacji.
- Zmiana listy jednostek znormalizowanych, ról, kredytów AI, RLS, płatności i kontraktów DTO.
- Gwarancja, że model nigdy nie złamie reguły; wyszukiwanie pełnotekstowe po „1/2”.
- Testy E2E.

## Zależności i stan obecny

Zweryfikowane w kodzie:

- Wspólna reguła szkicu w `getIngredientAndStepRulesPrompt()`: „Objętości podawaj w mililitrach gdzie możliwe”. Tej reguły używają `getSystemPrompt` (tekst, obraz, URL, wyszukiwanie w internecie) i `getVariantInstructionSystemPrompt` („Opis AI”).
- Składniki przepisu to wolny tekst w JSONB. Formularz, szczegóły i tryb Gotuj pokazują linię bez rozbijania ilości. `parse_text_to_jsonb` dzieli tekst na linie i nagłówki `#`. Zapis UTF-8 przyjmie ½, ¼, ¾ i 1½.
- W kodzie nie ma dziś obsługi znaków ½, ¼, ¾.
- Jednostki znormalizowane: `g`, `ml`, `szt.`, `ząbek`, `łyżeczka`, `łyżka`, `szczypta`, `pęczek`. Prompt normalizacji każe zamieniać ilość na liczbę dziesiętną i nie wymienia znaków Unicode.
- Lista zakupów grupuje po nazwie i jednostce, sumuje `amount` i pokazuje np. `3 łyżeczka` albo `0.5 łyżeczka`. Źródła pozycji pokazują tę samą liczbę.
- Asysta `/recipes/new/assist`: tekst, obraz, link; wyszukiwanie w internecie tylko dla `admin`. Asysta wariantu `/recipes/:id/edit/assist`: „Opis AI”, tekst, obraz, link. Pula `draft`. RLS `recipes` bez zmian dla tej historyjki.

Zależności: US-036 / PS-91 (szkic AI), PS-100 (wiele zdjęć), PS-118 / PS-119 (wariant AI), PS-138 (wyszukiwanie w internecie), normalizacja składników i lista zakupów.

## Kryteria akceptacji (Given–When–Then)

Wspólna reguła zapisu w szkicu, o ile scenariusz nie mówi inaczej: łyżeczka i łyżka zostają; ½, ¼ i ¾ znakiem Unicode; liczba mieszana bez spacji; spacja przed jednostką; odmiana naturalna („1 łyżeczka”, „½ łyżeczki”, „2 łyżeczki”, „5 łyżeczek”; tak samo przy łyżce).

1. **Łyżeczka ze źródła.** *Given* zalogowany użytkownik z kredytem `draft` wkleja tekst z „1 łyżeczka”, „pół łyżeczki” i „1/4 łyżeczki”, *When* powstaje szkic, *Then* w składnikach są łyżeczki, a nie 5 ml, 2,5 ml ani 1,25 ml. Pół i ćwierć mają postać „½ łyżeczki” i „¼ łyżeczki”.
2. **Łyżka ze źródła.** *Given* źródło podaje łyżkę, pół łyżki albo ¾ łyżki, *When* powstaje szkic, *Then* zostaje łyżka, a nie 15 ml. Ułamki: „½ łyżki”, „¾ łyżki”.
3. **Zapis Unicode zamiast „pół” i „1/2”.** *Given* źródło ma „pół łyżeczki”, „1/2 łyżeczki” albo „0,5 łyżeczki”, *When* powstaje szkic, *Then* ilość to „½ łyżeczki”. W szkicu nie ma „1/2 łyżeczki” ani „pół łyżeczki”.
4. **Liczba mieszana.** *Given* źródło ma „1,5 łyżeczki”, „1 i 1/2 łyżki” albo „półtorej łyżki”, *When* powstaje szkic, *Then* zapis to „1½ łyżeczki” albo „1½ łyżki”, bez spacji między całością a ułamkiem.
5. **Inny ułamek.** *Given* źródło ma jedną trzecią łyżeczki, *When* powstaje szkic, *Then* ilość zostaje zapisem dziesiętnym albo zwykłym „1/3”, bez nowego znaku Unicode spoza ½, ¼ i ¾.
6. **Kroki i wskazówki.** *Given* źródło odmierza łyżeczką albo łyżką także w wykonaniu albo wskazówkach, *When* powstaje szkic, *Then* te ilości stosują tę samą regułę co składniki. Szkic nie miesza łyżeczki w składnikach z 5 ml w kroku dla tej samej ilości ze źródła.
7. **Ścieżki generowania.** *Given* ten sam przepis ze łyżeczką albo łyżką, *When* szkic powstaje z tekstu, zdjęć, linku URL, wyszukiwania w internecie albo wariantu AI (w tym „Opis AI”), *Then* obowiązuje ta sama reguła jednostek i ułamków.
8. **Tłumaczenie.** *Given* źródło ma `tsp` / `teaspoon` albo `tbsp` / `tablespoon`, *When* powstaje szkic po polsku, *Then* jednostki to łyżeczka albo łyżka, z ułamkami według tej samej reguły.
9. **Źródło w mililitrach.** *Given* źródło podaje „5 ml” albo większą objętość w ml, l, szklance lub filiżance, *When* powstaje szkic, *Then* mililitry mogą zostać. System nie zamienia 5 ml na 1 łyżeczkę.
10. **Bez scalania łyżeczek.** *Given* źródło ma „3 łyżeczki”, *When* powstaje szkic, *Then* zostają 3 łyżeczki, a nie 1 łyżka.
11. **Normalizacja i lista zakupów.** *Given* zapisany przepis ze szkicu z „½ łyżeczki” albo „1½ łyżki”, *When* kończy się normalizacja składników, *Then* ilość znormalizowana to liczba (0.5 albo 1.5), a jednostka to `łyżeczka` albo `łyżka`. Lista zakupów pokazuje tę liczbę, np. `0.5 łyżeczka`, bez znaku ½.
12. **Ręczna edycja.** *Given* użytkownik poprawia szkic albo zapisany przepis, *When* wpisuje „pół łyżeczki”, „1/2 łyżeczki” albo „½ łyżeczki”, *Then* formularz przyjmuje ten tekst. Historyjka nie wymusza Unicode poza szkicem AI.
13. **Role i kredyty.** *Given* `user`, `premium` albo `admin` z dostępem do danej ścieżki asysty, *When* generuje szkic, *Then* role, pula `draft`, wyczerpanie kredytów i odmowa wyszukiwania w internecie osobie bez roli `admin` zostają jak dziś.

## Przypadki brzegowe

- Zdjęcie gotowego dania bez przepisu w kadrze: AI może wymyślić ilości; mililitry pozostają dozwolone. Gdy na zdjęciu widać łyżeczkę albo łyżkę, zostaje ta jednostka.
- „Opis AI” bez łyżeczki w instrukcji: ilości mogą być w ml. Gdy instrukcja albo zapisany przepis ma łyżeczkę albo łyżkę, szkic ich nie zamienia na ml.
- Ilość, której nie da się zapisać przez ½, ¼ albo ¾, zostaje liczbą dziesiętną z przecinkiem, np. „0,3 łyżeczki”.
- 3 łyżeczki nie stają się 1 łyżką. Większa liczba łyżeczek zostaje w łyżeczkach, jeśli tak było w źródle.
- Istniejące przepisy z ml nie są przepisywane. Użytkownik może je poprawić ręcznie.
- Nieudana normalizacja albo ilość nierozpoznana: zachowanie błędów i statusów jak dziś; historyjka wymaga rozpoznania ½, ¼, ¾ i 1½, gdy normalizacja się udaje.
- Wyszukiwanie po „1/2” może nie znaleźć przepisu z „½”. Osobnej zmiany wyszukiwarki nie ma.
- Model może mimo reguły czasem zwrócić ml albo „1/2”. To ograniczenie generowania, nie osobny komunikat w UI.
- Gość nie generuje szkicu. Brak uprawnień, pusty materiał i nieczytelny przepis: odmowy jak dziś.

## Decyzje i założenia

Runda 1 — odpowiedzi użytkownika:

1. Zachować łyżeczki i łyżki. Gdy źródło podaje łyżkę, w szkicu zostaje łyżka, tak jak łyżeczka zostaje łyżeczką.
2. Zawsze ułamki zwykłe, także gdy źródło miało „pół”, ale zamiast „1/2” używać znaków Unicode, np. „½ łyżeczki”, „¼ łyżeczki”.

Runda 2 — odpowiedzi użytkownika:

3. Tylko ½, ¼ i ¾ przy łyżeczkach i łyżkach. Inne ułamki, np. jedna trzecia, zostają zapisem dziesiętnym albo zwykłym „1/3”.
4. Liczba mieszana ze znakiem ułamka, bez spacji: „1½ łyżeczki”, „1¾ łyżki”.

Założenia z analizy, włączone do zakresu (w tym kwestie po limicie 2 rund):

- Ta sama zasada w składnikach, krokach i wskazówkach oraz na wszystkich ścieżkach ze wspólną regułą składników.
- Gdy źródło podało mililitry, zostają mililitry. Szklanki, filiżanki i litry nadal mogą iść na mililitry.
- `tsp` / `teaspoon` staje się łyżeczką, `tbsp` / `tablespoon` staje się łyżką.
- 3 łyżeczki zostają 3 łyżeczkami. Większa liczba łyżeczek zostaje w łyżeczkach, jeśli tak było w źródle.
- Między ilością a jednostką zostaje spacja. Jednostka odmienia się naturalnie.
- Ta sama notacja ułamków Unicode dotyczy łyżeczek i łyżek.
- Ręczna edycja zostaje zwykłym tekstem. Unicode wymuszamy tylko w szkicu AI.
- Zdjęcie dania bez łyżeczki ani łyżki w źródle: mililitry dozwolone.
- Tylko nowe szkice AI. Zapisane przepisy bez poprawy wstecz.
- Lista zakupów zostaje przy liczbie z normalizacji. Normalizacja rozpoznaje ½, ¼, ¾ i 1½ jako ilość dziesiętną.
- Lista jednostek znormalizowanych, RLS, role, kredyty AI i ekrany asysty bez zmian.
- Ilość spoza ½, ¼ i ¾ zostaje dziesiętna z przecinkiem albo zwykłym „1/3”.
- Miernik sukcesu: w szkicu ze źródłem łyżeczki albo łyżki użytkownik widzi te jednostki i ułamki ½, ¼, ¾, a nie 5 ml, 2,5 ml, 1,25 ml ani 15 ml.

## Otwarte kwestie

Brak otwartych kwestii produktowych. Dokładne brzmienie promptu, przykłady w promptcie normalizacji i testy jednostkowe zostają planom implementacji.

## Definition of Done

- Kryteria 1–13 spełnione. W przeglądarce: szkic z tekstu zawierającego łyżeczkę, pół łyżeczki, 1/4 łyżeczki i łyżkę; w formularzu widać łyżeczki, łyżki i ½ / ¼ / ¾, bez 5 ml / 2,5 ml / 1,25 ml / 15 ml dla tych ilości. Po zapisie szczegóły pokazują ten sam tekst. Ręczna poprawka linii działa. Jeśli lokalnie nie ma klucza modelu, żywe generowanie: `NIE_WYKONANO` z powodem; wtedy ocena promptu i testów `deno`.
- `deno test` obejmuje obecność reguły łyżeczek, łyżek i ułamków Unicode we wspólnym promptcie szkicu oraz w promptcie wariantu, a także rozpoznanie ½, ¼, ¾ i 1½ w normalizacji (test z atrapą modelu albo asercja promptu).
- Vitest: brak wymogu, o ile historyjka nie zmienia widoków; formularz i szczegóły już pokazują wolny tekst.
- `npm run lint` i `npm run build` przechodzą bez błędów. Przy zmianie funkcji Deno także `deno lint` w zmienionym zakresie.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
|
