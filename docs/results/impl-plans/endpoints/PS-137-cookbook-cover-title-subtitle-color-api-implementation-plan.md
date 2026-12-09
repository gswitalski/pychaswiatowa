# PS-137 — plan implementacji API

## Cel i zakres

Rozszerzyć funkcję Edge `admin` o przechowywanie i zwracanie opcjonalnego
podtytułu oraz wspólnego koloru napisów okładki. Zachować istniejące ścieżki
CRUD książek, uprawnienia administratora, konflikt tytułu i niezależność zapisu
flag, okładki oraz kolejności przepisów.

## Kontrakt

W `shared/contracts/types.ts` oraz odpowiadających typach funkcji:

- `AdminCookbookDto`: dodać `subtitle: string` i `title_color: string`.
- `AdminCookbookDetailsDto.cookbook` dziedziczy te pola przez DTO.
- `CreateAdminCookbookCommand` i `UpdateAdminCookbookCommand`: dodać
  `subtitle?: string`/`subtitle: string` zgodnie z obecnym rozróżnieniem
  create/update. Kolor nie jest polem formularza create/edit: create korzysta
  z domyślnej wartości bazy, a update nie przesyła go, więc nie może go
  nadpisać.
- Dodać `UpdateAdminCookbookColorCommand` z `title_color: string` oraz
  odpowiedź opartą o zaktualizowany kolor (najprościej
  `UpdateAdminCookbookColorResponseDto { data: AdminCookbookDetailsDto }`).

Rekomendowana ścieżka zapisu koloru: `PATCH
/admin/cookbooks/{id}/title-color`, bez zmiany metody istniejącego CRUD.
Podtytuł zapisuje się przez dotychczasowe `POST /admin/cookbooks` i `PATCH
/admin/cookbooks/{id}`. Odczyt listy i szczegółu zwraca oba pola.

## Baza i migracja

Utworzyć migrację PS-137:

1. Dodać do `public.cookbooks`:
   - `subtitle text not null default ''` z kontrolą długości `<= 150`;
   - `title_color text not null default '#FFFFFF'` z kontrolą dokładnie
     `/^#[0-9A-Fa-f]{6}$/`.
2. Istniejące rekordy otrzymują pusty podtytuł i `#FFFFFF` przez wartości
   domyślne.
3. Przebudować `admin_get_cookbook_with_recipes`, aby `to_jsonb(c)` zawierał
   nowe pola.
4. Zaktualizować wygenerowane typy bazy, jeśli proces projektu wymaga ich
   utrzymywania w repozytorium.
5. Nie dodawać indeksu ani unikalności dla podtytułu/koloru.

## Walidacja i serwis

- Zod przyjmuje podtytuł jako tekst, obcina brzegi, zamienia biały znak na
  `''`, odrzuca długość ponad 150 komunikatem
  „Podtytuł może mieć najwyżej 150 znaków.”.
- Kolor przyjmuje wyłącznie `#` i sześć cyfr szesnastkowych; rekomendowana
  normalizacja do wielkich liter (`#aabbcc` → `#AABBCC`) przed zapisem.
  Wartość niepoprawna kończy się `VALIDATION_ERROR`; nie wykonuje zapisu.
- Create/update przekazują podtytuł razem z istniejącymi polami, a kolor
  aktualizuje wyłącznie dedykowany endpoint. Brak pól w starszych/
  niezmigrowanych danych nie może być maskowany w DTO; migracja ustanawia
  wartości.
- Osobny serwis zapisu koloru aktualizuje tylko `title_color`, pobiera
  zaktualizowany rekord i zwraca szczegół książki (w tym przepisy), aby UI
  natychmiast odświeżyło kartę.
- Błąd zapisu koloru mapować na komunikat
  „Nie udało się zapisać koloru.”; 401/403/404 pozostają zgodne z obecnym
  mechanizmem. Aktualizacja koloru nie dotyka tytułu, opisu, podtytułu, flag,
  okładki ani relacji przepisów.
- Wszystkie handlery nadal zaczynają od `requireAdminContext`; router obsługuje
  `PATCH`, a niewłaściwa metoda zwraca 405.

## Scenariusze GWT i testy

Testy Deno/Vitest dopisać obok istniejących testów `admin`:

1. **Karta/dane (GWT 1, 8, 9, 10):** Given książka z podtytułem i kolorem,
   When GET listy/szczegółu, Then oba pola są zwrócone; puste/istniejące
   rekordy mają `''` i `#FFFFFF`, a tytuł zachowuje pisownię formularza.
2. **Próbnik (GWT 2):** Given szczegół książki, When PATCH koloru poprawnym
   `#RRGGBB`, Then odpowiedź zawiera nowy kolor i niezmienione pozostałe pola.
3. **Błąd koloru (GWT 3):** Given błędny format lub błąd klienta bazy, When
   zapis, Then właściwy błąd walidacji/`INTERNAL_ERROR` i brak częściowego
   zapisu; ponowny zapis jest możliwy.
4. **Brak okładki/błąd pliku (GWT 4–5):** Given zapisane pola, When GET
   szczegółu, Then są dostępne niezależnie od `cover_image_path`, bez zmiany
   danych okładki.
5. **Długość (GWT 6–7):** Given podtytuł biały, do 150 i ponad 150 znaków,
   When create/update, Then odpowiednio zapis `''`, zapis obciętego tekstu
   i odrzucenie bez zapisu.
6. **Niezależność (GWT 8):** Given istniejące metadane, When update książki,
   PATCH koloru oraz PATCH flagi, Then każda operacja zachowuje pola
   modyfikowane przez pozostałe operacje.
7. **Dostęp (GWT 10):** Given brak JWT lub rola inna niż admin, When dowolny
   endpoint, Then odpowiedź pozostaje 401/403 i baza nie jest modyfikowana.
8. **Konflikt (GWT 7, 9):** Given tytuł już zajęty, When create/update,
   Then 409 z dotychczasowym komunikatem; różny podtytuł nie omija unikalności.

Uzupełnić testy parserów, handlera nowej ścieżki, mapowania DTO, migracji/RPC
oraz istniejące fixture’y cookbooków o nowe pola. Nie planować testów E2E.

## Czynności ręczne

Po wdrożeniu migracji uruchomić lokalne migracje i sprawdzić, że istniejące
książki mają `subtitle = ''` oraz `title_color = '#FFFFFF'`. Następnie
uruchomić `deno test`, `deno lint` i `deno check` dla funkcji `admin`; przed
wdrożeniem zdalnym zweryfikować, że migracja i RPC są obecne w środowisku
docelowym. Brak ręcznej konfiguracji sekretów lub uprawnień.
