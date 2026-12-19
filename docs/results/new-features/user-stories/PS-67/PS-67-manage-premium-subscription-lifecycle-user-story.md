# PS-67: Zarządzanie subskrypcją (aktywacja, odnowienie, anulowanie)

Źródło: [PS-67](https://gswitalski.atlassian.net/browse/PS-67).

Slug: `manage-premium-subscription-lifecycle`.

## Cel

Jako użytkownik Premium chcę w ustawieniach konta widzieć status subskrypcji, anulować i wznowić odnowienie, zaktualizować metodę płatności oraz dostać e-mail przy nieudanym odnowieniu i po wygaśnięciu, aby samodzielnie kontrolować płatności bez kontaktu z obsługą.

## Zakres

W zakresie:

- Sekcja „Subskrypcja” na `/settings` (obok istniejącej historii „Płatności”): status, plan, metoda (karta / BLIK), data następnej płatności albo końca okresu.
- „Anuluj subskrypcję” z dialogiem potwierdzenia: koniec odnowienia, Premium do `current_period_end`.
- „Wznów subskrypcję”: przywraca `auto_renew` bez nowej płatności, okres bez zmian.
- „Zaktualizuj metodę płatności”: sesja Stripe Customer Portal (karta i BLIK), powrót na `/settings`.
- Webhook: `invoice.payment_failed` → `past_due`; `customer.subscription.updated` / `deleted`; udane odnowienie jak w PS-66.
- Grace period 3 dni tylko przy `past_due`; po łasce: koniec subskrypcji w Stripe, `expired`, rola `user`, e-mail winback (Resend).
- E-mail Resend o nieudanej płatności (CTA do `/settings`).
- Job `billing_expire_subscriptions` jako siatka: `canceled` po `current_period_end` bez łaski; `past_due` po okresie + 3 dniach.
- Odświeżenie JWT (`refreshSession`) gdy rola się zmienia; aktualizacja FAQ `/pricing` i sekcji 4 regulaminu subskrypcji.

Poza zakresem:

- Start i koniec trialu (PS-68); status `trialing` tylko wyświetlany, jeśli rekord istnieje.
- Zmiana planu miesięczny ↔ roczny i proration; zwroty i chargeback; panel admina subskrypcji.
- Pozostałe maile cyklu życia (anulowanie, udane odnowienie, przypomnienie, trial) — PS-72.
- Włączanie sprzedaży Stripe i weryfikacja prawna regulaminu (zależności operacyjne PS-66).

## Zależności i stan obecny

Zweryfikowane w kodzie:

- PS-66: checkout Stripe (`mode=subscription`, karta i BLIK, `auto_renew = true`), tabele `billing_customers`, `subscriptions`, `subscription_payments`, webhook aktywacji i `invoice.paid` (`subscription_cycle` → `billing_renew_subscription`). `GET /billing/payments` i karta historii na `/settings`. `GET /me` zwraca `subscription_status`, plan, `current_period_end`, `auto_renew`, `trial_ends_at` — bez metody płatności.
- Brak anulowania, wznowienia, portalu, obsługi `invoice.payment_failed` / `customer.subscription.*`. Funkcja `billing` obsługuje tylko `GET /payments`. CORS `billing` dopuszcza dziś GET.
- RLS: `authenticated` czyta własną subskrypcję i płatności; zapis przez RPC `service_role`. `billing_customers` bez polityki SELECT dla użytkownika.
- Job wygasza wyłącznie `status = 'active'` po `current_period_end + BILLING_EXPIRY_GRACE_DAYS` (domyślnie 3) i ustawia rolę `user` oraz kredyty AI (`keep`).
- Checkout blokuje zakup przy trwającym okresie `active` / `past_due` / `canceled`. Guard `/checkout` puszcza rolę `user` i `trialing`.
- E-mail: `_shared/email/` (Resend). Rola w JWT (`app_role`); po zakupie `/checkout/success` woła `refreshSession`.
- FAQ anulowania odsyła do kontaktu; regulamin obiecuje anulowanie w Ustawieniach, gdy funkcja będzie dostępna, i 3 dni łaski przy nieudanym odnowieniu.

Zależność: działający checkout i webhook PS-66.

## Kryteria akceptacji (Given–When–Then)

1. **Sekcja statusu.** *Given* zalogowany użytkownik z płatną subskrypcją (nie admin), *When* otwiera `/settings`, *Then* widzi „Subskrypcja”: status (aktywna / anulowana / zaległa / okres próbny / wygasła), plan miesięczny albo roczny, metodę karta albo BLIK oraz datę — „Następna płatność”, gdy `auto_renew`, albo „Aktywne do”, gdy odnowienie wyłączone. Dane z API (`GET /me` uzupełnione o metodę albo równoważny odczyt billing). Historia płatności zostaje.

2. **Brak płatnej subskrypcji.** *Given* rola `user` bez aktywnego okresu albo Premium nadane ręcznie bez wiersza w `subscriptions`, *When* otwiera `/settings`, *Then* nie ma akcji anulowania, wznowienia ani portalu. Przy samym Premium ręcznym komunikat, że dostęp nie pochodzi z płatności w aplikacji.

3. **Admin i gość.** *Given* administrator, *When* otwiera `/settings`, *Then* sekcji subskrypcji i płatności nie ma (jak dziś). Gość na `/settings` trafia na logowanie.

4. **Anulowanie.** *Given* opłacony okres, `auto_renew = true`, status nie `past_due`, *When* potwierdza „Anuluj subskrypcję”, *Then* Stripe dostaje `cancel_at_period_end`, w bazie `auto_renew = false` i `canceled_at`, UI pokazuje anulowanie i datę końca dostępu. Rola zostaje `premium`. Rezygnacja z dialogu nic nie zmienia.

5. **Koniec po anulowaniu.** *Given* subskrypcja anulowana, *When* mija `current_period_end`, *Then* status `expired`, rola `user`, kredyty AI zsynchronizowane (`keep`). Bez dodatkowych 3 dni. Winback nie jest wysyłany.

6. **Wznowienie.** *Given* anulowana subskrypcja i `current_period_end` w przyszłości, status nie `past_due`, *When* klika „Wznów subskrypcję”, *Then* `auto_renew = true`, `canceled_at` puste, Stripe zdejmuje `cancel_at_period_end`, brak nowej płatności, okres bez zmian. Po końcu okresu przycisku nie ma; zakup przez `/checkout`.

7. **Aktualizacja metody.** *Given* płatna subskrypcja kartą albo BLIK (także `past_due`), *When* klika „Zaktualizuj metodę płatności”, *Then* backend tworzy sesję Customer Portal i przekierowuje do Stripe; powrót na `/settings` z `APP_BASE_URL`. W portalu tylko zmiana metody; anulowanie, wznowienie i zmiana planu w portalu wyłączone.

8. **Zaległa płatność.** *Given* nieudane odnowienie, *When* użytkownik otwiera `/settings`, *Then* status zaległy, komunikat o zaległości, data końca łaski (`current_period_end + 3 dni`) i „Zaktualizuj metodę płatności”. Nie ma „Anuluj” ani „Wznów”. Rola nadal `premium`. Dostaje jeden e-mail Resend z prośbą o aktualizację metody i CTA do `/settings`.

9. **Udane ponowienie.** *Given* `past_due` w trakcie łaski, *When* płatność odnowienia się powiedzie, *Then* status `active`, nowy okres, rola `premium`, UI bez komunikatu zaległości.

10. **Koniec łaski.** *Given* `past_due` i minęły 3 dni od końca okresu bez skutecznej płatności, *When* webhook albo job domyka wygaśnięcie, *Then* subskrypcja w Stripe jest zakończona (brak dalszych prób pobrania), status `expired`, rola `user`, e-mail winback z CTA do `/pricing` albo `/checkout`.

11. **Odnowienie.** *Given* aktywna subskrypcja z `auto_renew`, *When* Stripe zgłasza opłacone `invoice.paid` z `subscription_cycle`, *Then* `current_period_end` się przesuwa, status `active`, rola `premium` (zachowanie PS-66).

12. **JWT.** *Given* rola w bazie zmieniła się (wygaśnięcie albo powrót z degradacji), *When* użytkownik loguje się ponownie albo aplikacja woła `refreshSession` (wejście na `/settings` odświeża `/me` i w razie rozjazdu roli odświeża sesję), *Then* JWT ma aktualne `app_role`. Samo anulowanie i wznowienie nie zmieniają roli.

13. **Odporność maila.** *Given* brak `RESEND_API_KEY` / `EMAIL_FROM` albo błąd Resend, *When* zachodzi nieudana płatność albo wygaśnięcie łaski, *Then* status i rola i tak się zmieniają; błąd jest logowany. Ten sam epizod `past_due` nie wysyła drugiego maila o nieudanej płatności.

14. **FAQ i regulamin.** *Given* samoobsługa jest wdrożona, *When* użytkownik czyta FAQ `/pricing` i sekcję 4 `/legal/subscription`, *Then* anulowanie i wznowienie są opisane jako akcje w Ustawieniach, a aktualizacja metody — przez portal z Ustawień.

15. **Stany UI.** *Given* ładowanie albo błąd odczytu subskrypcji, *When* sekcja się renderuje, *Then* widać ładowanie albo komunikat z ponowieniem; poprzednia treść nie znika w pustkę. Błąd anulowania, wznowienia albo portalu: komunikat, stan bez fałszywego sukcesu.

## Przypadki brzegowe

- Karta i BLIK: ta sama ścieżka anulowania, wznowienia, portalu i łaski.
- Ponowne anulowanie albo wznowienie jest idempotentne (Stripe i baza zgodne).
- W trakcie anulowanego, jeszcze opłaconego okresu `/checkout` pozostaje zablokowany; wznowienie zastępuje ponowny zakup.
- Po `expired` checkout jest dostępny dla roli `user` po odświeżeniu JWT.
- `trialing`: tylko etykieta; brak startu trialu.
- Job nie może zostawić `canceled` / `past_due` bez wygaśnięcia (dziś wygasza tylko `active`).
- `billing_renew_subscription` nie może przywrócić odnowienia wbrew `cancel_at_period_end`; udane odnowienie dotyczy subskrypcji z włączonym auto-renew albo skutecznego retry z `past_due`.
- Spóźniony sukces płatności po już wykonanym wygaśnięciu łaski nie przywraca Premium (subskrypcja Stripe zakończona).
- Mutacje tylko przez Edge Function + RPC `service_role`; użytkownik nie zapisuje `subscriptions` z klienta.
- CORS funkcji `billing` musi dopuścić metody mutacji portalu, anulowania i wznowienia.

## Decyzje i założenia

Runda 1:

1. Hybryda: własny status i anulowanie w `/settings`; aktualizacja metody przez portal Stripe.
2. PS-67 wysyła oba e-maile przez Resend (nieudana płatność + winback).
3. Po anulowaniu rola `user` zaraz po `current_period_end`; 3 dni łaski tylko przy `past_due`.
4. „Wznów subskrypcję” w `/settings`: `auto_renew` bez nowej płatności.
5. Aktualizacja metody w sekcji subskrypcji (portal) dla karty i BLIK.

Runda 2:

1. Po 3 dniach aplikacja kończy subskrypcję w Stripe, ustawia `expired`, rolę `user` i wysyła winback.
2. Przy `past_due`: komunikat, data końca łaski i aktualizacja metody; bez „Anuluj” i „Wznów”.

Założenia (w tym po limicie rund):

- Łaska liczona od `current_period_end` + `BILLING_EXPIRY_GRACE_DAYS` (domyślnie 3), zgodnie z jobem i regulaminem.
- Winback tylko po wygaśnięciu łaski, nie po dobrowolnym anulowaniu.
- Maile PS-67 są transakcyjne. Mail Stripe o nieudanej płatności wyłączony, żeby nie dublować Resend. Potwierdzenia zakupu Stripe mogą zostać do PS-72.
- Portal: tylko aktualizacja metody; faktury nadal w historii płatności.
- Ścieżka główna wygaśnięcia: webhook `customer.subscription.deleted`; job — siatka bezpieczeństwa. Degradacja synchronizuje kredyty AI (`keep`).
- Kolejność kart na `/settings`: dane konta, kredyty AI, Subskrypcja, Płatności, bezpieczeństwo. Dialog anulowania podaje datę końca dostępu. Komunikaty sukcesu po anulowaniu i wznowieniu.
- `GET /me` (albo odczyt billing używany przez sekcję) udostępnia `payment_method_type`. Kontrakty w `shared/contracts/types.ts`.
- Jeśli Customer Portal nie obsłuży aktualizacji BLIK, plan API dobiera flow Stripe tylko dla BLIK; użytkownik nadal aktualizuje metodę z tej samej akcji w UI.
- Wymagane sekrety Resend i konfiguracja portalu oraz zdarzeń webhooka są częścią uruchomienia, nie osobną historyjką produktową.

## Otwarte kwestie

Brak otwartych decyzji produktowych. Operacyjnie: konfiguracja Stripe/PS-66, uprawnienie portalu, zdarzenia webhooka, sekrety Resend, ewentualna wzmianka Resend w polityce prywatności, weryfikacja prawna regulaminu.

## Definition of Done

- Kryteria 1–15 spełnione. Przejście w przeglądarce na `/settings`: konto premium (status, anulowanie z dialogiem, wznowienie), konto `user`, konto admin (brak sekcji); szerokość 1280, przy zmianie układu także 375. Portal i maile: jeśli brak konfiguracji Stripe/Resend — `NIE_WYKONANO` z powodem, bez uznawania za PASS.
- Vitest: sekcja subskrypcji (akcje według statusu, `past_due` bez anuluj/wznów, błąd i ponowienie), wywołania API anulowania, wznowienia i portalu.
- `deno test`: anulowanie, wznowienie, sesja portalu, webhook `payment_failed` / `subscription.updated|deleted` / odnowienie, wygaśnięcie łaski z zakończeniem Stripe, job dla `canceled` i `past_due`, idempotencja maili, odmowa mutacji bez JWT / cudzej subskrypcji.
- `npm run lint`, `npm run build` oraz testy Deno zmienionych funkcji bez błędów. Bez testów Playwright.

## Historia zmian

| Data | Etap | Zmiana | Powód |
|---|---|---|---|
|  |  |  |  |
