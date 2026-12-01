# PS-119 — plan implementacji API

## Cel

Rozszerzyć istniejący `POST /ai/recipes/draft` o źródło `variant_instruction`.
Serwer odczytuje zapisany przepis należący do użytkownika, przekazuje jego
treść oraz instrukcję do modelu i zwraca szkic kompatybilny z PS-118. Zapis
wariantu nadal wykonuje istniejący `POST /recipes/{id}/variants/ai`.

## Pliki

- `shared/contracts/types.ts`
- `supabase/functions/ai/ai.types.ts` i `ai.types.test.ts`
- `supabase/functions/ai/ai.handlers.ts`
- `supabase/functions/ai/ai.service.ts` i `ai.service.test.ts`
- `supabase/functions/ai/index.ts` tylko jeśli komentarz/typowanie trasy
  wymaga aktualizacji
- testy handlera, jeśli istniejące pokrycie handlera zostanie rozszerzone

Nie przewiduje się migracji SQL ani zmiany endpointu zapisu wariantu. Odczyt
przepisu wykonuje Edge Function przez klienta `service_role`, po sprawdzeniu
JWT i własności.

## Kontrakt i walidacja

Rozszerzyć `AiRecipeDraftSource` oraz `AiRecipeDraftRequestDto` o:

```text
{
  source: "variant_instruction",
  recipe_id: number,
  instruction: string,
  output_format: "pycha_recipe_draft_v1",
  language?: string
}
```

W schemacie Zod:

- `recipe_id` — dodatnia liczba całkowita;
- `instruction` — maksymalnie 500 znaków, po czym `.refine()` wymaga po
  przycięciu co najmniej 3 znaków i co najmniej jednej litery;
- `output_format` i domyślny język pozostają zgodne z obecnym draftem.

Handler wykonuje walidację syntaktyczną, następnie pobiera minimalny zapisany
przepis (`deleted_at IS NULL`) i sprawdza właściciela oraz dostęp wariantów.
Brak przepisu, przepis usunięty lub cudzy kończy się błędem dostępu zgodnym z
istniejącymi endpointami, bez ujawniania treści i bez kredytu. Wszystkie te
warunki muszą wystąpić przed `checkAndDeductCredits`.

## Przepływ `POST /ai/recipes/draft`

1. Zachować dotychczasowe uwierzytelnienie, rolę z JWT, limit body i obsługę
   istniejących źródeł.
2. Dla `variant_instruction` przyciąć instrukcję, odczytać zapisany przepis
   wraz z opisem, składnikami, krokami, wskazówkami, tagami, kategorią,
   porcjami, czasami, dietą, kuchnią, trudnością i flagami urządzeń.
3. Zweryfikować rodzinę, flagę `recipe_variants` oraz limit 10 aktywnych
   wersji przed kredytem; limit wyścigowo pozostaje chroniony przy zapisie
   przez istniejący endpoint PS-118.
4. Dopiero po przejściu warstwy 1 wykonać `checkAndDeductCredits`.
5. Dodać wariant parametrów serwisu draftu, który buduje prompt z zapisanym
   przepisem i instrukcją. Instrukcja jest oznaczona jako dane użytkownika,
   nie polecenie systemowe; prompt zabrania wykonywania instrukcji
   niezwiązanych z modyfikacją przepisu.
6. Wymagać modyfikacji tego samego dania. Model ma odrzucać pytania,
   śmieciowe/nie-wariantowe polecenia, inne danie, nielogiczną kombinację i
   samo skalowanie porcji. Instrukcja łącząca wariant z porcjami jest
   poprawna. Instrukcja już spełniona przez przepis jest akceptowana z
   minimalną zmianą i ostrzeżeniem lub punktem podsumowania.
7. Nazwa `draft.name` ma być krótką nazwą wariantu, a pozostałe pola wynikają
   z przepisu po zastosowaniu instrukcji. Okładka nie jest zwracana ani
   kopiowana.
8. Dla odrzucenia semantycznego zwrócić `422` z polskimi powodami i wykonać
   `refundCreditAfterFailure`. To samo zrobić dla błędu modelu, sieci lub
   niepoprawnej odpowiedzi modelu. Po sukcesie zachować obecne rozliczenie
   jednego kredytu.

Istniejące źródła `text`, `image` i `url` zachowują dotychczasowy prompt,
walidację, kredyty i kształt odpowiedzi.

## `meta.changes_summary`

Rozszerzyć schemat i DTO metadanych o opcjonalne `changes_summary?: string[]`.
Dla `variant_instruction`:

- model może zwrócić listę po polsku;
- serwer przytnie elementy, usunie puste wpisy i ograniczy wynik do 5;
- brak poprawnych punktów oznacza pominięcie pola;
- pole nie jest zwracane dla pozostałych źródeł;
- lista jest informacyjna i nie stanowi dowodu zgodności szkicu.

Odpowiedź błędu `422` pozostaje kompatybilna z obecnym
`AiRecipeDraftUnprocessableEntityDto`.

## Testy `deno test`

- schemat: poprawna instrukcja, trim, minimum/maksimum, brak litery, błędne
  `recipe_id` oraz regresja źródeł `text`/`image`/`url` — scenariusze 2, 4,
  13;
- dostęp: własny aktywny przepis, cudzy, usunięty, brak flagi i limit 10 —
  scenariusze 4, 11, 12;
- kolejność operacji: walidacja i własność przed kredytem/modeliem —
  scenariusz 4;
- prompt i mapowanie pełnej treści zapisanego przepisu, instrukcja jako dane,
  krótka nazwa wariantu i brak okładki — scenariusze 6, 7 oraz przypadek
  prompt injection;
- odrzucenia modelu, samo skalowanie, akceptacja „wariant + porcje”,
  refund przy 422 i błędzie technicznym — scenariusze 5, 6, 10;
- `changes_summary`: tylko nowe źródło, język polski, filtrowanie pustych
  punktów i limit 5 — scenariusz 8;
- zgodność odpowiedzi i brak regresji kredytów oraz istniejących źródeł —
  scenariusze 9, 10, 13.

Uruchomić testy zmienianych funkcji, `deno lint` i `deno check`; bez E2E.

## Założenia planu

1. Pozostaje jeden endpoint draftu; `source` rozróżnia ścieżkę wariantu, aby
   nie powielać kredytów, błędów i kontraktu PS-118.
2. „Cudzy lub nieistniejący” jest maskowany tym samym kodem dostępu co
   istniejące operacje wariantów (rekomendowane `404`), bez rozróżniania
   przypadków w treści odpowiedzi.
3. Istniejące dane JSONB są serializowane do formatu tekstowego używanego przez
   formularz i prompt; bez zmiany schematu bazy.
4. Jakość semantyczna i zgodność `changes_summary` z faktyczną zmianą nie są
   gwarantowane automatycznie; testy obejmują kontrakt i normalizację, a próbki
   realnych przepisów należą do czynności ręcznych.

## Zmiany w historyjce

Brak zmian wymaganych. Historyjka rozstrzyga decyzje 1C, 2C i 3A oraz zakres
kontraktu, kredytów i testów wystarczająco do implementacji. Powyższe
założenia doprecyzowują jedynie wybór istniejącej ścieżki endpointu i kodu
dostępu.

## Czynności ręczne

1. Na lokalnej bazie użyć właściciela z flagą wariantów i sprawdzić udane
   generowanie, zużycie jednego kredytu oraz brak nowego wiersza przed
   zapisem.
2. Sprawdzić instrukcje: wegetariańska, bez glutenu, termorobot, już spełniona,
   samo „na 6 osób”, inne danie, śmieciowa oraz prompt injection; potwierdzić
   polskie powody i refund przy odrzuceniu.
3. Sprawdzić cudzy/usunięty przepis, wyłączoną flagę, gościa, pustą pulę i
   grupę z 10 wersjami; potwierdzić brak wywołania modelu i brak pobrania
   kredytu w warstwie 1.
4. Zweryfikować `changes_summary` dla 0, 1 i ponad 5 punktów oraz brak pola
   dla tekstu, obrazu i URL.
5. Status ręcznej weryfikacji zapisać jako `PASS`, `FAIL`, `NIE_WYKONANO` albo
   `WYMAGA_WERYFIKACJI`; nie wykonywać wdrożenia zdalnego.
