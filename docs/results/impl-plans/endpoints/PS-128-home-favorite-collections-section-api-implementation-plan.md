# PS-128 — plan implementacji API

Nie dotyczy: historyjka nie wymaga zmian API. Istniejący `GET /collections`
zwraca dla zalogowanego właściciela kolekcje posortowane po `name ASC`, wraz z
`id`, `name`, `description`, `is_favorite` i `cover { recipe_id, image_path }`.
Frontend odfiltruje `is_favorite = true`; nie powstaje endpoint, migracja,
zmiana kontraktu, paginacja ani zmiana RLS.

## Zakres weryfikacji

- Potwierdzić użycie istniejącego `CollectionsApiService.getCollections()`.
- Nie pobierać kolekcji dla gościa; błąd pobrania ma być obsłużony wyłącznie w
  widoku przez ukrycie sekcji.
- Nie zmieniać funkcji `collections`, kontraktów, typów bazy, migracji ani
  istniejących testów API.
- Zachować istniejące sprawdzenie właściciela, sortowanie i rozwiązywanie
  okładki; profil uzupełniany jest dopiero przy wejściu w szczegóły.

## Założenia

1. Landing page wywołuje istniejący odczyt niezależnie od listy sidebara i
   filtruje dane lokalnie, ponieważ odpowiedź jest już ograniczona do właściciela.
2. Sekcja nie dziedziczy stanu ani cache listy `/collections`; każde wejście na
   stronę domową wykonuje świeży odczyt.
3. Brak danych, ładowanie i błąd są stanami frontendowymi; API nie dostaje
   pustego stanu, komunikatu retry ani nowej odpowiedzi.

## Czynności ręczne

Brak.
