# PychaŚwiatowa — rejestr pokrycia testami E2E

Rejestr wszystkich funkcji, które powinny mieć test E2E (Playwright), z priorytetem i statusem.
Strategia i zasady: `docs/results/e2e/e2e-strategy.md`. Przewodnik pisania: `e2e/README.md`.

**Jak utrzymywać.** Kolumny `Status` i `Spec` odświeża skrypt
`powershell -NoProfile -File .cursor/hooks/e2e-coverage.ps1 -Update` na podstawie tagów
`@PS-{N}` / `@PRD-{N}` w tytułach testów (`e2e/specs/**`) i dopisuje nowe historyjki jako
`P2` / `brak`. Ręcznie zmieniasz tylko `Obszar`, `Priorytet` i statusy `ręcznie`,
`nie dotyczy`, `częściowo` (skrypt ich nie nadpisuje).

**Statusy:** `brak` (do napisania), `pokryte` (jest aktywny test), `częściowo` (test pokrywa
tylko część scenariuszy), `fixme` (test czeka na naprawę błędu produktu), `ręcznie` (świadomie
nieautomatyzowane, z powodem w strategii), `nie dotyczy` (brak ekranu/zachowania w przeglądarce).

**Priorytety:** `P0` krytyczne ścieżki biznesowe i bezpieczeństwo; `P1` ważne funkcje
użytkowe; `P2` pozostałe. Wiersze `PRD-{N}` to scenariusze z `project-prd.md` (sekcja 7), które
nie są jedną historyjką.

| ID | Obszar | Funkcja | Priorytet | Status | Spec |
|---|---|---|---|---|---|
| PRD-1 | auth | Rejestracja, potwierdzenie e-mail, logowanie (zgoda marketingowa) | P0 | pokryte | e2e/specs/auth/register-confirm-login.spec.ts |
| PRD-2 | auth | Google OAuth: anulowanie i błąd (`/login?error=…`); sukces tylko ręcznie | P0 | pokryte | e2e/specs/auth/google-oauth-cancel-error.spec.ts |
| PRD-3 | recipes | Cykl życia przepisu: tworzenie, lista, szczegóły, edycja, usuwanie | P0 | pokryte | e2e/specs/recipes/recipe-lifecycle.spec.ts |
| PRD-4 | collections | Kolekcje, plan i lista zakupów (podstawowe przepływy) | P1 | pokryte | e2e/specs/collections/collections-plan-shopping-flows.spec.ts |
| PRD-5 | admin | Admin: lista użytkowników, zmiana roli, odmowa dostępu dla `user` | P0 | pokryte | e2e/specs/admin/admin-users-roles.spec.ts, e2e/specs/auth/login.spec.ts |
| PRD-6 | ai | Feature gating AI: `user` w limicie próbnych kredytów, brak zdjęcia AI | P0 | pokryte | e2e/specs/ai/ai-feature-gating.spec.ts |
| PRD-7 | ai | Kredyty AI: wskaźnik, wyczerpanie puli (dialog, `402`), admin bez limitu | P0 | pokryte | e2e/specs/ai/ai-credits.spec.ts |
| PRD-8 | checkout | Cennik `/pricing` i `/checkout` do przekierowania Stripe (stub) | P0 | pokryte | e2e/specs/checkout/pricing-checkout.spec.ts |
| PS-15 | recipes | Autor przepisu na widoku szczegółowym | P2 | brak | — |
| PS-31 | recipes | Prywatna notatka użytkownika przy przepisie | P1 | częściowo | e2e/specs/recipes/recipe-note.spec.ts |
| PS-34 | ai | ai-recipe-description-improvement | P2 | brak | — |
| PS-37 | layout | Nazwa użytkownika w topbarze | P2 | brak | — |
| PS-59 | ai | Przeciąganie zdjęć do asysty AI (tryb Obraz, przepis i wariant) | P2 | brak | — |
| PS-67 | checkout | Zarządzanie subskrypcją Premium (status, anulowanie, wznowienie, portal, grace, maile) | P0 | pokryte | e2e/specs/checkout/manage-premium-subscription-lifecycle.spec.ts |
| PS-91 | ai | Metadane draftu AI (`POST /ai/recipes/draft`) | P1 | brak | — |
| PS-92 | recipes | Przycisk „Wklej ze schowka” | P1 | brak | — |
| PS-93 | recipes | mobile-camera-capture | P2 | brak | — |
| PS-95 | recipes | Osobiste flagi przepisów (ulubiony, chcę wypróbować) | P1 | pokryte | e2e/specs/recipes/recipe-flags.spec.ts |
| PS-96 | explore | Filtry przepisów w Odkrywaj | P1 | brak | — |
| PS-97 | ai | ai-recipe-from-url | P1 | brak | — |
| PS-99 | recipes | Oceny przepisów (1–5) | P1 | brak | — |
| PS-100 | ai | Wiele zdjęć draftu AI (1–5) | P1 | brak | — |
| PS-107 | admin | Filtrowanie tabeli przepisów w panelu admina po polach kolumn | P2 | brak | — |
| PS-108 | recipes | Model grupy przepisu (`recipe_families`), migracja i widoczność (bez zmian UI) | P2 | nie dotyczy | — |
| PS-109 | recipes | Zarządzanie wariantami przepisu przez właściciela (flaga `feature_flags`, endpointy war... | P1 | brak | — |
| PS-110 | recipes | Przełącznik wariantów na szczegółach przepisu (`?variant=`, lista wariantów w `GET /rec... | P1 | brak | — |
| PS-111 | recipes | Grupowanie list i wyszukiwania wariantów (Explore, „Moje przepisy”, kolekcje, pasek boc... | P1 | brak | — |
| PS-112 | recipes | Działania użytkownika na wariancie i integracje (znaczniki stanu w przełączniku, `Nazwa... | P2 | brak | — |
| PS-113 | layout | Tytuł zakładki: nazwa przepisu na szczegółach, „PychaŚwiatowa” poza nimi | P2 | brak | — |
| PS-115 | recipes | Nazwy wariantów w jednym wierszu karty (bez licznika) i krótszy stan na szczegółach (be... | P2 | brak | — |
| PS-116 | recipes | RLS przepisów: odczyt własnych i publicznych dla zalogowanych, zapis tylko rolą serwiso... | P2 | nie dotyczy | — |
| PS-118 | ai | Wariant przepisu utworzony przez AI („Dodaj z AI”, ekran „Dodaj wariant przepisu (AI)”,... | P1 | brak | — |
| PS-119 | ai | Wariant przepisu generowany przez AI z krótkiego opisu („Opis AI” w asyście wariantu, `... | P1 | brak | — |
| PS-120 | recipes | Flaga air fryer przy wariancie przepisu (przełącznik w formularzu, filtr Odkrywaj `air_... | P2 | brak | — |
| PS-121 | collections | Oznaczenie własnej kolekcji jako ulubionej (przełącznik na liście i w szczegółach, `PUT... | P1 | brak | — |
| PS-123 | collections | Okładka kolekcji ze zdjęcia przepisu (menu na szczegółach, kwadrat nagłówka, miniatura ... | P2 | brak | — |
| PS-124 | collections | Karty kolekcji jak okładki książek kucharskich na liście „Moje kolekcje” | P2 | brak | — |
| PS-125 | admin | Przycisk „Składniki” na liście przepisów w panelu admina (dwie listy w oknie, `GET /adm... | P2 | brak | — |
| PS-126 | admin | Ponowna normalizacja składników z okna „Składniki” w panelu admina (przycisk z potwierd... | P2 | brak | — |
| PS-128 | landing | Moje ulubione kolekcje na stronie domowej | P2 | brak | — |
| PS-129 | landing | Sekcja „Wypróbuj” na stronie głównej (do 8 losowych przepisów, `GET /public/recipes/try`) | P2 | brak | — |
| PS-130 | admin | Utworzenie pustej książki kucharskiej w panelu admina (lista i okno „Dodaj książkę”, `G... | P1 | brak | — |
| PS-131 | admin | Dodawanie wariantów przepisów do książki (strona `/admin/cookbooks/:id`, spis, wyszukiw... | P1 | brak | — |
| PS-132 | admin | Checkboxy publikacji i promocji na liście książek w panelu admina (`PATCH /admin/cookbo... | P2 | brak | — |
| PS-133 | admin | Miniatury zdjęć przepisów na spisie książki w panelu admina (między uchwytem a tytułem,... | P2 | brak | — |
| PS-134 | admin | Edycja i usuwanie książki kucharskiej w panelu admina (ołówek i kosz na liście, okno „E... | P1 | brak | — |
| PS-136 | admin | Okładka książki w panelu admina jako kopia zdjęcia przepisu (nagłówek strony książki, „... | P2 | brak | — |
| PS-137 | admin | Kolor tytułu i podtytuł na okładce książki (pole „Podtytuł”, próbnik na spisie, `PATCH ... | P2 | brak | — |
| PS-138 | admin | Wyszukiwanie przepisu w internecie tylko dla administratora (asysta `/recipes/new/assis... | P2 | brak | — |
| PS-139 | recipes | Jeden ekran dodawania przepisu: tekst i zdjęcia naraz, adres z treści, wskazówka do ana... | P1 | brak | — |
| PS-141 | admin | Dodawanie publicznego przepisu do książek z widoku przepisu (tylko administrator) | P2 | brak | — |
| PS-143 | landing | Promowane książki kucharskie na stronie głównej (do 8 okładek, `GET /public/cookbooks/p... | P2 | brak | — |
| PS-144 | cookbooks | Widok publicznej książki kucharskiej (`GET /public/cookbooks/{id}`, trasa `/cookbooks/:... | P1 | brak | — |
| PS-145 | admin | Edycja danych książki w miejscu: małe okno z samym tytułem, pola tytułu, podtytułu i op... | P2 | brak | — |
| PS-146 | admin | Generowanie okładki książki przez AI (Nano Banana): podgląd i zatwierdzenie, kolor tytu... | P2 | brak | — |
| PS-147 | admin | Generowanie podtytułu i opisu książki przez AI: edytowalny podgląd, wspólny zapis i och... | P2 | brak | — |
| PS-148 | admin | Miniatury okładek, podtytuły i liczniki pozycji spisu na liście książek administratora | P2 | brak | — |
| PS-150 | admin | Zapis wejść na szczegóły przepisu i dziennik na liście przepisów publicznych | P2 | brak | — |
| PS-151 | admin | Kolumna liczby wejść na liście przepisów publicznych | P2 | brak | — |
| PS-152 | landing | Ostatnio odwiedzane i najczęściej odwiedzane przepisy na stronie głównej (4 + 4 karty, ... | P2 | brak | — |
| PS-154 | cookbooks | Katalog opublikowanych książek kucharskich w menu głównym | P1 | brak | — |
| PS-156 | recipes | Zapis pochodzenia zdjęcia i tekstu oraz migracja istniejących obrazów | P2 | nie dotyczy | — |
| PS-157 | recipes | Wybór pochodzenia zdjęcia przy wgraniu i blokada generatora | P2 | brak | — |
| PS-158 | legal | Uzupełnienie regulaminu serwisu o zasady treści AI | P2 | brak | — |
| PS-159 | recipes | Widoczna etykieta zdjęcia przepisu i wariantu | P2 | brak | — |
| PS-160 | cookbooks | Etykieta okładki książki z chwili ustawienia | P2 | brak | — |
| PS-161 | recipes | Etykieta wariantu z Opisu AI i dopisek diety wysokiego ryzyka | P2 | brak | — |
| PS-166 | shopping | Źródła potraw przy pozycji listy zakupów (najechanie, stuknięcie, link do przepisu) | P1 | brak | — |
| PS-204 | admin | Tabela przepisów publicznych w panelu admina (`/admin/recipes`) | P1 | brak | — |
| PS-171 | ? | Wejście „Gotuj” i nawigacja kroków | P2 | pokryte | e2e/specs/recipes/cooking-mode-ingredients-panel.spec.ts, e2e/specs/recipes/cooking-mode-step-navigation.spec.ts |
| PS-172 | ? | Składniki w trybie gotowania | P2 | pokryte | e2e/specs/recipes/cooking-mode-ingredients-panel.spec.ts, e2e/specs/recipes/cooking-mode-step-navigation.spec.ts |
| PS-173 | ? | Utrzymanie ekranu w trybie gotowania | P2 | pokryte | e2e/specs/recipes/cooking-mode-screen-wake-lock.spec.ts |
| PS-174 | ? | Ręczne timery w trybie gotowania | P2 | pokryte | e2e/specs/recipes/cooking-mode-manual-timers.spec.ts |
| PS-175 | ? | Propozycja czasu z tekstu kroku w trybie gotowania | P2 | pokryte | e2e/specs/recipes/cooking-mode-step-time-suggest.spec.ts |
| PS-176 | ? | Lokalny zapis kroku i timerów w trybie gotowania | P2 | pokryte | e2e/specs/recipes/cooking-mode-hide-ingredients-list.spec.ts, e2e/specs/recipes/cooking-mode-local-progress-access.spec.ts, e2e/specs/recipes/cooking-mode-local-progress-save.spec.ts, e2e/specs/recipes/cooking-mode-local-progress-tabs.spec.ts, e2e/specs/recipes/cooking-mode-manual-timers.spec.ts, e2e/specs/recipes/cooking-mode-screen-wake-lock.spec.ts, e2e/specs/recipes/cooking-mode-step-navigation.spec.ts |
| PS-177 | ? | Pasek timerów na szczegółach przepisu | P2 | pokryte | e2e/specs/recipes/cooking-mode-detail-timer-bar-access.spec.ts, e2e/specs/recipes/cooking-mode-detail-timer-bar-sync.spec.ts, e2e/specs/recipes/cooking-mode-detail-timer-bar.spec.ts, e2e/specs/recipes/cooking-mode-step-navigation.spec.ts |
| PS-178 | ? | Ukrycie listy składników w trybie gotowania | P2 | pokryte | e2e/specs/recipes/cooking-mode-hide-ingredients-list.spec.ts, e2e/specs/recipes/cooking-mode-ingredients-panel.spec.ts |
