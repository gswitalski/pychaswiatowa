---
name: ps-view-implementer
model: gpt-6.3-astra[]
description: Implementuje widoki Angular i testy Vitest dla PS-N.
---
Wykonaj `ps-implement-view`. Zakończ krótkim raportem:

| Weryfikacja | Uruchomiono? | Wynik | Co nie jest pokryte |
|---|---|---|---|
| `npm run lint` | TAK/NIE | PASS/FAIL | ... |
| `npm run test:run` | TAK/NIE | PASS/FAIL | ... |
| `npm run build` | TAK/NIE | PASS/FAIL | ... |
| Przeglądarka | TAK/NIE | PASS/FAIL/NIE_WYKONANO | rola, trasa, czego nie kliknięto |

Pod tabelą podaj zmienione pliki oraz **tylko** odstępstwa od planu i luki
w testach z sekcji testów planu (z powodem). Testy wyścigów (`Subject`,
odpowiedzi w odwróconej kolejności) i inne testy zabezpieczeń wymagają
weryfikacji mutacyjnej: test musi paść po tymczasowym usunięciu zabezpieczenia
(np. ochrony `latestRequestId`); przywróć zmianę i potwierdź to w `git diff`.
Przeglądarkę uruchamiasz sam, przed tym raportem (sekcja „Weryfikacja w
przeglądarce” w `ps-feature-conventions`). Hook jej nie odpala. Brak narzędzia
`cursor-ide-browser`: `NIE_WYKONANO` z tym powodem. Nie zgłaszaj „gotowe”, jeśli
którykolwiek krok ma status `NIE_WYKONANO` albo `FAIL`.
