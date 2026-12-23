# PS-173 — plan implementacji API

## Zakres

Nie dotyczy: historyjka dodaje utrzymanie ekranu wyłącznie w istniejącym
komponencie Angulara trybu „Gotuj”; korzysta z istniejących GET szczegółów
przepisu i nie zmienia danych, uprawnień, kontraktów ani komunikacji z API.

## Istniejące elementy bez zmian

- `GET /recipes/{id}?variant={variant}&record_visit=false` dla zalogowanych
  `user`, `premium` i `admin`.
- `GET /explore/recipes/{id}?variant={variant}&record_visit=false` dla gościa
  i zalogowanych z dostępem do publicznego przepisu.
- `shared/contracts/types.ts` i `RecipeDetailDto`.
- Trasy oraz przekierowanie gościa z prywatnego prefiksu do kontekstu explore.
- Migracje, RLS, RPC, Edge Functions, role JWT, walidacja i kody błędów.

Nie dodawać plików backendowych ani testów `deno test`; istniejące błędy
`400`, `401`, `403`, `404` i `500` pozostają obsługiwane jak w PS-171.

## Pokrycie GWT i weryfikacja

Kryteria 1–8 są pokryte testami komponentu widoków: żądanie Wake Lock po
udanym pokazaniu kroków, brak żądania w stanach ładowania/błędu/braku kroków,
zwolnienie przy wyjściu i zniszczeniu, retry po widoczności oraz zachowanie
na obu trasach i dla wszystkich ról. API nie wymaga zmian ani nowych testów.

## Czynności ręczne

1. Brak zmian backendowych, migracji produkcyjnych, sekretów i konfiguracji
   usług zewnętrznych.
2. Po implementacji potwierdzić w narzędziach deweloperskich, że oba konteksty
   nadal wykonują istniejący GET z `record_visit=false` i właściwym `variant`;
   nie pojawia się nowe żądanie API.
3. Ręcznie sprawdzić publiczny przepis jako gość, przepis użytkownika oraz
   dostęp premium/admin regresyjnie. Statusy: `PASS`, `FAIL`, `NIE_WYKONANO`
   albo `WYMAGA_WERYFIKACJI`.

## Założenia i rekomendacje

- Wake Lock jest capability przeglądarki, nie zasobem serwerowym; użyć
  `navigator.wakeLock.request('screen')` tylko po renderowaniu kroków.
- Przechowywać jeden `WakeLockSentinel` na instancję komponentu, zwalniać go
  przed każdym wyjściem i w `DestroyRef`, bez współdzielenia między kartami.
- Odmowa, brak API, wyjątek lub utrata sentinel nie zmieniają przepływu
  trybu; widok pokazuje komunikat zgodnie z planem widoków.

## Historia zmian wymagań

Brak zmian historyjki PS-173.
