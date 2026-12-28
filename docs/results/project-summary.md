# PychaŚwiatowa — rejestr zrealizowanych historyjek

Indeks dokumentacji projektu. Ten plik jest krótki celowo: **jeden wiersz na historyjkę**.
Szczegóły funkcji są w historyjkach i planach (`docs/results/new-features/user-stories/PS-{N}/`,
`docs/results/impl-plans/`), w kodzie i w git.

| Dokument | Zawartość | Utrzymanie |
|---|---|---|
| `docs/results/project-brief.md` | Skrót dla planerów: stack, role, architektura, konwencje | Ręcznie, tylko przy zmianie architektury |
| `docs/results/project-reference.md` | Tabele, widoki, RPC, enumy, Edge Functions, trasy, guardy, migracje | **Generowany z kodu** (`.cursor/hooks/generate-reference.ps1`) |
| `docs/results/project-prd.md` | PRD, historyjki początkowe, dostarczone funkcje, backlog, plan testów | Stabilny, zmieniany świadomie |
| `docs/results/e2e/e2e-strategy.md`, `docs/results/e2e/e2e-coverage.md` | Strategia i plan wdrożenia testów E2E; rejestr pokrycia z priorytetami | Strategia ręcznie; rejestr przez `.cursor/hooks/e2e-coverage.ps1 -Update` |
| `docs/skills-guide.md` | Ściąga: skille, subagenci, hooki — wywołanie, parametry, przypadki użycia | Ręcznie, przy zmianie procesu w `.cursor/` |
| `docs/archive/project-summary-2026-11-13.md` | Pełne summary sprzed rozdzielenia | Archiwum, nie aktualizować |

Status: `zakończone` = brak zgłoszonych braków weryfikacji (statusy przeniesiono z dawnego
summary bez ponownej weryfikacji);
`zaimplementowane, niezweryfikowane` = są braki wymienione w ostatniej kolumnie.

## Historyjki

| ID | Funkcja | Status | Braki weryfikacji |
|---|---|---|---|
| — | Google OAuth: logowanie i rejestracja, uzupełnienie profilu | zakończone | — |
| PS-63 | Strona cennika `/pricing` i regulamin subskrypcji `/legal/subscription` (oferta Premium; bez trialu, oszczędność ~41%) | zakończone | — |
| PS-66 | Checkout i płatności Stripe (karta; BLIK w API, ukryty w UI), webhook, `/billing/payments`, wygaszanie subskrypcji | zaimplementowane, niezweryfikowane | konfiguracja Stripe/sekretów, test z kartą testową i webhookiem (Stripe CLI), `deno test`/`vitest` całości, smoke na produkcji (karta live ze zwrotem), weryfikacja regulaminu przez prawnika i księgową |
| PS-64 | Kredyty AI (pule `draft` i `image`, reset miesięczny) | zakończone | — |
| PS-91 | Metadane draftu AI (`POST /ai/recipes/draft`) | zakończone | — |
| PS-100 | Wiele zdjęć draftu AI (1–5) | zakończone | — |
| PS-65 | Limit „Mojego planu” dla Free (domyślnie 7, `PLAN_LIMIT_FREE`) | zakończone | — |
| PS-92 | Przycisk „Wklej ze schowka” | zakończone | — |
| PS-95 | Osobiste flagi przepisów (ulubiony, chcę wypróbować) | zakończone | — |
| PS-96 | Filtry przepisów w Odkrywaj | zakończone | — |
| PS-99 | Oceny przepisów (1–5) | zakończone | — |
| PS-31 | Prywatna notatka użytkownika przy przepisie | zakończone | — |
| PS-15 | Autor przepisu na widoku szczegółowym | zaimplementowane, niezweryfikowane | Deno `check`/`test`, smoke API, test w przeglądarce |
| PS-37 | Nazwa użytkownika w topbarze | zaimplementowane, niezweryfikowane | Deno (CI `validate-backend`), smoke API, test w przeglądarce |
| PS-204 | Tabela przepisów publicznych w panelu admina (`/admin/recipes`) | zaimplementowane, niezweryfikowane | smoke `200`/`403`, test w przeglądarce, `pl-x-icu` na produkcji, `deno lint` |
| PS-107 | Filtrowanie tabeli przepisów w panelu admina po polach kolumn | zaimplementowane, niezweryfikowane | smoke z kontami, `deno test` całego `supabase/functions` (wcześniejsze błędy typów w recipes/plan/ai), test w przeglądarce, `deno lint` |
| PS-108 | Model grupy przepisu (`recipe_families`), migracja i widoczność (bez zmian UI) | zaimplementowane, niezweryfikowane | smoke z kontami, `deno lint`, migracja na kopii danych produkcyjnych, `deno check explore` (istniejące błędy `RecipeDetailFullRow`) |
| PS-109 | Zarządzanie wariantami przepisu przez właściciela (flaga `feature_flags`, endpointy wariantów, ekran „Warianty” przy edycji) | zaimplementowane, niezweryfikowane | smoke z kontami i Storage (kopia zdjęcia), integracyjne GWT 3–4/7–18 i test współbieżności, `deno lint` (istniejące 14 problemów), test w przeglądarce (UX/mobile/dostępność), dialogi Material zamiast `prompt`/`confirm` |
| PS-110 | Przełącznik wariantów na szczegółach przepisu (`?variant=`, lista wariantów w `GET /recipes/{id}` i `GET /explore/recipes/{id}`) | zaimplementowane, niezweryfikowane | smoke z kontami, integracyjne GWT 10 i 22, testy mutacyjne ACL/wyścigów, testy widoków GWT 14–17/20–23/25/27, `deno lint` (istniejące problemy), test w przeglądarce (UX/mobile/dostępność) |
| PS-111 | Grupowanie list i wyszukiwania wariantów (Explore, „Moje przepisy”, kolekcje, pasek boczny, wyszukiwarka; RPC `get_recipes_list`) | zaimplementowane, niezweryfikowane | smoke z kontami, GWT na realnej bazie (N/K, kursor, kolekcja ponad limit), `deno lint` (44 problemy w zmienianych funkcjach, nierozdzielone na istniejące), `supabase db lint` (istniejące `AUTHZ1`), test w przeglądarce (UX/mobile/dostępność) |
| PS-112 | Działania użytkownika na wariancie i integracje (znaczniki stanu w przełączniku, `Nazwa · wariant` w planie/zakupach, limit Free tylko dla dostępnych wpisów, czyszczenie przy usuwaniu wariantu/grupy, panel admina: kolumna „Wariant” i `variants_count`; RPC `admin_get_*_page_v2`) | zaimplementowane, niezweryfikowane | smoke z kontami, GWT na realnej bazie (wiele kont, wyścig limitu, czyszczenie), niewielkie pokrycie testami nowych scenariuszy (Deno +1, Vitest +2), migawka `active_variant_count` w `shopping_list_items`, `deno lint` (istniejące ostrzeżenia), test w przeglądarce (UX/mobile/dostępność) |
| PS-115 | Nazwy wariantów w jednym wierszu karty (bez licznika) i krótszy stan na szczegółach (bez „w planie” i „ocena N”) | zaimplementowane, niezweryfikowane | smoke z kontami, `deno lint` (istniejące problemy poza tą zmianą) |
| PS-116 | RLS przepisów: odczyt własnych i publicznych dla zalogowanych, zapis tylko rolą serwisową, `security_invoker` na `recipe_details` | zaimplementowane, niezweryfikowane | smoke z kontami, `deno lint` (istniejące problemy repozytorium) |
| PS-118 | Wariant przepisu utworzony przez AI („Dodaj z AI”, ekran „Dodaj wariant przepisu (AI)”, zapis `POST /recipes/{id}/variants/ai`) | zaimplementowane, niezweryfikowane | smoke z kontami, współbieżny zapis, test w przeglądarce |
| PS-119 | Wariant przepisu generowany przez AI z krótkiego opisu („Opis AI” w asyście wariantu, `source=variant_instruction` w `POST /ai/recipes/draft`, baner „Co zmieniło AI”) | zaimplementowane, niezweryfikowane | smoke z kontami, test promptu na realnym modelu (odrzucenia, `changes_summary`), test jednostkowy banera w `recipe-form`, test w przeglądarce (UX/mobile/dostępność) |
| PS-120 | Flaga air fryer przy wariancie przepisu (przełącznik w formularzu, filtr Odkrywaj `air_fryer=true`, ikona i chip) | zaimplementowane, niezweryfikowane | smoke z kontami, testy jednostkowe scenariuszy 1–6 formularza, test w przeglądarce, `deno lint` (istniejące problemy) |
| PS-121 | Oznaczenie własnej kolekcji jako ulubionej (przełącznik na liście i w szczegółach, `PUT /collections/{id}/favorite`) | zaimplementowane, niezweryfikowane | smoke z kontami, RLS lokalny `collections` (wyłączony mimo migracji bazowej), testy strony szczegółów, test w przeglądarce, `deno lint` (istniejące problemy) |
| PS-123 | Okładka kolekcji ze zdjęcia przepisu (menu na szczegółach, kwadrat nagłówka, miniatura na liście i w menu bocznym, `PUT /collections/{id}/cover`) | zaimplementowane, niezweryfikowane | smoke z kontami, `deno lint` (istniejące problemy w funkcji `collections`), test w przeglądarce |
| PS-124 | Karty kolekcji jak okładki książek kucharskich na liście „Moje kolekcje” | zakończone | — |
| PS-125 | Przycisk „Składniki” na liście przepisów w panelu admina (dwie listy w oknie, `GET /admin/recipes/{id}/ingredients`) | zaimplementowane, niezweryfikowane | smoke z kontami admina, `deno lint` (istniejące problemy), test w przeglądarce |
| PS-126 | Ponowna normalizacja składników z okna „Składniki” w panelu admina (przycisk z potwierdzeniem, także przy normalizacji w toku, `POST /admin/recipes/{id}/ingredients/normalize`, odpytywanie statusu) | zaimplementowane, niezweryfikowane | smoke z kontami admina, obserwacja workera (`RETRY`→`DONE`/`FAILED`), `deno lint` (istniejące problemy), test w przeglądarce |
| PS-128 | Moje ulubione kolekcje na stronie domowej | zakończone | — |
| PS-129 | Sekcja „Wypróbuj” na stronie głównej (do 8 losowych przepisów, `GET /public/recipes/try`) | zaimplementowane, niezweryfikowane | smoke z kontami |
| PS-130 | Utworzenie pustej książki kucharskiej w panelu admina (lista i okno „Dodaj książkę”, `GET`/`POST /admin/cookbooks`) | zaimplementowane, niezweryfikowane | smoke z kontami admina, `deno lint` (istniejące problemy), test w przeglądarce jako administrator (brak konta) |
| PS-131 | Dodawanie wariantów przepisów do książki (strona `/admin/cookbooks/:id`, spis, wyszukiwanie publicznych, kolejność) | zaimplementowane, niezweryfikowane | smoke z kontami admina, test mutacyjny ACL, `deno lint` (istniejące problemy) |
| PS-132 | Checkboxy publikacji i promocji na liście książek w panelu admina (`PATCH /admin/cookbooks/:id/flags`) | zaimplementowane, niezweryfikowane | smoke ze skryptu z kontami admina, ręczne wyścigi i błąd zapisu, `deno lint` (istniejące problemy) |
| PS-133 | Miniatury zdjęć przepisów na spisie książki w panelu admina (między uchwytem a tytułem, placeholder bez zdjęcia) | zaimplementowane, niezweryfikowane | smoke z kontami admina, `deno lint` (istniejące problemy), test w przeglądarce jako administrator (brak konta) |
| PS-134 | Edycja i usuwanie książki kucharskiej w panelu admina (ołówek i kosz na liście, okno „Edytuj książkę”, potwierdzenie usunięcia, `PATCH`/`DELETE /admin/cookbooks/:id`) | zaimplementowane, niezweryfikowane | smoke z kontami admina, test w przeglądarce jako administrator (brak konta) |
| PS-113 | Tytuł zakładki: nazwa przepisu na szczegółach, „PychaŚwiatowa” poza nimi | zakończone | — |
| PS-59 | Przeciąganie zdjęć do asysty AI (tryb Obraz, przepis i wariant) | zakończone | — |
| PS-136 | Okładka książki w panelu admina jako kopia zdjęcia przepisu (nagłówek strony książki, „Ustaw jako okładkę” / „Odśwież okładkę”, `POST /admin/cookbooks/:id/cover`) | zakończone | — |
| PS-137 | Kolor tytułu i podtytuł na okładce książki (pole „Podtytuł”, próbnik na spisie, `PATCH /admin/cookbooks/:id/title-color`) | zakończone | — |
| PS-138 | Wyszukiwanie przepisu w internecie tylko dla administratora (asysta `/recipes/new/assist`, dialog instrukcji, `POST /ai/recipes/web-search-draft`) | zaimplementowane, niezweryfikowane | udane wygenerowanie draftu i zdjęcia ze strony (lokalny edge runtime bez OPENAI_API_KEY) |
| PS-139 | Jeden ekran dodawania przepisu: tekst i zdjęcia naraz, adres z treści, wskazówka do analizy obrazu, wyszukiwanie administratora osobnym przyciskiem | zakończone | — |
| PS-141 | Dodawanie publicznego przepisu do książek z widoku przepisu (tylko administrator) | zakończone | — |
| PS-143 | Promowane książki kucharskie na stronie głównej (do 8 okładek, `GET /public/cookbooks/promoted`) | zakończone | — |
| PS-144 | Widok publicznej książki kucharskiej (`GET /public/cookbooks/{id}`, trasa `/cookbooks/:id`) | zakończone | — |
| PS-145 | Edycja danych książki w miejscu: małe okno z samym tytułem, pola tytułu, podtytułu i opisu na stronie książki, przełączniki flag na liście i na stronie | zakończone | — |

Znane ryzyko PS-204: funkcje `security definer` admina mają teraz `execute` tylko dla
`service_role`; inne funkcje admin/RPC z niepełnym `revoke` nie zostały zinwentaryzowane
(osobne zgłoszenie bezpieczeństwa). Przyszłe migracje przebudowujące te funkcje muszą
powtórzyć `revoke`.
| PS-146 | Generowanie okładki książki przez AI (Nano Banana): podgląd i zatwierdzenie, kolor tytułu z canvasu (`POST /admin/cookbooks/{id}/ai-cover/generate`, `PUT /admin/cookbooks/{id}/ai-cover`) | zakończone | usunięcie starego pliku w Storage nie sprawdzone bezpośrednio |
| PS-147 | Generowanie podtytułu i opisu książki przez AI: edytowalny podgląd, wspólny zapis i ochrona przed nadpisaniem zmian | zakończone | — |
| PS-148 | Miniatury okładek, podtytuły i liczniki pozycji spisu na liście książek administratora | zaimplementowane, niezweryfikowane | Odmowa dla zwykłego konta potwierdzona w API, ale nie w przeglądarce. |
| PS-150 | Zapis wejść na szczegóły przepisu i dziennik na liście przepisów publicznych | zakończone | — |
| PS-151 | Kolumna liczby wejść na liście przepisów publicznych | zakończone | — |
| PS-152 | Ostatnio odwiedzane i najczęściej odwiedzane przepisy na stronie głównej (4 + 4 karty, bez duplikatów) | zakończone | — |
| PS-154 | Katalog opublikowanych książek kucharskich w menu głównym | zaimplementowane, niezweryfikowane | smoke API i przeglądarka (Docker wyłączony) |
| PS-156 | Zapis pochodzenia zdjęcia i tekstu oraz migracja istniejących obrazów | zakończone | — |
| PS-157 | Wybór pochodzenia zdjęcia przy wgraniu i blokada generatora | zakończone | — |
| PS-158 | Uzupełnienie regulaminu serwisu o zasady treści AI | zakończone | — |
| PS-159 | Widoczna etykieta zdjęcia przepisu i wariantu | zakończone | — |
| PS-160 | Etykieta okładki książki z chwili ustawienia | zakończone | generator okładki i błąd zapisu nieklikane w przeglądarce |
| PS-161 | Etykieta wariantu z Opisu AI i dopisek diety wysokiego ryzyka | zakończone | kopia wariantu i widok gościa nieklikane w przeglądarce |
| PS-166 | Źródła potraw przy pozycji listy zakupów (najechanie, stuknięcie, link do przepisu) | zakończone | niedostępny przepis nie był na liście testowej |
| PS-67 | Zarządzanie subskrypcją Premium (status, anulowanie, wznowienie, portal, grace, maile) | zaimplementowane, niezweryfikowane | konfiguracja Stripe Customer Portal, webhooków i Resend; scenariusz live anulowania i BLIK |
| PS-171 | Wejście „Gotuj” i nawigacja kroków | zakończone | konto administratora i wyłączenie zgody Clickio nieklikane osobno w przeglądarce |
| PS-172 | Składniki w trybie gotowania | zakończone | pusty stan i wskazówki pokryte Vitest (brak takich seedów); premium i admin nieklikane osobno |
| PS-173 | Utrzymanie ekranu w trybie gotowania | zakończone | iPhone Safari/PWA nie sprawdzone (brak urządzenia); automatyczna przeglądarka odrzuca Wake Lock |
| PS-174 | Ręczne timery w trybie gotowania | zakończone | dźwięk, wibracja i zgaszony ekran nie sprawdzone w automatycznej przeglądarce |
| PS-178 | Ukrycie listy składników w trybie gotowania | zakończone | pusty stan i wskazówki pokryte Vitest (brak takich seedów); premium i admin nieklikane osobno |
| PS-175 | Propozycja czasu z tekstu kroku w trybie gotowania | zakończone | premium i admin nieklikane osobno; limit 5 pokryty Vitest |
| PS-176 | Lokalny zapis kroku i timerów w trybie gotowania | zakończone | dźwięk, wibracja i zgaszony ekran nie sprawdzone w automatycznej przeglądarce |
| PS-177 | Pasek timerów na szczegółach przepisu | zakończone | dźwięk, wibracja i zgaszony ekran nie sprawdzone w automatycznej przeglądarce |
| PS-179 | Ikona ukrywania składników w trybie gotowania | zakończone | pusty stan pokryty Vitest (brak takiego seeda); premium nieklikane osobno |
| PS-180 | Przyklejone przyciski Wstecz i Dalej w trybie gotowania | zakończone | klawiatura telefonu nie sprawdzona w automatycznej przeglądarce; premium i admin nieklikane osobno |
| PS-181 | Poprawa wyglądu timera w trybie gotowania | zakończone | dźwięk, wibracja i zgaszony ekran nie sprawdzone w automatycznej przeglądarce; premium i admin nieklikane osobno |
| PS-184 | Zachowanie łyżeczek i łyżek w szkicu AI z ułamkami Unicode | zakończone | zdjęcia, URL, wariant i wyszukiwanie admina nieklikane osobno; worker normalizacji lokalnie został PENDING |
| PS-185 | Korekta edytorska istniejącego przepisu | zakończone | konto premium jako inny użytkownik nieklikane osobno (uzupełnienie profilu); odmowę sprawdzono kontem administratora |
| PS-186 | Przedrostek środowiska w tytule zakładki | zakończone | staging i produkcja na żywo nie sprawdzone lokalnie |
