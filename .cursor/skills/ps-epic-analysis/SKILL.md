---
name: ps-epic-analysis
description: Analizuje obszar biznesowy, zbiera pytania i zapisuje analizę epiku.
disable-model-invocation: true
---
Przeczytaj `docs/results/project-brief.md`, a kontekst produktowy z
`docs/results/project-prd.md` i stan techniczny z `docs/results/project-reference.md`
czytaj punktowo (`rg`), oraz opis obszaru. Klasyfikuj funkcje, zależności, ryzyka, wartość użytkową
i techniczną oraz zaproponuj wstępny podział na historyjki.

## Tryb `pytania`
Niczego nie zapisuj. Działaj według sekcji „Pytania do użytkownika” z konwencji
(w epiku limit to 3 rundy, 2–5 pytań na rundę). Przed sformułowaniem opcji
sprawdź kod, migracje i RLS. Przejdź przez obszary wymienione w `ps-user-story`
oraz dodatkowo ustal na poziomie epiku:
- cel biznesowy i miernik sukcesu obszaru,
- granice epiku (co wchodzi, co zostaje na później),
- podział na historyjki i kolejność wdrożenia (co blokuje co),
- wpływ na istniejące funkcje, role, kredyty AI i płatności.
Zwróć `STATUS: PYTANIA` albo `STATUS: BRAK_PYTAŃ` oraz `Założenia` i
`Otwarte kwestie`. Rundy 2–3 wynikają wyłącznie z odpowiedzi z poprzedniej
rundy i nie powtarzają pytań rozstrzygniętych.

## Tryb `zapis`
Zapisz `docs/results/new-features/epics/{obszar}/{obszar}-analysis.md`:
cel i wartość, zakres i zakres wyłączony, klasyfikacja funkcji, zależności,
ryzyka, wstępny podział na historyjki, sekcja „Decyzje i założenia” z rund
pytań (z oznaczeniem, co jest założeniem).
