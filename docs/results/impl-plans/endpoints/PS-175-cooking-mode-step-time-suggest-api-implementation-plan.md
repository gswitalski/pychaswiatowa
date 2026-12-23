Nie dotyczy: PS-175 jest historyjką wyłącznie frontendową. Parser czasu, propozycje
timerów i start timera z PS-174 działają w stanie bieżącej sesji trybu „Gotuj”,
bez wywołań API, zmian kontraktów DTO, migracji, RLS, RPC ani Edge Functions.
Istniejące odczyty szczegółów przepisu z `record_visit=false` pozostają bez zmian.

## Zakres poza API

Implementacja obejmuje wyłącznie komponent trybu gotowania, lokalny parser tekstu
bieżącego kroku, karty propozycji oraz testy Vitest po stronie Angulara. Nie
tworzyć serwisu API, endpointu ani zmian w `shared/contracts/types.ts`.

## Czynności ręczne

Nie dotyczy warstwy API: nie ma endpointu, migracji, RLS ani kontraktu do
uruchomienia lub sprawdzenia. Weryfikację funkcjonalną propozycji i timerów
wykonać według sekcji „Czynności ręczne” w planie widoków PS-175.
