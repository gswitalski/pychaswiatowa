# Weryfikacja PS-161

## 2026-12-17 23:30 ps-api-implementer

| Weryfikacja | Wynik |
|---|---|
| Preflight Deno/Supabase/Docker | PASS |
| Migracja lokalna/RLS/RPC | PASS |
| Generowanie typów | PASS |
| deno check / deno test | PASS |
| Smoke test workera | PASS |

Cztery istniejące testy integracyjne pominięte z braku sekretów. Advisory o wyłączonym RLS sześciu tabel bazowych istniał wcześniej i nie pochodzi z tej historyjki.

## 2026-12-17 23:20 ps-view-implementer

| Weryfikacja | Wynik |
|---|---|
| npm run lint | PASS |
| npm run test:run | PASS |
| npm run build | PASS |
| Przeglądarka | PASS |

Przeglądarka (orkiestrator, po uzupełnieniu testów): konto zwykłe, przepis 40, Opis AI z poleceniem „zrób wersję bez laktozy”. Przed zapisem widać etykietę, krótką informację i dopisek diety. Po zapisie wariant „klasyczna” na `/recipes/112-zupa-ogorkowa` ma etykietę przy nazwie oraz dopisek przy treści. Wariant podstawowy nie ma dopisku. Przy 375 px treść przepisu nie wychodzi poza szerokość; pasek górny nadal jest szerszy o około 28 px (istniejący układ). Nie klikano kopii wariantu ani widoku gościa.

Poprawka układu: na przycisku wariantu zostaje sama nazwa. „Wariant przygotowany przez AI” jest tooltipem nad przyciskiem. Oba zdania leżą pod przyciskami. Dopisek diety zostaje przy składnikach. Ponowna przeglądarka: PASS.
