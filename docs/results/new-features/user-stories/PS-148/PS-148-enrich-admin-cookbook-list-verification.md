# PS-148 — weryfikacja

## API — ps-api-implementer

| Weryfikacja | Wynik | Zakres |
|---|---|---|
| Preflight API i stan migracji | PASS | Deno, Docker i lokalny Supabase działają; brak dryfu i zmian migracji, RLS lub RPC. |
| Typy lokalnego Supabase | PASS | Kontrakt listy nie zmienia schematu bazy. |
| `deno check` i celowany `deno test` | PASS | Funkcja `admin`, w tym przypadki błędnego agregatu i licznika zero. |
| `deno lint` względem HEAD | PASS | Bez nowych wskazań. Samodzielny lint nadal zwraca istniejące `no-import-prefix` i `require-await`. |
| `deno test --allow-all --unstable --node-modules-dir=none supabase/functions` | PASS | 362 zaliczone, 4 warunkowo pominięte. |
| Lokalny PostgREST i smoke workera | PASS | Jeden relacyjny SELECT; PostgREST zwraca tablicę `[{ count: … }]`. Lista zwraca licznik zero i dodatnie liczniki, `401` bez sesji, `403` dla zwykłego konta, `200` dla administratora. Publiczne promowane książki nadal zwracają `200` bez nowego pola. |

Ręczny smoke korzystał z istniejących danych. Nie modyfikowano spisów, flag
ani książek; przypadki liczenia i obsługi awarii agregatu sprawdzają też testy.

## Widoki — ps-view-implementer

| Weryfikacja | Wynik | Zakres |
|---|---|---|
| `npm run lint` | PASS | Pełny lint Angulara. |
| `npm run test:run` | PASS | 102 pliki, 656 zaliczonych, 10 pominiętych. |
| `npm run build` | PASS | Istniejące ostrzeżenia budowania, bez nowych. |
| Przeglądarka, 1280 px i 375 px | PASS | Administrator widzi miniatury Storage, znacznik zastępczy, pusty i niepusty podtytuł oraz liczniki `0`, `1`, `13`, `10` i `11`. Przy 375 px tabela przewija się do ostatniego przycisku; akcja edycji prowadzi do szczegółów. Gość trafia do logowania. |

Adres HTTP(S) okładki, błąd obrazu, odświeżanie i akcje listy sprawdzano
w Vitest. Odmowę dostępu zwykłemu kontu potwierdzono w rzeczywistym API
(`403`); nie powtórzono logowania tego konta w przeglądarce.
