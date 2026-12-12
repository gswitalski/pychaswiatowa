# PS-147 — weryfikacja

## API — ps-api-implementer

| Weryfikacja | Wynik | Zakres |
|---|---|---|
| Preflight API i migracji | PASS | Lokalny Supabase i Docker działają, bez dryfu migracji. |
| Migracja i typy | PASS | Migracja zastosowana lokalnie. RLS książek bez zmian, RPC dostępny dla `service_role`, niedostępny dla `anon` i `authenticated`; typ RPC odpowiada migracji. |
| `deno check` | PASS | Funkcje `admin` i `ai`. |
| `deno test --allow-all --unstable --node-modules-dir=none supabase/functions` | PASS | 356 zaliczonych, 0 błędów, 4 warunkowo pominięte. |
| Lint nowych plików Deno | PASS | Serwis tekstów i jego testy. |
| Smoke lokalnej funkcji `admin` | PASS | Obie operacje odrzucają gościa (`401`) i zwykłego użytkownika (`403`). Pusty spis daje `422`. |
| Równoległy zapis na lokalnej bazie | PASS | Dwa żądania z tymi samymi wartościami bazowymi dały `200` i `409`; oba zapisane pola pochodziły z udanego żądania. |

Samodzielny lint Deno wskazuje istniejące problemy w niezmienionych liniach
starszych plików (`no-import-prefix`, `require-await`, `no-unused-vars`).
Nie zmieniono ich w ramach PS-147.

## Widoki — ps-view-implementer

| Weryfikacja | Wynik | Zakres |
|---|---|---|
| `npm run lint` | PASS | Pełny lint Angulara. |
| `npm run test:run` | PASS | 102 pliki; 652 zaliczone, 10 pominiętych. |
| `npm run build` | PASS | Istniejące ostrzeżenia Angulara bez błędów budowania. |
| Przeglądarka (1280 px) | PASS | Administrator: pusty spis, podgląd z przykładową odpowiedzią, edycja obu pól, rzeczywisty zapis do lokalnej bazy, konflikt bez nadpisania i anulowanie. Zwykły użytkownik: przekierowanie na `/forbidden`. |

### Ponowna weryfikacja po zgłoszeniu

Lokalny worker uruchomiony bez `supabase/.env.local` nie otrzymał kluczy
OpenAI i Gemini. Po uruchomieniu `supabase functions serve --env-file
./supabase/.env.local` oba rzeczywiste wywołania lokalnego API przeszły:
tekst książki (`200`, zwrócono podtytuł i opis) oraz obraz przepisu (`200`,
zwrócono obraz). Nie było potrzeby zmieniać kodu. Podgląd, zapis i konflikt
sprawdzono wcześniej w przeglądarce z zastępczą odpowiedzią tylko dla
generowania; przepływ z rzeczywistymi dostawcami sprawdzono bez atrap przez API.
