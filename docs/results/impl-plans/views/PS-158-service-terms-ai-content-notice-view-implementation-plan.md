# Plan implementacji widoku — PS-158: Uzupełnienie regulaminu serwisu

> Historyjka: `docs/results/new-features/user-stories/PS-158/PS-158-service-terms-ai-content-notice-user-story.md`
> Plan API: `docs/results/impl-plans/endpoints/PS-158-service-terms-ai-content-notice-api-implementation-plan.md`
> Etap: `plany` · Runda: 1

## 1. Przegląd

Zmiana jest treściowa. Uzupełnić `public/assets/legal/terms.md` w sekcji `## 10. Funkcje AI – zasady i ograniczenia`, zachowując istniejące punkty o błędach wyników AI i limitach planów. Dodać pięć jednoznacznych tematów:

1. wizualizacja jest obrazem wygenerowanym i nie jest zdjęciem ugotowanej potrawy,
2. wariant AI może zawierać błędy,
3. przy alergii i diecie użytkownik sprawdza skład,
4. urządzenia opisane w przepisie są sprzętem kuchennym i wymagają stosowania instrukcji producenta,
5. przepisy i warianty nie zastępują porady lekarza ani dietetyka.

Brzmienie należy dopasować redakcyjnie do istniejącego regulaminu, bez zawężania zasady składu do konkretnych chorób lub produktów. Zostawić obok istniejącą sekcję odpowiedzialności za alergie i skutki zdrowotne. Zmienić wyłącznie datę „Ostatnia aktualizacja”; daty publikacji nie zmieniać.

## 2. Routing i komponenty

Bez zmian w routingu. Istniejące trasy w `src/app/app.routes.ts` pozostają:

- `/legal/terms` — `LegalPageComponent`, `page: 'terms'`, asset `/assets/legal/terms.md`,
- `/legal/subscription` — ten sam komponent, osobny asset `/assets/legal/subscription-terms.md`.

Bez zmian pozostają `LegalPageComponent`, `legal-page.component.html`, `LegalMarkdownViewerComponent`, layouty, guardy i stopka. Nie tworzyć strony ani trasy „Jak tworzymy treści”. Viewer nadal ma obsługiwać stany `idle/loading/success/error` oraz istniejącą nawigację linków bez zmian.

## 3. Lista plików

| Plik | Akcja |
|---|---|
| `public/assets/legal/terms.md` | Zmiana treści zgodnie z sekcją 1 |
| `src/app/pages/legal/components/legal-markdown-viewer/legal-markdown-viewer.component.spec.ts` | Rozszerzenie testów o rozróżnienie treści serwisu i subskrypcji |
| `src/app/pages/legal/legal-page.component.spec.ts` | Nowy test integracyjny konfiguracji assetu, jeśli istniejący setup pozwala testować template; w przeciwnym razie asercje assetu pozostają w specu viewera |

Nie zmieniać `subscription-terms.md`, `privacy.md`, `publisher.md`, `app.routes.ts` ani kodu komponentów.

## 4. Zachowanie i treść

### 4.1 Regulamin serwisu

W sekcji „Funkcje AI” dopisać punkty w logicznym miejscu przy obecnym punkcie o wynikach AI. Treść ma:

- odróżniać wizualizację wygenerowaną od fotografii gotowego dania,
- jasno obejmować wariant AI i jego możliwość błędu,
- nakazywać samodzielne sprawdzenie pełnego składu przy alergii i diecie,
- mówić o sprzęcie kuchennym opisanym w przepisie, nie o urządzeniu z sekcji wymagań technicznych,
- zawierać zastrzeżenie informacyjne i zdrowotne dotyczące przepisów oraz wariantów.

Nie dodawać etykiet w innych ekranach, technicznego znakowania plików, ostrzeżeń na ekranie wariantu AI, banera ani ponownej akceptacji.

### 4.2 Pozostałe dokumenty i skutki uboczne

`subscription-terms.md` nie otrzymuje żadnego z pięciu tematów. Nie zmieniać polityki prywatności, strony wydawcy, cennika, kasy ani stopki. Ładowanie `/legal/terms` nie może uruchamiać zapisu, eventu etykiet ani zmiany obowiązku etykiety — obecny viewer wykonuje wyłącznie GET assetu.

## 5. Testy Vitest

Rozszerzyć istniejący test viewera (z importami `zone.js`/`zone.js/testing` zgodnie z regułą projektu) oraz, jeśli potrzebne, dodać test strony:

- scenariusz GWT 1: załadowanie `/assets/legal/terms.md` i sprawdzenie, że tekst zawiera pięć tematów, „28.02.2026”, nową datę aktualizacji, istniejące sformułowania o błędach AI, limitach oraz odpowiedzialności za alergie/zdrowie;
- scenariusz GWT 2: załadowanie `/assets/legal/subscription-terms.md` i sprawdzenie braku wszystkich pięciu nowych tematów;
- scenariusz GWT 3: konfiguracja strony nadal mapuje `terms` na `/assets/legal/terms.md`, a nie istnieje nowa trasa ani osobny asset „Jak tworzymy treści”;
- scenariusz GWT 4: obsługa clicków viewera pozostaje bez zmian, a renderowanie regulaminu nie zawiera komponentu/etykiety wizualizacji ani mechanizmu publikacji etykiet.

Testy mają używać zawartości tekstowej jako fixture (bez Playwright i bez testów `e2e/**`). Jeżeli test strony byłby nadmiernie kruchy przez lazy routing, asercję mapowania wykonać przez `LegalPageComponent` z mockiem `ActivatedRoute`, a zakres assetu potwierdzić w specu viewera.

## 6. Weryfikacja

Po zmianie uruchomić:

```powershell
npm run test:run -- src/app/pages/legal
npm run lint
npm run build
```

Weryfikacja przeglądarkowa zgodnie z konwencją:

1. jako gość otworzyć `/legal/terms` przy szerokości 1280 i potwierdzić pięć tematów, datę publikacji `28.02.2026` oraz zmienioną datę aktualizacji;
2. otworzyć `/legal/subscription` i potwierdzić brak pięciu tematów;
3. potwierdzić brak nowej strony, banera, dialogu akceptacji i widocznych etykiet wynikających z samego wejścia na regulamin;
4. powtórzyć odczyt `/legal/terms` jako zalogowany użytkownik — treść i dostęp pozostają takie same.

To jest ręczna weryfikacja ekranu, nie test E2E.

## 7. Kolejność implementacji

1. Zachować kopię/odczytać aktualny `terms.md` i dopisać pięć tematów w sekcji AI.
2. Zaktualizować wyłącznie datę „Ostatnia aktualizacja”.
3. Dodać testy treści serwisu, separacji regulaminu subskrypcji i niezmienionego routingu/viewera.
4. Uruchomić testy, lint i build.
5. Wykonać ręczną weryfikację `/legal/terms` i `/legal/subscription`.

## 8. Założenia

1. „Wizualizacja” oznacza wygenerowany obraz potrawy; nie dodajemy osobnego zastrzeżenia dla zdjęcia tylko zmodyfikowanego przez AI.
2. Brzmienie zdań może zostać dopracowane redakcyjnie, ale nie może zmienić pięciu tematów ani rozszerzyć zakresu na inne dokumenty.
3. Data aktualizacji jest datą publikacji implementacji, a data publikacji regulaminu pozostaje `28.02.2026`.
4. Ponieważ asset jest publiczny, role i uprawnienia nie wymagają zmian.
5. Późniejszy przegląd prawnika może zmienić brzmienie bez zmiany zakresu funkcjonalnego; nie jest częścią implementacji.

## 9. Definition of Done planu

- [ ] Pięć tematów widocznych w `/legal/terms`; istniejące ograniczenia AI i odpowiedzialności zachowane.
- [ ] `/legal/subscription` bez nowych tematów.
- [ ] Brak nowej trasy i brak zmian etykiet, banera, maila oraz akceptacji.
- [ ] Testy Vitest, lint i build zakończone `PASS`.
- [ ] Weryfikacja przeglądarkowa wykonana jako gość i użytkownik zalogowany.
