# PS-126: Ponowna normalizacja składników z okna na liście przepisów w panelu administracyjnym

## Opis

Jako **administrator** (rola `admin`),
chcę **z okna „Składniki” na liście przepisów uruchomić ponowną normalizację składników tego wariantu i zobaczyć jej wynik**,
aby **poprawić nazwy znormalizowane, gdy po porównaniu z tekstem przepisu widzę nieprawidłowości, bez wychodzenia z listy**.

Treść zgłoszenia: w panelu administracyjnym na liście przepisów mogę wywołać okno z listą składników i listą składników znormalizowanych. Jeśli stwierdzę nieprawidłowości, chcę z tego okna ponownie wywołać job normalizacji.

---

## Kontekst

- Okno „Składniki” (PS-125) jest tylko do odczytu: sekcje „W przepisie” i „Nazwy znormalizowane”, odczyt `GET /admin/recipes/{id}/ingredients`, status `PENDING` / `READY` / `FAILED`. Przy `PENDING` i `FAILED` nazwy znormalizowane są ukryte, a okno nie odświeża się samo.
- Normalizację wykonuje worker po zadaniu w kolejce (`normalized_ingredients_jobs`, jedno zadanie na `recipe_id`). Worker jest uruchamiany cyklicznie (cron, dokumentacja wdrożenia: co minutę), przetwarza `item` z `recipes.ingredients`, zapisuje `recipe_normalized_ingredients` i ustawia `READY`. Po błędach ponawia z opóźnieniem, a po wyczerpaniu prób ustawia `FAILED`. Dla przepisu bez pozycji `item` zadanie kończy się bez zmiany statusu przepisu.
- Zakolejkowanie dziś: RPC `enqueue_normalized_ingredients_refresh(p_recipe_id, p_user_id)` ustawia status `PENDING`, czyści `normalized_ingredients_updated_at` i tworzy albo resetuje zadanie. RPC dopuszcza **wyłącznie właściciela** przepisu (`user_id = p_user_id`), a właściciel używa `POST /recipes/{id}/normalized-ingredients/refresh`. Administrator nie jest właścicielem przepisów publicznych innych autorów, więc obecna ścieżka mu nie wystarcza.
- Stare nazwy (`recipe_normalized_ingredients`) zostają w bazie do udanego zapisu nowych; worker ich przed zapisem nie usuwa.
- Normalizacja nie zużywa kredytów AI użytkownika (kredyty dotyczą szkiców i zdjęć).

---

## Zakres

### W zakresie

- Przycisk „Normalizuj ponownie” w oknie „Składniki” (PS-125), z potwierdzeniem w oknie.
- Uruchomienie normalizacji dla przepisu z okna przez administratora (osobna ścieżka administracyjna, niezależna od odczytu i operacji właściciela).
- Samoczynne odpytywanie statusu po uruchomieniu (do ok. 2 minut), potem ręczne „Odśwież”.
- Komunikaty uruchomienia, trwania, wyniku i błędu. Układ szeroki i wąski. Testy jednostkowe.

### Poza zakresem

- Zmiana workera, promptu AI, limitów prób i opóźnień ponowień oraz sposobu zapisu nazw.
- Ręczna edycja składników lub nazw znormalizowanych; parowanie wierszy obu list.
- Masowa normalizacja z listy (wiele przepisów), filtr po statusie normalizacji, kolumna statusu na liście.
- Przerwanie trwającej normalizacji. Powiadomienia (e-mail, push) o wyniku. Trwały dziennik zdarzeń administratora.
- Normalizacja przepisów spoza listy `/admin/recipes` (prywatnych, szkiców, usuniętych). Testy E2E.

### Zależności

PS-125 (okno i odczyt administracyjny), PS-204 i PS-107 (lista i wiersz wariantu). Kolejka i worker normalizacji bez zmian zachowania. Zakaz „ponownej normalizacji” i „okno nie odświeża się samo” z PS-125 przestają obowiązywać wyłącznie w zakresie tej historyjki; reszta PS-125 zostaje.

---

## Reguły

- **R1. Dostęp.** Przycisk widzi administrator w oknie PS-125. Uruchomienie dopuszcza tylko rola `admin` (z JWT) i tylko nieusunięty przepis `PUBLIC` z tej samej listy co PS-125. Inni oraz przepisy spoza listy dostają odmowę i nic się nie zmienia.
- **R2. Dostępność przycisku.** „Normalizuj ponownie” jest aktywny przy statusie `READY`, `FAILED` i `PENDING` (normalizacja w toku), o ile przepis ma co najmniej jedną pozycję `item` niepustą po obcięciu spacji. Bez pozycji `item` jest nieaktywny z powodem „Brak składników do normalizacji.”. W stanie błędu odczytu przycisku nie ma.
- **R3. Potwierdzenie.** Kliknięcie otwiera w tym samym oknie panel potwierdzenia z tekstem „Ponowna normalizacja zastąpi obecne nazwy. Kontynuować?” oraz akcjami „Normalizuj ponownie” i „Anuluj”. Przy `PENDING` tekst brzmi „Normalizacja już trwa. Uruchomienie jej od nowa zastąpi bieżące zadanie. Kontynuować?”. Dopiero potwierdzenie uruchamia zadanie. Anulowanie i Escape zamykają tylko panel potwierdzenia (okno zostaje).
- **R4. Uruchomienie.** Po potwierdzeniu zadanie trafia do kolejki, status przepisu przechodzi na `PENDING`, a okno pokazuje „Normalizacja w toku.”. Nazwy znormalizowane są ukryte tak jak w PS-125 przy `PENDING`. Żądanie przy `PENDING` zeruje istniejące zadanie (próby, błąd, termin ponowienia) i uruchamia je od razu; nie tworzy drugiego zadania. Wyjątek: zadanie, które worker przetwarza od mniej niż 10 minut, zostaje nietknięte (odpowiedź nadal `PENDING`); starsze „w trakcie” uznajemy za zawieszone i resetujemy.
- **R5. Stare nazwy.** Bez zmian względem dzisiejszego zachowania: `PENDING`, potem `READY` z nowymi nazwami albo `FAILED`. Przy `FAILED` stare nazwy nadal nie są pokazywane. Worker nie jest zmieniany.
- **R6. Odpytywanie.** Po udanym uruchomieniu okno co ok. 5 sekund odczytuje status (ten sam odczyt co PS-125), do ok. 2 minut od uruchomienia. Odpytywanie kończy się przy `READY` albo `FAILED`, po zamknięciu okna oraz po upływie limitu. Poprzednia treść zostaje na ekranie do nadejścia nowego wyniku.
- **R7. Po limicie.** Jeśli po ok. 2 minutach status to nadal `PENDING`, okno pokazuje „Normalizacja trwa dłużej niż zwykle.” i przycisk „Odśwież” (jednorazowy odczyt). Zadanie nie jest przerywane; ręczne „Odśwież” może zostać użyte dowolnie wiele razy, a `READY`/`FAILED` kończy stan oczekiwania.
- **R8. Wynik.** `READY`: aktualne listy według PS-125 (R3–R6 tamtej historyjki) i komunikat „Normalizacja zakończona.”. `FAILED`: „Normalizacja nie powiodła się.” oraz możliwość ponownego uruchomienia (R2, z potwierdzeniem R3).
- **R9. Okno zamknięte w trakcie.** Zamknięcie okna nie przerywa zadania. Ponowne otwarcie (tego samego lub innego wiersza) pokazuje bieżący status, a przy `PENDING` odpytywanie nie jest wznawiane samoczynnie; widać „Odśwież”.
- **R10. Błędy.** Nieudane uruchomienie (sieć, odmowa, przepis wypadł z listy): „Nie udało się uruchomić normalizacji.” z możliwością ponowienia; status i listy bez zmian. Nieudane odpytywanie nie czyści treści i zatrzymuje samoczynne odpytywanie z komunikatem „Nie udało się odświeżyć statusu.” oraz „Odśwież”.
- **R11. Skutek poza oknem.** Lista `GET /admin/recipes` pozostaje bez statusu i składników. Odczyt administracyjny składników (PS-125) i odczyt właściciela zachowują dotychczasowy kontrakt; ścieżka właściciela nadal wymaga własności. Podczas `PENDING` inne funkcje czytające status normalizacji (np. widok przepisu, lista zakupów) zachowują się tak jak dziś przy każdym przeliczaniu.
- **R12. Układ.** Panel potwierdzenia, komunikaty i przyciski mieszczą się w oknie PS-125: od 960 px sekcje obok siebie, poniżej 960 px okno pełnej szerokości i sekcje jedna pod drugą. Przyciski akcji nie zasłaniają list.

---

## Scenariusze

1. **Przycisk.** *Given* okno „Składniki” z odczytanymi danymi, *When* status to `READY` albo `FAILED` i są pozycje `item`, *Then* widać aktywny „Normalizuj ponownie” (R2); okno nadal działa jak w PS-125.
2. **Potwierdzenie.** *Given* aktywny przycisk, *When* administrator go kliknie, *Then* w oknie pojawia się „Ponowna normalizacja zastąpi obecne nazwy. Kontynuować?” z „Normalizuj ponownie” i „Anuluj”, a zadanie nie jest jeszcze uruchomione (R3). *When* wybierze „Anuluj” albo Escape, *Then* panel znika, okno zostaje, status bez zmian.
3. **Uruchomienie.** *Given* otwarty panel potwierdzenia, *When* administrator potwierdzi, *Then* zadanie jest zakolejkowane, status to `PENDING`, widać „Normalizacja w toku.”, nazwy są ukryte; przycisk pozostaje aktywny (R2, R4).
4. **Samoczynne odpytywanie do sukcesu.** *Given* `PENDING` po uruchomieniu, *When* worker zakończy zadanie w ciągu ok. 2 minut, *Then* okno bez akcji administratora pokazuje `READY`, nowe nazwy i „Normalizacja zakończona.”, a odpytywanie ustaje (R6, R8).
5. **Samoczynne odpytywanie do porażki.** *Given* `PENDING` po uruchomieniu, *When* worker ustawi `FAILED`, *Then* okno pokazuje „Normalizacja nie powiodła się.”, nazwy są ukryte, a „Normalizuj ponownie” znów jest aktywny (R5, R8).
6. **Po limicie czasu.** *Given* status nadal `PENDING` po ok. 2 minutach, *When* limit mija, *Then* odpytywanie ustaje, widać „Normalizacja trwa dłużej niż zwykle.” i „Odśwież”. *When* administrator użyje „Odśwież”, *Then* okno pokazuje bieżący status (`PENDING`, `READY` albo `FAILED`) według R8 (R7).
7. **Zamknięcie w trakcie.** *Given* `PENDING`, *When* administrator zamknie okno i otworzy je ponownie dla tego przepisu, *Then* zadanie działa dalej, okno pokazuje bieżący status, a przy `PENDING` widać „Odśwież” bez samoczynnego odpytywania (R9).
8. **Normalizacja w toku i brak pozycji.** *Given* status `PENDING` (także z innej sesji), *When* okno się pokaże, *Then* „Normalizuj ponownie” jest aktywny, a potwierdzenie ma tekst dla `PENDING` (R3); po potwierdzeniu zadanie jest zerowane i uruchamiane od nowa bez drugiego zadania (R4). *Given* przepis bez pozycji `item`, *Then* przycisk jest nieaktywny z „Brak składników do normalizacji.” (R2).
9. **Błąd uruchomienia.** *Given* potwierdzenie, *When* uruchomienie się nie powiedzie (sieć, przepis wypadł z listy), *Then* widać „Nie udało się uruchomić normalizacji.” z ponowieniem, a status i listy zostają jak przed próbą (R10).
10. **Błąd odpytywania.** *Given* `PENDING` i trwające odpytywanie, *When* odczyt statusu się nie powiedzie, *Then* treść zostaje, odpytywanie ustaje, widać „Nie udało się odświeżyć statusu.” i „Odśwież” (R10).
11. **Dostęp.** *Given* żądanie uruchomienia, *When* wywoła je osoba bez roli `admin` albo administrator dla przepisu prywatnego, szkicu, usuniętego lub nieistniejącego, *Then* zadanie się nie tworzy, status przepisu nie zmienia, a okno (jeśli to ono wołało) pokazuje błąd z R10 (R1).
12. **Brak skutków ubocznych.** *Given* uruchomiona normalizacja, *When* administrator odświeża listę, *Then* `GET /admin/recipes` nie ma statusu ani składników; odczyt właściciela i `POST /recipes/{id}/normalized-ingredients/refresh` działają jak przed zmianą, a właściciel dla cudzego przepisu nadal dostaje odmowę (R11).
13. **Układ i dostępność.** *Given* okno z przyciskiem, panelem potwierdzenia i komunikatami, *When* administrator używa klawiatury i czytnika, *Then* fokus przechodzi na panel potwierdzenia po kliknięciu i wraca na przycisk po anulowaniu; zmiany statusu (w toku, zakończona, nieudana, dłużej niż zwykle, błędy) są ogłaszane; układ stosuje R12 od 960 px i poniżej.

---

## Przypadki brzegowe

- Dwa szybkie kliknięcia potwierdzenia albo dwóch administratorów jednocześnie: powstaje jedno zadanie, drugie żądanie resetuje to samo zadanie albo, gdy worker je przetwarza od mniej niż 10 minut, nie zmienia go (R4).
- Przepis edytowany przez autora w trakcie normalizacji: zapis przepisu zakolejkowuje własną normalizację (jedno zadanie na przepis); wynik odpowiada ostatniemu zakolejkowaniu. Okno pokazuje status z odczytu.
- Przepis staje się prywatny lub usunięty w trakcie: odpytywanie kończy się błędem z R10; zadanie dla usuniętego przepisu worker pomija.
- Odpowiedź odczytu z innym `recipe_id` niż w oknie albo nieczytelny zapis: jak w PS-125 — błąd z ponowieniem; stan oczekiwania nie jest zgadywany.
- Zmiana wiersza (drugi „Składniki”) w trakcie odpytywania: odpytywanie poprzedniego przepisu ustaje, obowiązuje ostatni wiersz.
- Przepis z samymi nagłówkami sekcji: przycisk nieaktywny (R2), żadne zadanie nie powstaje.

---

## Decyzje i założenia

### Decyzje użytkownika (runda 1)

1. **Czekanie na wynik.** Po uruchomieniu okno samo odpytuje status co kilka sekund (do ok. 2 min), potem przechodzi na ręczne „Odśwież”. Odrzucone: wyłącznie ręczne odświeżanie i odpytywanie bez limitu.
2. **Stare nazwy.** Jak dziś: `PENDING`, potem `READY`/`FAILED`; bez zmian w workerze. Odrzucone: zachowanie starych nazw widocznych do końca oraz zmiany w workerze.
3. **Potwierdzenie.** Przed uruchomieniem potwierdzenie w oknie: „Ponowna normalizacja zastąpi obecne nazwy. Kontynuować?”. Odrzucone: uruchomienie jednym kliknięciem.

### Założenia (przyjęte przy zapisie)

1. Funkcja jest tylko w oknie PS-125 (przycisk „Normalizuj ponownie”); lista nie dostaje nowych kolumn ani akcji.
2. Operacja dotyczy jednego wariantu (`recipes.id`) z okna, nie całej grupy wariantów; zakres przepisów jak w PS-125 (publiczne, nieusunięte).
3. Odczyt administracyjny składników i statusu z PS-125 jest ponownie używany do odpytywania; nie ma osobnego odczytu statusu.
4. Uruchomienie jest osobną ścieżką administracyjną w funkcji `admin` (rola z JWT, nigdy z body). Obecne RPC jest ograniczone do właściciela, a ścieżka właściciela nie zmienia zachowania. Sposób zakolejkowania ustali plan implementacji.
5. Interwał odpytywania to ok. 5 sekund, limit ok. 2 minut; wartości są stałymi frontu, a nie ustawieniem administratora.
6. Normalizacja dla zakolejkowanego przepisu nie zużywa kredytów AI żadnego użytkownika (dziś ich nie zużywa); koszt wywołań modelu ponosi projekt, więc obrona przed nadużyciem to potwierdzenie i ochrona zadania przetwarzanego od mniej niż 10 minut.
7. Jedno zadanie na przepis: żądanie przy `PENDING` resetuje je (próby, błąd, termin), a nie dubluje. Próg 10 minut dla „w trakcie” to założenie (typowe przetwarzanie trwa sekundy); pozwala odblokować zawieszone zadanie po awarii workera.
8. Zamknięcie okna nie przerywa zadania i nie wznawia odpytywania po ponownym otwarciu (R9); wybór: prostota, bez globalnego stanu.
9. Nie ma trwałego dziennika działań administratora; wystarczy log operacji po stronie funkcji (identyfikator administratora, przepis, wynik zakolejkowania).
10. Brak zmian w `GET /admin/recipes`, odczycie właściciela, kontrakcie `GET /admin/recipes/{id}/ingredients` ani w promptach AI; ewentualne nowe DTO uruchomienia trafia do `shared/contracts/types.ts`.
11. Komunikaty (R2–R10) są po polsku i ogłaszane przez `aria-live`; panel potwierdzenia jest częścią okna, nie osobnym oknem na oknie.

### Otwarte kwestie

- Worker nie ustawia statusu przepisu dla zadania „bez pozycji `item`” (zostaje `PENDING`). Historyjka omija to przez R2 i niczego w workerze nie zmienia; kwestia istnieje dla zapisów właściciela.
- Zadanie zawieszone w stanie `RUNNING` (awaria workera) nie ma automatycznego odzyskiwania; administrator może je odblokować przyciskiem po 10 minutach (R4).
- Czy zadanie ma być przypisane do administratora czy do autora przepisu (pole `user_id` w kolejce, używane tylko do logów workera) — rozstrzyga plan implementacji; wpływu na użytkownika brak.

---

## Miernik sukcesu

Administrator, widząc w oknie „Składniki” nieprawidłowe nazwy znormalizowane, uruchamia ponowną normalizację po potwierdzeniu i bez opuszczania listy widzi nowy wynik (`READY`) albo wyraźny komunikat o niepowodzeniu lub dłuższym czasie, z możliwością odświeżenia i ponowienia. Odczyt administracyjny, lista, ścieżka właściciela i worker zachowują dotychczasowe zachowanie.

---

## Definition of Done

- W oknie „Składniki” działa „Normalizuj ponownie” z potwierdzeniem, odpytywaniem do ok. 2 minut i ręcznym „Odśwież”; scenariusze 1–13 spełnione od 960 px i poniżej.
- Uruchomienie odrzuca osobę bez roli `admin` i przepis spoza publicznych nieusuniętych; przy `PENDING` resetuje istniejące zadanie, nie tworząc drugiego. Odczyt właściciela, jego odświeżanie i `GET /admin/recipes` bez zmian zachowania. Migracja (jeśli potrzebna) spełnia reguły `security definer` (`revoke`/`grant`, kontrola uprawnień).
- Testy jednostkowe: Vitest (przycisk i jego stany, potwierdzenie, uruchomienie, odpytywanie i jego zatrzymanie, limit czasu, „Odśwież”, błędy, układ, dostępność) oraz `deno test` (uruchomienie przez admina, odmowy, idempotencja, brak zmian odczytu właściciela). Bez E2E.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna w przeglądarce: potwierdzenie i anulowanie, przejście `PENDING` → `READY`, `FAILED`, limit 2 minut z „Odśwież”, przepis bez `item`, błąd uruchomienia, szerokość poniżej 960 px. Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-126 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-04 | analiza | Utworzono historyjkę PS-126 (ponowna normalizacja z okna „Składniki”). | Zgłoszenie użytkownika i odpowiedzi z rundy 1 pytań. |
| 2026-12-04 | implementacja | R2, R3, R4, scenariusze 3 i 8: przycisk aktywny także przy `PENDING`; żądanie resetuje zadanie (poza `RUNNING` < 10 min). | Prośba użytkownika po implementacji; próg 10 min to założenie. |
