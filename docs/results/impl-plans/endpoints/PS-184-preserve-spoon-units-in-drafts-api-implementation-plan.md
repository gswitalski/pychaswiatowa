# PS-184 — plan implementacji API

## Zakres

Brak nowych endpointów, DTO, migracji, RPC, RLS i zmian ról. Zmienia się treść wspólnej reguły szkicu oraz prompt (i wejście) normalizacji składników. Kontrakt `shared/contracts/types.ts` bez zmian.

Istniejące wywołania (JWT, pula `draft`, kody jak dziś):

- `POST /ai/recipes/draft` — `text` / `image` / `url` / `variant_instruction` (`user`, `premium`, `admin`)
- `POST /ai/recipes/web-search-draft` — tylko `admin`
- `POST /ai/recipes/normalized-ingredients` oraz worker `internal` — ta sama `generateNormalizedIngredients`

`POST /recipes/{id}/variants/ai` tylko zapisuje już wygenerowany szkic.

## Pliki

- `supabase/functions/ai/ai.service.ts` — `getIngredientAndStepRulesPrompt()` (używane przez `getSystemPrompt` i `getVariantInstructionSystemPrompt`)
- `supabase/functions/ai/ai.service.test.ts`
- `supabase/functions/_shared/normalized-ingredients.ts` — prompt + deterministyczna zamiana ułamków Unicode przed modelem
- `supabase/functions/_shared/normalized-ingredients.test.ts` (nowy)
- bez zmian: handlery, `ai.types.ts`, Zod żądań, `recipes`, frontend, migracje

## Prompt szkicu

W `getIngredientAndStepRulesPrompt()` zastąpić linię „Objętości podawaj w mililitrach gdzie możliwe” blokiem (reszta sekcji 3 i reguły kroków bez zmian). Ten sam tekst trafia do szkicu i do „Opis AI”.

```
   - Gdy źródło podaje łyżeczkę albo łyżkę (także tsp/teaspoon albo tbsp/tablespoon), ZACHOWAJ tę jednostkę po polsku. Nie zamieniaj łyżeczki na 5 ml, pół łyżeczki na 2,5 ml, ¼ łyżeczki na 1,25 ml ani łyżki na 15 ml. Nie scalaj 3 łyżeczek w 1 łyżkę.
   - Ułamki ½, ¼ i ¾ przy łyżeczce i łyżce zapisuj znakiem Unicode, także gdy źródło miało „pół”, „1/2” albo „0,5”. W szkicu nie używaj „1/2 łyżeczki” ani „pół łyżeczki”.
   - Liczba mieszana bez spacji: „1½ łyżeczki”, „1¾ łyżki”.
   - Inne ułamki (np. 1/3) zostaw zapisem dziesiętnym z przecinkiem albo zwykłym „1/3”. Ilość spoza ½/¼/¾, np. „0,3 łyżeczki”.
   - Między ilością a jednostką zostaw spację. Odmieniaj naturalnie: „1 łyżeczka”, „½ łyżeczki”, „2 łyżeczki”, „5 łyżeczek” (tak samo przy łyżce).
   - Ta sama zasada w ingredients_raw, steps_raw i tips_raw. Nie mieszaj łyżeczki w składnikach z 5 ml w kroku dla tej samej ilości ze źródła.
   - Gdy źródło podało ml albo większą miarę (szklanka, filiżanka, litr), mililitry mogą zostać. Nie zamieniaj 5 ml na 1 łyżeczkę.
   - Pozostałe objętości, których źródło nie podało łyżeczką ani łyżką, nadal podawaj w mililitrach gdzie możliwe.
```

Nie dodawać postprocessora szkicu: historyjka nie gwarantuje, że model nigdy nie złamie reguły. Nie przepisywać zapisanych przepisów.

`getImageExtractionPrompt` i user-prompty tekstu/URL bez osobnej reguły jednostek — system prompt już ją niesie. Wyszukiwanie w internecie dokleja `WEB_SEARCH_MATCH_RULES` do `getSystemPrompt`.

## Normalizacja

Lista jednostek `NORMALIZED_INGREDIENT_UNITS` bez zmian (`łyżeczka`, `łyżka` już są). `amount` zostaje `number | null`.

1. Wyeksportować `getNormalizedIngredientsSystemPrompt` (albo cienki wrapper) na potrzeby asercji promptu.
2. W sekcji ILOŚĆ dopisać: znaki `½`, `¼`, `¾` oraz liczby mieszane `1½` / `1¼` / `1¾` (także ze spacją `1 ½`) zamieniać na ilość dziesiętną (`0.5`, `0.25`, `0.75`, `1.5`…). Jednostka `łyżeczka` / `łyżka` zostaje; nie zamieniać ich na `ml`.
3. Dodać przykłady: `"½ łyżeczki soli"` → `{ "amount": 0.5, "unit": "łyżeczka", "name": "sól" }`; `"1½ łyżki oleju"` → `{ "amount": 1.5, "unit": "łyżka", "name": "olej" }`; analogicznie `¼` i `¾`.
4. Przed złożeniem tekstu dla modelu: wyeksportowana `expandUnicodeFractionsInIngredientText(text)` zamienia te znaki w `item.content` na zapis dziesiętny z kropką. Zapisany przepis zostaje z Unicode. Dzięki temu lista zakupów nie zależy wyłącznie od modelu.

Błędy i statusy nieudanej normalizacji bez zmian. Worker korzysta z tej samej funkcji.

## Walidacja, role, błędy

Zod, JWT (`app_metadata.app_role`), kredyty `draft`, `401`/`402`/`403` wyszukiwania w internecie, `400`/`422`/`500` — bez zmian. Brak `security definer`. Kody `201`/`204`/`404`/`409` nie dotyczą tej zmiany.

## Testy `deno test`

- GWT 1–6, 8–10: `getSystemPrompt('pl')` i `getVariantInstructionSystemPrompt('pl')` zawierają zakaz zamiany łyżeczki/łyżki na ml, znaki `½`/`¼`/`¾`, liczbę mieszaną bez spacji, `tsp`/`tbsp`, zakaz scalania 3 łyżeczek oraz zachowanie ml ze źródła. Stary test fragmentów `500 g` / `1 kg` zostaje.
- GWT 7: oba prompty nadal wołają wspólną regułę (asercja tych samych fragmentów w obu). Ścieżki `text`/`image`/`url`/`web_search` idą przez `getSystemPrompt`; „Opis AI” przez prompt wariantu.
- GWT 11: prompt normalizacji wymienia `½`/`¼`/`¾`/`1½` i przykłady `0.5`/`1.5`; `expandUnicodeFractionsInIngredientText('½ łyżeczki soli')` daje `0.5`; `'1½ łyżki'` → `1.5`; `'¼'` → `0.25`; `'¾'` → `0.75`. Opcjonalnie `generateNormalizedIngredients` z atrapą `fetch`: w user message jest już `0.5`, a atrapa zwraca `amount: 0.5`, `unit: "łyżeczka"`.
- GWT 12: brak zmian API zapisu; formularz przyjmuje wolny tekst (plan widoków).
- GWT 13: brak zmian handlerów kredytów i ról; istniejące testy draft/web-search zostają.

Komendy: `deno test --allow-all --unstable --node-modules-dir=none supabase/functions/ai/ai.service.test.ts supabase/functions/_shared/normalized-ingredients.test.ts`; `deno lint` w zmienionym zakresie; `deno check` funkcji `ai` i `_shared`.

## Pokrycie GWT

| GWT | Plan |
|---|---|
| 1–10 | API: wspólny prompt szkicu i wariantu |
| 11 | API: prompt + zamiana Unicode przed modelem |
| 12 | widoki: istniejący formularz, bez zmian kodu |
| 13 | API: bez zmian ról i kredytów |

## Czynności ręczne

brak

## Założenia

- Szkic poprawiamy wyłącznie promptem; bez deterministycznej poprawki odpowiedzi modelu.
- Normalizacja dostaje deterministyczną zamianę `½`/`¼`/`¾`/`1½` (także `1 ½`) na liczbę przed wywołaniem modelu; lista zakupów nadal pokazuje liczbę, np. `0.5 łyżeczka`.
- Ułamki ASCII `1/2` w już zapisanych przepisach zostają przy dotychczasowym zachowaniu modelu; historyjka wymaga Unicode w nowych szkicach.
- Żywe generowanie z kluczem modelu jest weryfikacją DoD, nie czynnością konfiguracyjną; brak klucza → `NIE_WYKONANO`.
- Historyjka bez zmian: scenariusze, role i zakres są wystarczające.
