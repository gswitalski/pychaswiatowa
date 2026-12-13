# PS-152 — weryfikacja

## 2026-12-13 22:30 ps-api-implementer

Hook `subagentStop` nie dopisał wpisu. Uzupełnione z raportu implementera.

| Weryfikacja | Wynik |
|---|---|
| Preflight Deno/Supabase/Docker | PASS |
| Migracja lokalna/RLS/RPC | PASS |
| Generowanie typów | PASS |
| deno check / deno test | PASS |
| Smoke test workera | PASS |

Migracja `20261213210000_ps152_recently_visited_recipes.sql` dodaje RPC `get_recently_visited_recipes` (`security definer`, tylko `service_role`). Weryfikacja mutacyjna ACL: po tymczasowym `grant` dla `anon`/`authenticated` test ACL padł, po przywróceniu przeszedł. `EXPLAIN ANALYZE` na 50 tys. wejść: ok. 94 ms (próg 150 ms); na produkcji warto powtórzyć. Testy RPC na lokalnej bazie zostawiają wpisy w `recipe_detail_visits` (`service_role` nie ma `DELETE`), więc po uruchomieniu wymagają ręcznego czyszczenia przez `postgres`.

## 2026-12-13 22:45 ps-view-implementer

Hook `subagentStop` nie dopisał wpisu. Uzupełnione z raportu implementera i ponownego uruchomienia przez orkiestratora.

| Weryfikacja | Wynik |
|---|---|
| npm run lint | PASS |
| npm run test:run | PASS |
| npm run build | PASS |
| Przeglądarka | PASS |
| deno test | PASS |

Orkiestrator: Vitest 107 plików, 712 zaliczonych, 10 pominiętych. Deno 390 zaliczonych, 0 niezaliczonych, 8 pominiętych. `npm run lint` i `npm run build` zakończone kodem 0.

Przeglądarka (orkiestrator, bo implementer jej nie uruchamiał): zwykły użytkownik bez historii na `/` nie widzi sekcji. Po wejściu na 9 przepisów sekcja na `/` pokazuje 4 ostatnie (Gulasz węgierski, Koktajl bananowy, Jogurt grecki z miodem, Granola) i 4 najczęstsze bez duplikatów (Galaretka, Lasagne, Tiramisu, ps204t-7cda8502-lody); własne przepisy otwierają `/recipes/…`, cudze `/explore/recipes/…`. Wejście w edycję przepisu (`/recipes/31/edit`) nie dodało wpisu. Przy 375 px karty układają się w jednej kolumnie. Gość na `/` sekcji nie widzi. Nie klikano stanu błędu ani „Spróbuj ponownie” (pokryte Vitest) ani normalizacji legacy URL w przeglądarce (pokryte Vitest). Dane testowe wejść użytkownika testowego usunięto z lokalnej bazy.

## 2026-12-13 22:50 poprawka po bramce

Użytkownik: cała sekcja ma jeden tytuł „Ostatnio odwiedzone”, bez podnagłówków, jako jedna siatka. Vitest 712 zaliczonych, lint i build po poprawce. Przeglądarka: jeden `h2` „Ostatnio odwiedzone”, brak podnagłówków, jedna siatka 8 kart (4 ostatnie, potem 4 najczęstsze).
