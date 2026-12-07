# Plan API PS-59 — przeciąganie zdjęć do asysty AI

## Status warstwy

Nie dotyczy: PS-59 dodaje wyłącznie obsługę zdarzeń drag & drop w istniejącym
widoku asysty. Upuszczenie wywołuje istniejącą metodę `addFiles(files)`, a
walidacja, kompresja, kontrakt `POST /functions/v1/ai/recipes/draft`, kredyt
`draft`, baza, RLS i Edge Function pozostają bez zmian.

## Zakres bez zmian

- Brak nowych endpointów, DTO, migracji, RPC, polityk RLS i sekretów.
- Brak zmian ról JWT i kodów błędów; istniejące komunikaty formatów, rozmiaru
  i limitu są używane przez `addFiles`.
- Scenariusze GWT 1–11 są pokryte w planie widoków; API nie dodaje osobnych
  przypadków testowych.

## Weryfikacja

Nie planuje się `deno test` ani zmian backendu. Po implementacji warstwy widoku
uruchomić wspólne komendy z planu widoków.

## Czynności ręczne

brak
