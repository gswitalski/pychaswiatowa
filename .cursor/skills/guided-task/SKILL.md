---
name: guided-task
description: "Prowadzi zadanie lub problem zadany przez użytkownika w pętli agent–użytkownik: analiza stanu projektu, dopytanie, kroki wykonywane przez agenta lub zlecane użytkownikowi do ręcznego wykonania, obsługa wyników i błędów, zakończenie po jawnym potwierdzeniu."
disable-model-invocation: true
---
# Zadanie prowadzone krok po kroku

Wywołanie: `/guided-task [opis problemu lub zadania]`. Zadanie to opis podany
razem z poleceniem albo ostatnia prośba użytkownika w rozmowie. Skill działa
tylko na żądanie. Całość: **analiza → plan kroków → pętla (krok agenta lub krok
ręczny użytkownika → feedback) → zakończenie po potwierdzeniu**.

## Zasady
1. **Czekaj na feedback po każdym kroku ręcznym.** Po poproszeniu użytkownika o
   czynność zakończ wiadomość i nic więcej nie rób, dopóki nie odpowie. Nie
   zakładaj, że krok się udał.
2. **Jeden krok ręczny na raz.** Nie zlecaj kolejnego, zanim użytkownik nie
   zgłosi wyniku poprzedniego. Kroki agenta, które nie zależą od wyniku, możesz
   wykonać w jednym ciągu.
3. **Nie zgaduj.** Brak informacji, której nie rozstrzyga repozytorium: zapytaj.
   Nie pytaj o to, co wynika z kodu, konfiguracji, reguł projektu lub treści
   prośby.
4. **Zakończenie tylko po jawnym potwierdzeniu użytkownika** (np. „działa”,
   „gotowe”). Brak odpowiedzi, zielone testy lub własna ocena agenta to za mało.
5. **Czego agent nie robi sam** (zleca to użytkownikowi jako krok ręczny albo
   pyta o zgodę):
   - wdrożenia, migracje i zmiany na środowiskach zdalnych oraz produkcji
     (`supabase db push`, `supabase functions deploy`, `supabase secrets set`,
     `firebase deploy`, uruchamianie workflow wdrożeniowych),
   - `git commit`, `git push`, merge, zmiany historii; nigdy `--force` ani
     `git reset --hard`,
   - czynności z sekretami, kluczami API, logowaniem do paneli zewnętrznych,
     płatnościami i kontami użytkownika.
   Pozostałe działania (czytanie i edycja kodu, lokalne testy, `tsc`, lint,
   przeglądarka na środowisku lokalnym) agent może wykonać sam.
6. Stosuj reguły projektu (`.cursor/rules/project.mdc`) i hooki; nie obchodź
   `guard-shell`.

## Przebieg
1. **Analiza (bez edycji).** Celowo, pod zadanie: `git status`, `rg` po
   nazwach, trasach, komunikatach błędów, odczyt tylko potrzebnych fragmentów
   plików (`Read` z `offset`/`limit`). Nie czytaj całych dokumentów projektu;
   `project-prd.md`, historyjki i `project-reference.md` tylko przez `rg`.
   Ustal: obecny stan, co jest do zrobienia, co może zrobić agent, a co tylko
   użytkownik (dostęp, sekrety, panele, urządzenie, decyzja).
2. **Dopytanie (gdy potrzebne).** Pytaj tylko o to, co zmienia wynik: zakres,
   kierunek rozwiązania, przypadki brzegowe, brakujące dane.
   - pytania wyboru: `AskQuestion` (jedna sesja, do 5 pytań, 2–4 opcje ze
     skutkiem widocznym dla użytkownika, rekomendacja pierwsza z dopiskiem
     „(Rekomendowane)” i powodem w jednym zdaniu; opcje niewykluczające się:
     `allow_multiple: true`),
   - dane (wyniki poleceń, logi, wersje): zwykły tekst w czacie.
   Gdy zadanie jest jednoznaczne, napisz to jednym zdaniem, podaj założenia i
   przejdź dalej.
3. **Plan.** Podaj krótką, numerowaną listę kroków z oznaczeniem wykonawcy:
   `[agent]` albo `[Ty]`. Plan może się zmieniać po feedbacku; wspomnij o tym,
   gdy zmieniasz kolejność lub zakres.
4. **Pętla.** Dla kolejnego kroku:
   - **`[agent]`**: wykonaj go, zweryfikuj celowo (np. `tsc`, test dla
     zmienionych plików) i krótko zrelacjonuj wynik. Gdy wynik wymaga decyzji
     lub potwierdzenia użytkownika, zapytaj i poczekaj.
   - **`[Ty]`**: użyj formatu poniżej i poczekaj na odpowiedź.
5. **Obsługa feedbacku po kroku ręcznym.**
   - Sukces (z wynikiem lub bez): uwzględnij wynik w dalszych krokach, przejdź
     do następnego kroku.
   - Błąd lub problem (komunikat, log, zrzut): zdiagnozuj najpierw z kodu i
     dostarczonych danych, napraw po stronie agenta, co się da, i **zawsze**
     poproś o ponowne wykonanie lub sprawdzenie (krok `[Ty]`), po czym czekaj.
     Brakuje danych: poproś o konkretne (jedno polecenie lub plik), nie o
     „więcej informacji”.
   - Niejednoznaczna odpowiedź: dopytaj jednym zdaniem.
6. **Zakończenie.** Gdy wszystkie kroki są wykonane, poproś o potwierdzenie, że
   problem jest rozwiązany lub zadanie ukończone. Dopiero po jawnym „tak”
   napisz krótkie podsumowanie (3–6 linii: co zrobiono, zmienione pliki,
   kroki wykonane przez użytkownika, założenia) i zakończ. Gdy użytkownik zgłosi
   problem, wróć do kroku 5 (pętla) i nie kończ.

## Format kroku ręcznego
Wiadomość z krokiem `[Ty]` zawiera tylko:
- **Cel**: po co ten krok (jedno zdanie).
- **Co zrobić**: numerowane, konkretne czynności (polecenia w blokach kodu,
  ścieżki, nazwy przycisków i pól). Bez zbędnych alternatyw.
- **Co mi przekazać**: dokładnie co ma wrócić (np. „wynik polecenia”, „treść
  błędu”, „czy ekran pokazuje X”) albo „wystarczy potwierdzenie”.
- Zakończ prośbą o odpowiedź; nie dodawaj kolejnych kroków.

Przykład:
> **Cel:** zdobyć wartość klucza potrzebną do konfiguracji lokalnej.
> **Co zrobić:**
> 1. Otwórz panel Supabase → Project Settings → API.
> 2. Skopiuj wartość `anon key` do `src/environments/environment.ts` w polu
>    `supabaseAnonKey`.
>
> **Co mi przekazać:** potwierdzenie albo komunikat błędu, jeśli aplikacja nadal
> się nie łączy (nie wklejaj samego klucza).

## Zasady odpowiedzi
- Pisz po polsku, zwięźle; bez powtarzania tego, co użytkownik już wie.
- Użytkownik nigdy nie powinien wklejać sekretów; poproś o ich zamaskowanie,
  gdy dane mogą je zawierać.
- Nie rozszerzaj zakresu poza zadanie. Odkryte dodatkowe problemy zgłoś
  jednym zdaniem i zapytaj, czy je podjąć.
