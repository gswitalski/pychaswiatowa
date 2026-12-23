# PS-175 — plan implementacji widoków

## Zakres i pliki

Rozszerzyć istniejący `CookingModePageComponent` z PS-171–PS-174 na obu
istniejących trasach trybu „Gotuj”:
`/recipes/:id-:slug/cooking` oraz `/explore/recipes/:id-:slug/cooking`.
Nie tworzyć routingu, ekranu ani wywołania API.

Modyfikować:

- `src/app/pages/recipes/cooking-mode/cooking-mode-page.component.ts` —
  parser/propozycje, stan kart i integracja z istniejącym tworzeniem timerów;
- `cooking-mode-page.component.html` i `.scss` — karty propozycji,
  edycja przed startem, dostępność i responsywność;
- `cooking-mode-page.component.spec.ts` — testy Vitest parsera i interakcji.

Nie modyfikować serwisów API, kontraktów, routingu, RLS, layoutów ani zachowania
odczytu przepisu. Parser może być czystą, prywatną funkcją komponentu lub
wydzielonym lokalnym helperem bez zależności Angulara; rekomendowane jest
wydzielenie go do `cooking-mode-time-parser.ts`, aby testować reguły niezależnie.

## Parser i model propozycji

Parser przyjmuje wyłącznie `currentItem()` i zwraca deterministyczną listę
propozycji w kolejności wystąpienia. Każda propozycja ma stabilne ID wynikające
z bieżącego tekstu/pozycji, rozpoznany czas w sekundach, czytelny tekst czasu,
fragment źródłowy oraz nazwę domyślną. Nie przechowywać propozycji w API,
`localStorage` ani między odświeżeniami.

Rozpoznawać:

- minuty, godziny i sekundy z liczbą, także `1,5`/`1.5` godziny;
- pojedyncze słowne jednostki: `minutę`, `godzinę`, `sekundę`;
- `ok.`/`około`, `minimum`/`co najmniej` bez zmiany wartości;
- zakresy z myślnikiem, półpauzą, `od ... do ...`; zakres wybiera dłuższy
  koniec, również dla godzin;
- zapis `po X minutach/godzinach/sekundach`, w tym `po godzinie`,
  `po minucie`, `po sekundzie` i `po około godzinie`;
- osobne wystąpienia jako osobne propozycje, bez sumowania
  `1 godzina 30 minut` i bez mnożenia `z każdej strony`.

Nie rozpoznawać temperatur, liczb bez jednostki czasu, `°C`, „stopni”,
„kg”, „kilku sekund” bez liczby, „pół godziny”, „półtorej godziny”,
„kwadransa” ani skrótów `min`/`godz.`. Parser nie czyta wskazówek,
składników, nagłówków ani innych kroków.

Wartości zaokrąglać do pełnych sekund dopiero po przeliczeniu; dla zakresu
godzin wybrać większą wartość przed konwersją. Nie dopuszczać wartości
zerowych, ujemnych, nieskończonych ani przepełnionych.

## Stan kart i start timera

Dodać sygnał propozycji wyliczany z `currentItem()` oraz lokalny stan każdej
karty: edytowana nazwa, edytowany czas w sekundach i informacja o błędzie.
Zmiana kroku automatycznie odrzuca niezapisane edycje i pokazuje propozycje
wyliczone ponownie z nowego tekstu. Powrót na krok pokazuje pierwotne karty;
uruchomiony wcześniej timer pozostaje na wspólnej liście i nie usuwa karty.

Karta:

- pokazuje rozpoznany fragment/nazwę oraz czas w czytelnym formacie;
- ma pola do zmiany nazwy i czasu przed startem;
- uruchamia timer dopiero po akcji „Uruchom timer”;
- przy pustej nazwie używa `Krok N` w chwili zatwierdzenia;
- przy pustym, zerowym, ujemnym lub niepoprawnym czasie pokazuje błąd inline
  i nie tworzy timera;
- przy limicie pięciu timerów pozostaje widoczna, a akcja respektuje istniejący
  komunikat i limit PS-174;
- po zatwierdzeniu przekazuje nazwę i czas do tej samej logiki co `addTimer`,
  więc timer od razu działa, a ręczny formularz w sekundach nie jest
  wypełniany ani czyszczony.

Nie implementować auto-startu, wspólnego zatwierdzania wielu kart ani
automatycznego usuwania karty po uruchomieniu. Ręczny formularz PS-174 pozostaje
obok propozycji i zachowuje dotychczasowe działanie.

## Widok, dostępność i responsywność

Umieścić sekcję propozycji przy bieżącym kroku i przed panelem ręcznych timerów,
z jasnym nagłówkiem oraz komunikatem braku propozycji tylko wtedy, gdy jest to
potrzebne. Karty renderować semantycznie jako listę; każde pole ma etykietę,
unikalne `aria-describedby` dla błędu, a akcja ma pełną nazwę zawierającą
nazwę propozycji. Status błędu i limitu ogłaszać przez `role="alert"` lub
`aria-live="polite"` bez nadpisywania istniejących statusów timerów.

Na 1280 px karta nie może zasłaniać dużego tekstu kroku ani panelu składników.
Na 375 px karta układa pola i akcje pionowo, mieści się w pełnym ekranie
z `env(safe-area-inset-*)`, a czas pozostaje czytelny. Zachować OnPush,
sygnały, istniejące kolory Material, Wake Lock, listę timerów i nawigację.

## Pokrycie testami Vitest

Rozszerzyć `cooking-mode-page.component.spec.ts`; jeśli parser zostanie
wydzielony, dodać testy jego czystej funkcji w pliku obok. Pokryć:

- pojedyncze minuty, godziny, sekundy, liczby dziesiętne i odmiany słowne;
- `ok.`/`około`, `minimum`/`co najmniej`, zakresy minut i godzin oraz zapis
  `od ... do ...` z wyborem dłuższego końca;
- kilka osobnych czasów, zapis `po X` i brak fałszywych propozycji dla
  temperatury, `kg`, liczb bez jednostki, „kilku sekund” i wykluczonych form;
- propozycję bez auto-startu, czytelną nazwę/czas i start dopiero po
  zatwierdzeniu;
- zmianę czasu i nazwy, walidację, nazwę `Krok N`, limit pięciu oraz
  pozostawienie karty po odrzuceniu przez limit;
- brak wpływu propozycji na ręczny formularz w sekundach;
- ukrywanie kart przy zmianie kroku, ponowne odtworzenie kart po powrocie,
  możliwość uruchomienia drugiego timera i zachowanie istniejących timerów;
- oba konteksty routingu oraz gościa, `user`, `premium` i `admin` bez różnic
  zachowania (role pozostają obsługiwane przez istniejący dostęp);
- regresję istniejących testów timerów, historii, Wake Lock, składników,
  wskazówek i stanów ładowania/błędu.

Uruchomić zmienioną specyfikację, `npm run lint` i `npm run build`. Nie pisać
testów Playwright w tym planie.

## Scenariusze E2E

| GWT | Rola | Tagi | Dane / stuby | Ręcznie |
|---|---|---|---|---|
| 1–3 | user | `@smoke`, `@mobile` | publiczny/dostępny przepis z krokiem czasowym; brak | — |
| 4–6, 9–10 | user | `@mobile` | przepis z zakresami i wieloma czasami; brak | — |
| 7–8 | user | `@mobile` | krok bez propozycji i pięć timerów; brak | — |
| 11 | user | `@mobile` | przepis wielokrokowy z czasem; brak | — |
| 12 | gość/user/premium/admin | — | publiczny przepis oraz dostępne konto; brak | — |

Testy Playwright są osobnym artefaktem `/ps-e2e`; wpisy nie są implementowane
w ramach planu widoków.

## Czynności ręczne

Po implementacji przejść oba adresy trybu „Gotuj” przy szerokości 1280 px i
375 px. Sprawdzić krok z `10 minut` bez auto-startu, zatwierdzenie, zmianę
czasu i nazwy, zakres minut/godzin, `1,5 godziny`, dwa osobne czasy,
`minutę`, `godzinę`, `po 15 minutach`, brak karty przy temperaturze i „kilku
sekundach”, limit pięciu oraz ręczny timer w sekundach obok kart. Następnie
zmienić krok, wrócić i uruchomić drugi taki sam timer; sprawdzić gościa na
publicznym przepisie oraz zalogowane role. Oznaczyć `NIE_WYKONANO`, jeśli
konkretna rola lub szerokość nie jest dostępna.

## Założenia i rekomendacje

- Jednostką edycji na karcie są sekundy, zgodnie z modelem PS-174; prezentacja
  używa `mm:ss` albo większej jednostki dla czytelności.
- Nazwa propozycji pochodzi z rozpoznanego fragmentu; po nieczytelnym fragmencie
  użyć `Krok N` dopiero przy zatwierdzeniu.
- Kolejność propozycji jest kolejnością wystąpienia w tekście, a ich ID są
  lokalne dla bieżącego kroku.
- Po zmianie kroku nie przenosić edycji karty, nie zapisywać propozycji i nie
  zmieniać już uruchomionych timerów.
- Nie dodawać osobnego zdarzenia GA; pozostaje istniejące
  `recipe_cooking_mode_open` z PS-171.
- Brak zmian historyjki: zakres, kryteria akceptacji, role i decyzje są
  wystarczające do implementacji; szczegóły parsera i układu zostały
  rozstrzygnięte powyższymi rekomendacjami.
