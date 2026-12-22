# Feature Discovery — cały portal
**Data:** 2026-12-22  
**Status:** gotowy  
**Obszar:** cały portal  
**Cel:** pozyskanie nowych użytkowników (coś, czego nie ma konkurencja)  
**Odbiorcy:** pasjonaci gotowania zbierający własne przepisy  

---

## Kontekst i decyzje

| Pytanie | Odpowiedź |
|---|---|
| Odbiorcy | Pasjonaci gotowania zbierający własne przepisy |
| Główny cel | Pozyskanie nowych użytkowników — unikalność w Polsce |
| Ograniczenia | Preferujemy małe/średnie zmiany (tygodnie, nie miesiące) |
| Wyróżnik docelowy | Jedyna polska aplikacja z prawdziwym trybem gotowania krok po kroku |
| Funkcje społecznościowe | Nie poruszane — domyślnie PRD „Granice" nadal obowiązują |
| Sprzedaż Premium | Nie zgłoszono jako blokera |
| Serwisy sprawdzone | Cookidoo, ReciMe, Paprika 4, Samsung Food, Mealime (zamknięty!), Kwestia Smaku, AniaGotuje, Przepisy.pl |

---

## Stan aplikacji

### Co umie (dostarczone)
- CRUD przepisów z wariantami i rodzinami (PS-108–PS-120)
- Kategorie, tagi, kolekcje (z okładkami, ulubione)
- Mój plan (Free: 7 poz., Premium: 50) + lista zakupów ze znormalizowanymi składnikami
- Asysta AI (tekst, 1–5 zdjęć, URL) + wariant z AI + generowanie zdjęcia AI (Premium)
- Publiczny katalog `/explore` z filtrami: Termorobot, Grill, Air fryer, diety, flagi
- Publiczne książki kucharskie (`/cookbooks`)
- Flagi osobiste (ulubiony, chcę wypróbować), oceny 1–5, notatki prywatne
- Panel admina: użytkownicy, przepisy, książki kucharskie, okładki AI

### Gotowe ale niedostępne / niezweryfikowane
- Płatności Stripe (PS-66, PS-67) — kod jest, nie skonfigurowane w produkcji
- **Planer tygodniowy** — widnieje w `pricing.config.ts` jako `comingSoon: true` (Premium)
- **Zaawansowane scalanie jednostek** — `comingSoon: true` (Premium)
- Konto rodzinne — `comingSoon: true` (Premium)

### Obserwacje z przeglądarki (2026-12-22)
- Widok `/explore` (desktop 1280 i mobile 375): filtry dietetyczne działają, Bottom Bar poprawny
- **Na mobile filtry flag (Ulubione, Chcę wypróbować, Termorobot, Grill, Air fryer) pokazują TYLKO ikony** bez etykiet — słaba discoverability dla nowych użytkowników
- Widok szczegółów przepisu (`/explore/recipes/113-…`): składniki i kroki wyświetlone poprawnie; **brak jakiegokolwiek trybu gotowania**, brak screen-awake, brak timerów
- Lista zakupów `/shopping`: prosty widok z 2 pozycjami E2E; brak grupowania po kategoriach sklepowych
- Asysta AI `/recipes/new/assist`: działa, 3/3 kredyty dla Free; brak social media importu (URL to istniejąca funkcja AI, ale tylko dla URL strony WWW)

---

## Problemy użytkowników

| ID | Problem | Dowód | Siła |
|---|---|---|---|
| P1 | Brak trybu gotowania (ekran wygasza, brak nawigacji krok po kroku, brak timerów) | LinkedIn Patrycjusz Brzeziński 1 385 reakcji [2025-09-29](https://pl.linkedin.com/posts/patrycjusz-brzezi%C5%84ski_smaczkiux-activity-7378514933715468288-0vj7); badanie Allspice Labs (2026): 80.8% użytkowników; r/Cooking Reddit (01.2026) | ★★★★★ |
| P2 | Brak importu z mediów społecznościowych (Instagram/TikTok/YouTube) | ReciMe 15M+ userów ([tumsy.app, 12.2026](https://tumsy.app/recime-review)); Paprika 4 Premium wyróżnik ([paprikaapp.com, 11.2026](https://www.paprikaapp.com/news/2026/11/06/paprika-4-is-now-available-for-all-users/)); [r/cookroom](https://www.reddit.com/r/cookroom/comments/1xa5z43/) (10.2026) | ★★★★☆ |
| P3 | Brak planera z minimalizacją odpadów składników | Mealime zamknięty 21.10.2026 → 22k+ szuka alternatywy ([r/mealime](https://www.reddit.com/r/mealime/comments/1x3b061/), 10.2026); już w Jirze jako **PS-84, PS-83** | ★★★★☆ |
| P4 | Brak skalowania porcji inline na szczegółach | Google Play Cookidoo 1★ (09.2026); r/thermomix 59 głosów (05.2026); już w Jirze jako **PS-80** | ★★★★☆ |
| P5 | Brak filtrowania bezglutenowego i alergii | Przepisy.pl reviews: Sylwester Grochowski (06.2021), Natalia Helinska (07.2020); `hipoteza` dla PS | ★★★☆☆ |
| P6 | Polskie apps kulinarnych mają zły UX mobilny | Przepisy.pl brak aktualizacji od 05.2024; AniaGotuje brak aplikacji mobilnej; obserwacja z przeglądarki: ikony filtrów bez etykiet na mobile | ★★★☆☆ |

---

## Konkurencja

| Serwis | Wyróżnik | Problemy użytkowników |
|---|---|---|
| **Paprika 4** (iOS/Android/Web, $14.99/rok, 11.2026) | Cook Mode z czytaniem kroków na głos, import z social media Premium, skanowanie ksiąg | Nowy subscription model po darmowej wersji [The Verge 11.2026](https://www.theverge.com/tech/1032141/paprika-4-recipe-grocery-pantry-app-update-subscription-hands-on); tylko angielski |
| **Samsung Food** (darmowy + $59.99/rok) | Meal planner, grocery delivery, 218k+ przepisów | Wymuszony login Samsung → utrata historii przepisów ([r/SamsungHelp, 08.2026](https://www.reddit.com/r/SamsungHelp/comments/1vl07k4/samsung_food_app/)); brak aktualizacji iOS od 05.2026 |
| **ReciMe** (5 importów/tydzień free, $39.99/rok) | Import z Instagram/TikTok/YouTube/Pinterest; 15M+ userów | Import z wideo bez napisów zawodzi; iOS only pełna funkcjonalność |
| **Cookidoo** (€5/mies.) | 100k+ przepisów TM, guided cooking na TM6 | Zepsuty search ([r/thermomix, 05.2026](https://www.reddit.com/r/thermomix/comments/1tqfb3a/cookidoo_search_is_a_disaster/)); skalowanie niedziałające; drogi za jakość |
| **Mealime** (**ZAMKNIĘTY 21.10.2026**) | Minimalizacja waste składników; automatyczna lista zakupów | Przejęty przez Albertsons → zamknięty; 22k+ userów szuka alternatywy |
| **Kwestia Smaku** | Najlepsza baza przepisów PL (9 min/wizyta) | Brak dedykowanej app mobilnej; blokuje scraperów (403) |
| **Przepisy.pl** (Unilever, darmowa) | 9000+ przepisów PL | Brak aktualizacji od 05.2024; błąd logowania od 2 lat; brak filtrów dieta/alergie |

---

## Jira — zadania z backlogu

Następujące pomysły są już w Jirze (nie proponuję jako nowych):
- **PS-84**: Planer tygodniowy z listą zakupów (Historyjki Premium)
- **PS-83**: Zaawansowana lista zakupów — scalanie, grupy (Historyjki Premium)
- **PS-80**: Automatyczne przeliczanie porcji (Historyjki Premium)
- **PS-76**: Import przepisu z URL (Historyjki Premium)
- **PS-88**: Wykrywanie duplikatów przepisów (Historyjki Premium)
- **PS-87**: Eksport przepisu i biblioteki (Historyjki Premium)
- **PS-85**: Konto rodzinne (Historyjki Premium)
- **PS-155**: Oznaczanie treści AI (Epik, Do zrobienia)

---

## Ranking

Wzór dla zwykłych: `(2×W + U) / P` (W: wartość 1–5; U: unikalność 1–5; P: S=1, M=2, L=3)

| # | Pomysł | W | U | P | Koszt bież. | Plan | Score | Ryzyko |
|---|---|---|---|---|---|---|---|---|
| **K5** | Flaga „Bezglutenowy" + filtry alergii | 3 | 3 | S | brak | Free | **9.0** | Odpowiedzialność za etykietę; użytkownik musi oznaczać |
| **K6** | Historia gotowania | 2 | 4 | S | brak | Free | **8.0** | `hipoteza` wartości; niskie ryzyko |
| **K1** | Tryb gotowania krok po kroku | 5 | 4 | M | brak | Free+Prem | **7.0** | Screen Wake Lock API ograniczone na iOS Safari |
| **K4** | Skalowanie porcji inline | 4 | 2 | M | brak | Free | **5.0** | Złożone ułamkowe przeliczenia |
| **K3** | Smart-plan z minimalizacją waste | 4 | 5 | L | niski | Premium | **4.3** | Złożony UX, algorytm matchowania; punkt startowy PS-84 |
| **K2** | Import z social media (URL) | 4 | 3 | L | wysoki | Premium | **3.7** | Prawne (copyright), blokady scrapowania, koszt AI |

---

## Wyróżniki

**KW7 — Specjalna ścieżka Thermomix**  
Cookidoo ma fatalny UX: zepsuty search, brak skalowania porcji. W Polsce duża baza użytkowników TM5/TM6/TM7. Funkcja: dedykowany wariant TM w formularzu (czas i program TM jako kroki), specjalna karta na liście, filtr TM w Odkrywaj już istnieje. Nie znalazłem w sprawdzonych serwisach podobnego rozwiązania łączącego własną bibliotekę przepisów z niezależnością od Cookidoo.

**KW2i — Import z social media jako wyróżnik AI Premium**  
Mealime zamknięty, Samsung Food traci userów. Import URL z Instagrama/TikToka jako kredyt AI Premium przyciągnie nową falę użytkowników z social. Ryzyko: prawne i techniczne, wysoki koszt — dlatego wyróżnik, nie standardowa funkcja.

---

## 5 najlepszych (szczegóły)

### 1. K1 — Tryb gotowania „Gotuj"

**Problem i dowód:** Ekran wygasza się podczas gotowania, brak nawigacji krok po kroku, timerów. LinkedIn 1 385 reakcji (09.2025); badanie 80.8% (Allspice Labs 2026). Potwierdzony przez właściciela.

**Rozwiązanie z perspektywy użytkownika:** Przycisk „Gotuj" na szczegółach przepisu otwiera tryb pełnoekranowy: jeden krok naraz, składniki inline, screen-awake (Screen Wake Lock API), timer wykrywany z tekstu. Wraca do listy kroków jednym klikiem.

**Na czym budować:** Istniejący widok szczegółów przepisu (`RecipeDetailComponent`); Screen Wake Lock API (Web standard); dane kroków już w JSONB. Wariant z AI już ma listę kroków. Bez nowych endpointów.

**Zakres MVP:** Nawigacja krok po kroku + screen-awake + jeden timer ręczny. Poza MVP: auto-detekcja timera z tekstu kroku, tryb głosowy, postęp zapisany po przeładowaniu.

**Miernik sukcesu:** Udział sesji z otwartym trybem gotowania / liczba wejść na szczegóły. Dziś niemierzalne — potrzebny event analytics (`recipe_detail_visits` istnieje, brak eventów trybów).

**Komenda:** `/ps-new-epic cooking-mode Tryb gotowania krok po kroku (screen-awake, timery, nawigacja kroków)`

---

### 2. K5 — Flaga „Bezglutenowy" + filtry alergii

**Problem i dowód:** Przepisy.pl reviews: "can not find anything gluten-free" (Sylwester Grochowski 06.2021); "Not being able to filter vegetarian or vegan recipes" (Natalia Helinska 07.2020). `hipoteza` że ważne dla PS.

**Rozwiązanie z perspektywy użytkownika:** Nowy toggle „Bezglutenowy" w formularzu przepisu obok Termorobot/Grill. Chip „Bezglutenowe" w filtrach Odkrywaj i Moje przepisy.

**Na czym budować:** Analogicznie do flagi Air fryer (PS-120): pole `is_gluten_free BOOLEAN` w `recipes`, chip w filtrach explore i my-recipes, toggle w formularzu. Migracja SQL, Edge Function `explore` i `recipes`.

**Zakres MVP:** Jedno pole + filtr. Poza MVP: lista alergenów (mleko, orzechy, jajka…) jako multi-select.

**Miernik sukcesu:** Liczba przepisów oznaczonych jako bezglutenowe po 30 dniach. Dziś niemierzalne — potrzebne nowe pole.

**Komenda:** `/ui-improvement add-gluten-free-filter Flaga bezglutenowy i chip w filtrach`  
*(Zmiana w formularzu i filtrach — czysto frontendowa migracja + mała migracja DB)*

---

### 3. K3 — Smart-plan z minimalizacją waste

**Problem i dowód:** Mealime zamknięty 21.10.2026 → 22k+ userów szuka alternatywy. Kluczowa funkcja Mealime: wybór przepisów minimalizujący zmarnowane składniki ([r/mealime 10.2026](https://www.reddit.com/r/mealime/comments/1x3b061/)). PS-84 (planer) już jest w backlogu.

**Rozwiązanie z perspektywy użytkownika:** W planerze tygodniowym (PS-84) wyświetlaj „Pokrycie składników" — ile % składników jest wspólnych między wybranymi przepisami. Sortowanie propozycji po pokryciu ze składnikami już w planie.

**Na czym budować:** `recipe_normalized_ingredients` istnieje; normalizacja działa; `shopping_list_items` ma `recipe_id`. Algorytm matchowania = SQL join na `normalized_name`. Buduje na PS-84 (planer) + PS-83 (zaawansowana lista).

**Zakres MVP:** Wskaźnik pokrycia składników dla par przepisów. Poza MVP: sugestia AI „co pasuje do tego co masz".

**Miernik sukcesu:** % użytkowników planera, którzy sortują po pokryciu. Niemierzalne dziś.

**Komenda:** `/ps-new-epic smart-meal-planner Smart planer tygodniowy z minimalizacją waste składników`

---

### 4. K4 — Skalowanie porcji inline (priorytetyzacja PS-80)

**Problem i dowód:** Google Play Cookidoo 1★ (09/2026): "can not scale recipes beyond certain pre-established numbers is mind boggling"; r/thermomix 59 głosów (05/2026). Już w Jirze jako PS-80.

**Rozwiązanie z perspektywy użytkownika:** Na szczegółach przepisu pole/suwak liczby porcji. Wszystkie ilości składników przeliczają się proporcjonalnie w czasie rzeczywistym.

**Na czym budować:** Dane `servings` i składniki z ilościami już są. Przeliczenie = frontend × (docelowe / oryginalne). Bez zmian API.

**Zakres MVP:** Przeliczanie ilości składników (bez zmiany kroków). Poza MVP: zapamiętanie skali dla przepisu, uwzględnienie w liście zakupów.

**Miernik sukcesu:** Odsetek sesji na szczegółach z użyciem suwaka porcji.

**Komenda:** `/ps-new-epic serving-scaler Skalowanie porcji inline na widoku przepisu`

---

### 5. KW7 — Specjalna ścieżka Thermomix (wyróżnik)

**Problem i dowód:** Cookidoo (€5/mies.) ma fatalny UX — zepsuty search, brak skalowania, przerywane połączenia ([r/thermomix, 05.2026](https://www.reddit.com/r/thermomix/comments/1tqfb3a/cookidoo_search_is_a_disaster/)). PychaŚwiatowa ma już filtr Termorobot i warianty.

**Rozwiązanie z perspektywy użytkownika:** Wariant TM w kreatorze: dodatkowe pole „Program i czas TM" w krokach (np. `Varoma, 20 min, 95°C, obr. 2`). Specjalna karta na liście z ikoną TM. Eksport wariantu TM jako PDF z programem (poza MVP).

**Na czym budować:** Warianty już istnieją (PS-109); flaga `air_fryer` jako precedens; JSONB kroków elastyczny. Migracja: opcjonalne pole `tm_program` w JSONB kroku.

**Zakres MVP:** Pole TM w kroku + filtr TM w Odkrywaj (już jest Termorobot). Poza MVP: eksport PDF, integracja z TM6 API (jeśli dostępne).

**Miernik sukcesu:** Liczba wariantów z wypełnionym polem TM.

**Komenda:** `/ps-new-epic thermomix-track Specjalna ścieżka dla przepisów Thermomix (wariant TM, karta, eksport)`

---

## Czego nie robić

| Pomysł | Powód |
|---|---|
| Importowanie kroków z Kwestia Smaku / AniaGotuje | Prawa autorskie (blokada 403, deliberate policy); etycznie problematyczne |
| Funkcje społecznościowe (komentarze, znajomi) | PRD „Granice"; użytkownik nie zniósł tego ograniczenia |
| Zarządzanie spiżarnią (pełna inwentaryzacja) | PRD „Granice"; duży projekt bez wyraźnego popytu |
| Wartości odżywcze/makro (pełne) | Wymaga integracji z bazą USDA/OpenFoodFacts + prawna odpowiedzialność; duży projekt |
| Konto rodzinne teraz | PS-85 w backlogu, ale duży projekt; `comingSoon` |
| Trial 7-dniowy (PS-68) | PS-68 w backlogu Premium; priorytet po uruchomieniu płatności |

---

## Założenia i braki (NIE_WYKONANO)

- **Założenie:** Screen Wake Lock API działa w Angular PWA + Android Chrome; iOS Safari wymaga PWA fullscreen — do weryfikacji technicznej przed implementacją K1.
- **Założenie:** Dane o użytkownikach Thermomix w bazie są niereprezentatywne (testowe); udział filtra Termorobot w zapytaniach wymaga sprawdzenia w analytics.
- **Założenie:** Import z social media (K2) jest prawnie dopuszczalny pod warunkiem przechowywania źródłowego URL — do konsultacji prawnej.
- **NIE_WYKONANO:** Weryfikacja ścieżki gościa (niezalogowany) — konto gościa niedostępne w środowisku testowym przy wygaszonej sesji.
- **NIE_WYKONANO:** Sprawdzenie `/recipes/:id/edit` (formularz edycji) — nie sprawdzano trybu edycji na mobile.
- **NIE_WYKONANO:** Bezpośrednia ankieta użytkowników — badania rynkowe zastępują feedback prawdziwych użytkowników PychaŚwiatowej.
