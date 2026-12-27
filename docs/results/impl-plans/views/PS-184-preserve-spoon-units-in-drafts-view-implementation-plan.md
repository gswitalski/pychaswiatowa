# PS-184 — plan implementacji widoków

## Zakres

Brak zmian routingu, standalone components, `input()`/`output()`, sygnałów, serwisów API, Angular Material i stylów. Formularz, szczegóły i tryb Gotuj już pokazują `ingredients_raw` / `steps_raw` / `tips_raw` jako wolny tekst (UTF-8 przyjmie `½`, `¼`, `¾`, `1½`). Lista zakupów składa `secondaryText` z liczby i jednostki znormalizowanej.

DTO i błędy: wyłącznie plan API. Nie dodawać wymuszania Unicode przy ręcznej edycji.

Trasy bez zmian: `/recipes/new/assist`, `/recipes/:id/edit/assist`, `/recipes/new`, `/recipes/:id/edit`, szczegóły, `/shopping`.

## Zachowanie do potwierdzenia (bez kodu)

- Po szkicu z tekstu linie składników, kroków i wskazówek pokazują treść zwróconą przez API, w tym łyżeczki, łyżki i ułamki Unicode.
- Ręczna poprawka linii przyjmuje „pół łyżeczki”, „1/2 łyżeczki” i „½ łyżeczki” (GWT 12).
- Po zapisie szczegóły pokazują ten sam tekst.
- Lista zakupów po udanej normalizacji pokazuje liczbę, np. `0.5 łyżeczka`, bez znaku `½` (GWT 11; źródło danych w planie API).
- Stany loading/error/empty asysty, odmowy kredytów i ról zostają jak dziś (GWT 13).

## Testy Vitest

Brak nowych testów: kod widoków się nie zmienia. Istniejące specyfikacje formularza i listy zakupów zostają.

## Weryfikacja w przeglądarce

Rola `user` (`TEST_USER_EMAIL`). Wejście `/recipes/new/assist`, tryb tekst. Wkleić przepis z „1 łyżeczka”, „pół łyżeczki”, „1/4 łyżeczki” i łyżką. W formularzu: łyżeczki/łyżki oraz `½`/`¼`/`¾`, bez `5 ml` / `2,5 ml` / `1,25 ml` / `15 ml` dla tych ilości. Zapisać; szczegóły pokazują ten sam tekst. Ręcznie poprawić jedną linię. Jeśli lokalnie nie ma klucza modelu: żywe generowanie `NIE_WYKONANO` z powodem. Szerokość 1280; 375 nie jest wymagane (układ bez zmian). Nie zmieniać wspólnych kont ról poza tym odczytem szkicu.

GWT 7 (zdjęcia, URL, wariant, admin web search) i GWT 13: bez zmian UI; przy braku czasu lub klucza oznaczyć `NIE_WYKONANO` z powodem, nie blokować samym brakiem przejścia wszystkich ścieżek, o ile prompt i testy `deno` z planu API są `PASS`.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1, 3, 4 | user | `@smoke` | tekst własny; stub AI zwraca szkic z `½`/`¼` łyżeczki | — |
| 2, 6, 8–10 | user | — | tekst z łyżką, krokami, `tsp`; stub AI | — |
| 5 | user | — | tekst z `1/3 łyżeczki`; stub AI | — |
| 7 | user; admin (web) | — | tekst/zdjęcie/URL/wariant; stub AI, OAuth nie | zdjęcie dania bez przepisu |
| 11 | user | — | przepis z API z `½ łyżeczki`; stub normalizacji | worker asynchroniczny |
| 12 | user | — | szkic ze stubu; edycja linii w formularzu | — |
| 13 | user/premium/admin | — | istniejące kredyty i role; stub AI | — |

Playwright dopiero w `/ps-e2e PS-184`. Historyjka nie wymaga E2E w tym etapie.

## Założenia

- Implementer widoków nie zmienia `src/`; wykonuje przejście przeglądarki i raport.
- Stub E2E sprawdza wyświetlenie Unicode, nie jakość żywego modelu.
- `viewSkipped = false`, bo plan przekracza samo „Nie dotyczy” i zawiera weryfikację ekranu oraz E2E.
