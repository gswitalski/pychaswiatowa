---
name: ps-implement-view
description: Implementuje widoki Angular i testy Vitest dla PS-N.
disable-model-invocation: true
---
# Implementacja widoków
Wykonaj plan widoków z `docs/results/impl-plans/views/` na podstawie aktualnych
kontraktów (`shared/contracts/types.ts`). Historyjkę czytaj tylko we fragmentach
wskazanych przez plan. Używaj standalone components, `inject`, sygnałów,
`OnPush`, nowego control flow i serwisów wywołujących Edge Functions. Dodaj
testy jednostkowe Vitest sukcesu, błędów i stanów brzegowych. Nie twórz ani nie
uruchamiaj testów Playwright (`e2e/**`): powstają na żądanie w `/ps-e2e PS-{N}`
według sekcji „Scenariusze E2E” planu. Elementy interaktywne z tej sekcji
oznacz stabilnie (rola ARIA, `aria-label`, etykieta; `data-testid` tylko gdy to
nie wystarcza) i zgłoś w raporcie, jeśli zmieniasz nazwę dostępną lub trasę,
które odnajdują istniejące page objecty w `e2e/pages/**`. Uruchom `npm run lint`, `npm run test:run` i `npm run build`.
Potem, zanim zakończysz, wykonaj weryfikację w przeglądarce według
`ps-feature-conventions` (sekcja „Weryfikacja w przeglądarce”): zaloguj się
właściwą rolą i przejdź zmieniony przepływ. Hook `subagentStop` powtarza tylko
lint, Vitest i build — przeglądarki nie otwiera. Po rundzie poprawek z hooka
przeczytaj pełny diff i powtórz przeglądarkę, gdy poprawka zmienia ekran.
