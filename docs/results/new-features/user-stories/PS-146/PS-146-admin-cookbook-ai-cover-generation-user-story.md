# PS-146: Generowanie okładki książki kucharskiej przez AI

## Opis

Jako **administrator** zarządzający książkami kucharskimi,
chcę **wygenerować okładkę książki na podstawie jej tytułu, podtytułu, opisu i nazw przepisów ze spisu**,
aby **nadać książce okładkę inną niż zdjęcie przepisu, z tytułem zawsze dobrze widocznym**.

Zgłoszenie (Jira PS-146): w edycji książki ma być przycisk generowania okładki przez Nano Banana (Gemini). Obraz ma mieć w miarę jednolitą górę, żeby dało się dobrać kolor tytułu, który będzie zawsze dobrze widoczny.

---

## Kontekst

Strona `/admin/cookbooks/:id` (PS-145) pokazuje tytuł, podtytuł, opis, przełączniki flag, próbnik koloru, okładkę i spis. Okładkę ustawia dziś tylko przycisk „Ustaw jako okładkę” / „Odśwież okładkę” przy przepisie: funkcja `admin` kopiuje zdjęcie przepisu do `recipe-images/cookbooks/{id}/cover_*`, zapisuje ścieżkę i `cover_recipe_id`, po czym usuwa poprzedni plik (PS-136). Procedura `admin_set_cookbook_cover` wymaga publicznego przepisu ze spisu ze zdjęciem.

Tytuł i podtytuł nie są częścią obrazu: aplikacja maluje je na górze karty (tytuł wersalikami do trzech linii, podtytuł do dwóch) kolorem `title_color` (ręczny próbnik, domyślnie `#FFFFFF`). Okładka jest pionowa (3:4 na stronie głównej i publicznej, `object-fit: cover`). Książka pokazuje się publicznie dopiero, gdy jest opublikowana, promowana i ma zapisaną okładkę (PS-143, PS-144).

Obrazy AI istnieją dla zdjęć przepisów przez Nano Banana (Gemini), z kredytami i limitami AI. Administrator omija kredyty i limit obrazów. OpenAI jest w kodzie używane wyłącznie do tekstu. Tabele książek mają RLS bez polityk i piszą tylko przez funkcję `admin` na `service_role`.

---

## Zakres

### W zakresie

Przycisk „Generuj okładkę AI” na stronie książki. Generowanie obrazu przez Nano Banana z tytułu, podtytułu, opisu i nazw przepisów ze spisu. Okno podglądu z „Użyj tej okładki”, „Wygeneruj ponownie” i „Odrzuć”. Automatyczny dobór koloru tytułu z jasności górnego pasa obrazu. Zapis okładki i koloru dopiero po zatwierdzeniu, z usunięciem poprzedniego pliku. Testy jednostkowe.

### Poza zakresem

Kredyty i limity AI dla administratora. Historia i przywracanie wcześniejszych okładek. Edycja obrazu (kadrowanie, tekst na obrazie). Zmiana okładki strony głównej, strony publicznej i reguł widoczności. Zmiana „Ustaw jako okładkę” z przepisu. Generowanie przez Gemini. Zmiana RLS kont użytkowników. Testy E2E.

### Zależności

PS-130, PS-131, PS-136, PS-137, PS-141, PS-143, PS-144 i PS-145. Nowa ścieżka zapisu okładki bez przepisu źródłowego (funkcja `admin`, procedura `security definer` tylko dla `service_role`); ścieżki HTTP i kształt kontraktu w `shared/contracts/types.ts` ustala plan.

---

## Reguły

- **R1. Kto.** Tylko administrator, na `/admin/cookbooks/:id`, tym samym wejściem co reszta panelu. Generowanie i zapis idą przez funkcję `admin`; front nie pisze do tabel ani do Storage. Gość, użytkownik i premium dostają odmowę. Publiczne strony nie mają przycisku. Brak kredytów i limitów AI.
- **R2. Przycisk.** „Generuj okładkę AI” jest przy okładce i próbniku koloru, gdy książka jest wczytana. Ładowanie, błąd wczytania i „Nie znaleziono książki.” go nie mają. Wymaga tylko zapisanego tytułu; podtytuł, opis i spis mogą być puste. Otwarcie okna porzuca otwarty szkic pola bez pytania (jak akcje spisu w PS-145 R8).
- **R3. Dane do promptu.** Zapisane wartości: tytuł, podtytuł, opis oraz nazwy przepisów ze spisu bez usuniętych, bez powtórzeń, najwyżej 20. Dołączane są same nazwy, także przepisów, które przestały być publiczne; nic z ich treści. Prompt wymaga obrazu bez liter, cyfr i napisów, jako jedno naturalne zdjęcie (ta sama ostrość i oświetlenie w całym kadrze; bez podziału na górę i dół, pasów, gradientów i sztucznego rozmycia), z motywem w dolnych 2/3 kadru i górną 1/3 będącą naturalną, spokojną częścią sceny (ściana, blat, obrus) w „w miarę” jednolitych kolorach, oraz z motywem wynikającym z treści książki.
- **R4. Generowanie.** Nano Banana przez istniejący klient Gemini (`gemini-3-pro-image-preview`, klucz `GEMINI_API_KEY`, timeout jak dla zdjęć przepisów), format pionowy prezentowany przez aplikację. W trakcie żądania widać stan ładowania, przyciski generowania i zatwierdzania są zablokowane. Nic się nie zapisuje w bazie ani w Storage.
- **R5. Podgląd.** Okno modalne pokazuje kartę okładki jak publiczna (3:4, tytuł wersalikami, podtytuł, kolor z R6), „Użyj tej okładki”, „Wygeneruj ponownie”, „Odrzuć”. Escape, krzyżyk i klik poza oknem działają jak „Odrzuć”. „Wygeneruj ponownie” zastępuje podgląd nowym obrazem; poprzedni znika bez zapisu. Strona pod oknem się nie zmienia.
- **R6. Kolor tytułu.** Przeglądarka rysuje obraz na canvasie w kadrze 3:4
  jak `object-fit: cover`, liczy luminancję względną górnych około 40% i
  wybiera `#000000` albo `#FFFFFF` z kontrastem WCAG ≥ 4,5:1; gdy żaden nie
  spełnia, wybiera większy kontrast. Błąd dekodowania/canvas daje `#FFFFFF`.
  Kolor jest widoczny w podglądzie i wysyłany przy zatwierdzeniu, a backend
  sprawdza tylko `#RRGGBB` i zapisuje wartość. Admin może zmienić go próbnikiem.
- **R7. Zatwierdzenie.** „Użyj tej okładki” zapisuje obraz jako `cookbooks/{id}/cover_{czas}.{rozszerzenie}`, ustawia ścieżkę, `title_color` z R6 i `cover_recipe_id = NULL` w jednej transakcji bazodanowej, potem usuwa poprzedni plik okładki z bucketa (adres zdalny zostaje). Błąd zapisu usuwa nowo wgrany plik i zostawia poprzednią okładkę i kolor. Błąd usunięcia starego pliku tylko się loguje. Sukces: okno się zamyka, strona pokazuje nową okładkę i kolor, komunikat „Ustawiono okładkę książki.”
- **R8. Błędy.** Błąd generowania, brak klucza, odmowa dostawcy albo przekroczenie czasu: „Nie udało się wygenerować okładki.”, okno zostaje z możliwością ponowienia, okładka bez zmian. Błąd zapisu: „Nie udało się zapisać okładki.”, podgląd zostaje. Książka usunięta w międzyczasie: „Nie znaleziono książki.” Wygasła sesja wraca do logowania i na bieżącą stronę. Brak uprawnień: `/forbidden`.
- **R9. Po zapisie.** W spisie żaden przepis nie jest źródłem okładki (przyciski „Ustaw jako okładkę”, bez „Odśwież okładkę”). Strona główna i publiczna biorą nową okładkę i kolor przy następnym wczytaniu; reguły widoczności bez zmian. Sam zapis okładki nie publikuje ani nie promuje książki.
- **R10. Układ i dostępność.** Okno mieści się poniżej 960 px (podgląd nie wyższy niż ekran, przyciski dostępne). Okno ma nazwę „Okładka wygenerowana przez AI”; ładowanie i błędy są ogłaszane (`role="status"` / `role="alert"`). Po zamknięciu fokus wraca na „Generuj okładkę AI”.

---

## Scenariusze

1. **Przycisk.** *Given* administrator na wczytanej stronie książki, *Then* widzi „Generuj okładkę AI”, także gdy książka nie ma okładki, podtytułu, opisu ani przepisów. W stanie ładowania, błędu i „Nie znaleziono książki.” przycisku nie ma (R2).
2. **Generowanie.** *When* wybierze przycisk, *Then* otwiera się okno ze stanem ładowania, otwarty szkic pola przepada, a po sukcesie widać podgląd okładki z tytułem i podtytułem. Nic nie jest zapisane (R2, R4, R5).
3. **Prompt.** *Given* książka z tytułem, podtytułem, opisem i przepisami (w tym nieaktualnym prywatnym i usuniętym), *When* generuje, *Then* prompt zawiera tytuł, podtytuł, opis i nazwy nieusuniętych przepisów (bez powtórzeń, do 20), nie zawiera treści przepisów i wymaga obrazu bez napisów, będącego jednym naturalnym zdjęciem z górną 1/3 w miarę jednolitą (R3).
4. **Kolor.** *Given* podgląd z jasną górą, *Then* przeglądarka wybiera
   ciemny kolor; *given* ciemną górę, *Then* jasny; w obu przypadkach kontrast
   wynosi co najmniej 4,5:1. Błąd canvas/dekodowania daje `#FFFFFF`, a ten sam
   kolor idzie do zapisu (R6, R7).
5. **Zatwierdzenie.** *When* wybierze „Użyj tej okładki”, *Then* zapisują się obraz, ścieżka, `title_color` i `cover_recipe_id = NULL`, stary plik znika z bucketa, okno się zamyka, strona pokazuje nową okładkę, kolor i „Ustawiono okładkę książki.” Próbnik pokazuje nowy kolor i dalej zapisuje natychmiast (R6, R7, R9).
6. **Powtórka i odrzucenie.** *When* wybierze „Wygeneruj ponownie”, *Then* powstaje nowy podgląd, a poprzedni znika. *When* wybierze „Odrzuć”, Escape albo klik poza oknem, *Then* okno się zamyka, okładka, kolor i pliki bez zmian, a fokus wraca na przycisk (R5, R10).
7. **Błąd generowania.** *When* dostawca zwraca błąd, brak klucza albo przekroczenie czasu, *Then* okno pokazuje „Nie udało się wygenerować okładki.” z możliwością ponowienia; okładka bez zmian (R8).
8. **Błąd zapisu.** *When* zapis się nie powiedzie, *Then* „Nie udało się zapisać okładki.”, podgląd zostaje, nowy plik jest sprzątnięty, poprzednia okładka i kolor bez zmian (R7, R8).
9. **Blokady.** *Given* trwa generowanie albo zapis, *Then* drugie kliknięcie „Generuj”, „Użyj” i „Wygeneruj ponownie” niczego nie wysyła (R4).
10. **Po zapisie.** *Given* książka miała okładkę z przepisu, *When* zatwierdzi okładkę AI, *Then* żaden wiersz spisu nie ma „Odśwież okładkę”, a „Ustaw jako okładkę” działa jak dotąd i zastępuje okładkę AI. Publiczna strona po ponownym wejściu pokazuje nową okładkę, o ile książka spełnia warunki widoczności (R9).
11. **Dostęp.** *Given* osoba bez roli `admin`, *Then* przycisku nie ma, a funkcja odmawia generowania i zapisu; tabele nie zyskują dostępu dla kont. Brak książki, sesja i `/forbidden` jak w R8 (R1, R8).
12. **Układ i dostępność.** *Given* szerokość poniżej 960 px, *Then* okno mieści podgląd i trzy przyciski bez przewijania strony pod spodem; nazwy i fokus jak w R10 (R10).

---

## Przypadki brzegowe

- Książka tylko z tytułem generuje okładkę z samego tytułu; pusty spis nie blokuje.
- Dwie karty administratora: ostatni udany zapis wygrywa, bez wykrywania równoległej edycji.
- Tytuł długi (100 znaków): podgląd obcina go jak okładka (3 linie).
- Obraz zwrócony przez dostawcę ponad 10 MB albo w nieobsługiwanym formacie (inny niż JPEG, PNG, WebP): „Nie udało się wygenerować okładki.”, bez zapisu.
- Zamknięcie karty przeglądarki z otwartym podglądem: nic się nie zapisuje, plik nie powstaje.
- Książka usunięta (PS-134) po wygenerowaniu, przed zatwierdzeniem: zapis kończy „Nie znaleziono książki.” bez pliku w Storage.
- Poprzednia okładka z adresu zdalnego: plik nie jest usuwany, zapis działa.
- Obraz o niejednolitej górze mimo promptu: kolor wybrany jak w R6; admin może poprawić go próbnikiem albo wygenerować ponownie.

---

## Decyzje i założenia

### Decyzje użytkownika (runda 1)

1. **Podgląd i zatwierdzenie.** Wynik nie zastępuje okładki od razu. Okno ma „Użyj tej okładki”, „Wygeneruj ponownie” i „Odrzuć”; zapis i usunięcie starego pliku dopiero po zatwierdzeniu (R5, R7).
2. **Kolor tytułu.** System dobiera go automatycznie z jasności górnego pasa, z gwarantowanym kontrastem, i zapisuje z okładką. Admin zmienia go próbnikiem (R6).

Rundy 2 nie było.

### Założenia

- Przycisk jest na stronie książki przy okładce i próbniku; wymaga tylko tytułu. Szkic pola przepada przy otwarciu okna (R2).
- Dostawca: Nano Banana przez istniejący klient Gemini i `GEMINI_API_KEY`;
  bez nowego klucza ani konfiguracji. Reużyć klient, timeout i parsowanie
  `inlineData` z generowania zdjęć przepisów (R4).
- Brak kredytów i limitów AI dla administratora, zgodnie z obejściem w kodzie; ochrona kosztu to blokada podwójnego kliknięcia (R1, R4).
- Prompt po polsku; obraz bez napisów, bo tytuł i podtytuł maluje aplikacja (R3).
- Nazwy przepisów ze spisu (bez usuniętych, do 20, bez powtórzeń) trafiają tylko do promptu; nie trafiają na obraz ani nie ujawniają treści przepisów (R3).
- `cover_recipe_id` po okładce AI to `NULL`; zapis idzie nową procedurą `security definer` z `revoke`/`grant` tylko dla `service_role` i sprawdzeniem `has_function_privilege`. Poprzedni plik jest sprzątany jak w PS-136 (R7).
- RLS i uprawnienia kont bez zmian; front nie pisze do tabel ani do Storage (R1).
- Limit rozmiaru obrazu 10 MB i formaty JPEG, PNG, WebP jak przy obecnej okładce (przypadki brzegowe).
- Kolor liczy przeglądarka na canvasie z kadru 3:4; backend nie dekoduje obrazu
  ani nie liczy luminancji z bajtów, tylko waliduje `#RRGGBB`.

### Do rozstrzygnięcia przez planera (rekomendowany wariant)

1. **Proporcje — rozstrzygnięte.** Istniejące wywołanie Gemini nie przekazuje
   `aspectRatio` i model zwraca format wynikający z generacji. Backend nie
   przeskalowuje ani nie kadruje pliku; podgląd i okładka publiczna używają
   istniejącego `object-fit: cover` w proporcji 3:4. Kolor liczy się na
   widocznym wycinku 3:4.
2. **Czas — rozstrzygnięty.** Używany jest istniejący timeout Gemini 90 sekund
   (`GEMINI_API_TIMEOUT_MS`), bez automatycznych ponowień. Przekroczenie limitu
   kończy się komunikatem z R8, a ponowienie wykonuje administrator.
3. **Przekazanie obrazu i kolor — rozstrzygnięte.** Generowanie zwraca obraz
   jako base64, przeglądarka liczy kolor na canvasie i zatwierdzenie odsyła
   obraz z `title_color`. Backend sprawdza MIME/rozmiar obrazu oraz format
   koloru, nie używa pliku tymczasowego w Storage i nie liczy luminancji.
4. **Prywatne przepisy.** Przyjęte: uwzględniane są same nazwy przepisów ze spisu (R3). Plan nie rozszerza tego o treść.

### Otwarte kwestie

Brak.

---

## Miernik sukcesu

Administrator na stronie książki generuje okładkę-zdjęcie ze spokojną górną 1/3, ogląda ją z tytułem w czytelnym kolorze i zatwierdza jednym kliknięciem. Niezatwierdzony wynik niczego nie zmienia. Po zatwierdzeniu okładka i kolor są zapisane, a stary plik usunięty. Osoba bez roli `admin` tego nie wykona.

---

## Definition of Done

- Działają scenariusze 1–12 na szerokim ekranie i poniżej 960 px.
- Generowanie i zapis tylko dla roli `admin` z JWT, przez funkcję `admin`. Nowa procedura `security definer` ma `revoke`/`grant` dla `service_role` i test uprawnień w migracji. RLS kont bez zmian.
- Testy jednostkowe: Vitest scenariuszy 1–12 (przycisk, okno, stany, blokady, kolor, fokus, odrzucenie) oraz `deno test` (prompt z R3, błędy dostawcy i timeout, walidacja obrazu i koloru, zapis z sprzątaniem plików, `cover_recipe_id = NULL`, brak książki, odmowa bez roli). Bez E2E; dostawca w testach zastąpiony atrapą.
- `ng lint`, `ng build` oraz `deno lint` / `deno check` dla zmienionych funkcji przechodzą bez błędów.
- Weryfikacja ręczna scenariuszy 1–12 (klucz Gemini w środowisku lokalnym; bez niego `NIE_WYKONANO` z nazwą klucza). Status: `PASS`, `FAIL`, `NIE_WYKONANO` albo `WYMAGA_WERYFIKACJI`.
- `project-summary.md` dostaje jeden wiersz PS-146 na etapie summary.

---

## Historia zmian

| Data | Etap | Zmiana | Powód |
|------|------|--------|-------|
| 2026-12-12 | plany | Nano Banana, 90 s, bez wymuszania proporcji. | Zmiana wymagań. |
| 2026-12-12 | korekta | Kolor z przeglądarki; backend waliduje `title_color`. | Brak dekodera obrazu. |
| 2026-12-12 | bug | Prompt: jedno naturalne zdjęcie, górna 1/3 to naturalna, w miarę jednolita część sceny; bez podziału, pasów, gradientów i sztucznego rozmycia. | Zgłoszenia z weryfikacji ręcznej (pas jednolity, potem rozmyty pas nad ostrym zdjęciem). |
