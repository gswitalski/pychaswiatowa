# PS-161 — plan implementacji widoków

## Zakres i routing

Brak nowych tras. Zmiany obejmują istniejące `/recipes/:id`,
`/recipes/:id/edit` i `/recipes/:id/edit/assist`, a także współdzielone karty,
wyniki `GET /search/global`, spis `/cookbooks/:id` i listę
`/admin/cookbooks`. Dane i błędy są pobierane wyłącznie przez istniejące
serwisy Edge Function; DTO odwołują się do planu API PS-161.

## Komponenty i dane

- Dodać standalone `pych-recipe-text-ai-label` (sygnał `textOrigin`,
  opcjonalny `compact`) z tekstem „Wariant przygotowany przez AI”; komponent
  nie renderuje ikony UE i nic nie pokazuje dla `human`/pustej wartości.
- Dodać współdzielony `pych-recipe-diet-warning` albo wspólną funkcję tekstu
  dla stałego zdania: „Sprawdź skład produktu. To nie jest gwarancja przy
  celiakii, alergii, laktozie ani diecie cukrzycowej.” Krótka informacja
  „Skład, proporcje i parametry mogą być nietrafione.” jest zawsze obok
  etykiety AI przy treści wariantu.
- Rozszerzyć mapery kart, wyszukiwania, książki i panelu o metadane wariantu.
  Etykieta przy nazwie jest renderowana tylko wtedy, gdy nazwa wariantu jest
  faktycznie wyświetlana; karta pokazująca sam tytuł dania nie dostaje etykiety.
- W `pych-recipe-detail-view` dodać etykietę przy nazwie w przełączniku
  (tab/select), a oba ostrzeżenia przy sekcji składników aktywnego wariantu.
  W formularzu edycji dodać te same napisy przy nazwie wariantu i składnikach.
  Zachować obok istniejącą etykietę zdjęcia.

## Formularz przeglądu i zapowiedź

W kontekście draftu przechować `source: 'variant_instruction'` oraz
oczyszczone polecenie (do 500 znaków), aby formularz mógł wysłać je przy
zapisie i obliczać zapowiedź. Zapowiedź jest widoczna przed zapisem tylko dla
wariantu z Opisu AI, pokazuje etykietę i krótką informację, a dopisek oblicza
się reaktywnie z bieżącej nazwy oraz zapamiętanego polecenia. Zmiana nazwy
natychmiast odświeża sygnały; wyjście bez zapisu nie wywołuje API. Flaga
pochodząca z przeglądarki nie jest źródłem prawdy — po zapisie UI używa
wartości zwróconych przez serwer.

W `RecipeFormPageComponent` przekazać `instruction` do
`createAiRecipeVariant`; po udanym zapisie wyświetlać wyłącznie metadane
odpowiedzi. Przy błędzie zachować formularz i pokazać istniejący stan error,
bez lokalnego oznaczenia wariantu.

## Stany, Material i responsywność

Wykorzystać istniejące komponenty standalone, `ChangeDetectionStrategy.OnPush`,
`input()`/`output()`, sygnały i Angular Material (`mat-chip`/`mat-icon` tylko
dla istniejących oznaczeń, bez ikony UE przy tekście). Dla treści ostrzeżeń
użyć semantycznego `aside`/`p role="note"` z kontrastem motywu. Nie zmieniać
stanów loading/error/empty poza zachowaniem obecnego komunikatu, gdy nowych
pól nie ma. Długie napisy przy nazwie mają zawijać się bez rozszerzania kart,
tabów i selecta; sprawdzić układ przy 1280 px i 375 px.

## Pokrycie scenariuszy i Vitest

- scen. 1–2: test formularza — zapowiedź przed zapisem, przeliczenie po
  zmianie nazwy, przekazanie instrukcji, brak zapisu przy wyjściu;
- scen. 3–4: test helpera preview — trafienia, wielkość liter, frazy i brak
  trafień dla słów wykluczonych;
- scen. 5: test etykiety przy nazwie i ostrzeżeń przy składnikach, brak ikony
  UE, brak etykiety na karcie z samym tytułem, niezależna etykieta zdjęcia;
- scen. 6: test renderowania tych samych pól z publicznego DTO oraz ukrycie
  danych, gdy wariant nie jest zwrócony;
- scen. 7–8: test ponownego renderu po edycji i danych kopii/synchronizacji;
- scen. 9: test błędu zapisu — brak lokalnego metadanych i zachowanie formularza.

Zaktualizować testy `RecipeDetailViewComponent`, `RecipeVariantsSectionComponent`,
formularza, kart/maperów i dodać testy nowych komponentów. Uruchomić
`npm run test -- --run`, `npm run lint` oraz `npm run build`. Nie planować
testów `e2e/**`; przejście ekranu w przeglądarce wykonuje implementer po
wdrożeniu.

## Założenia

1. Preview używa tego samego matchera i listy słów co API, ale wynik serwera
   po zapisie ma pierwszeństwo, także gdy instrukcja nie dotarła.
2. Metadane są przesyłane tylko dla widocznych wariantów; brak pola oznacza
   brak etykiety, a nie błąd ładowania.
3. Etykieta tekstu nie korzysta z istniejącego komponentu etykiety zdjęcia i
   nie dziedziczy jego ikony.
4. Nazwa „przy nazwie” oznacza wszystkie miejsca z historyjki, gdzie UI
   pokazuje `variant_name`; sam tytuł rodziny pozostaje bez etykiety.
