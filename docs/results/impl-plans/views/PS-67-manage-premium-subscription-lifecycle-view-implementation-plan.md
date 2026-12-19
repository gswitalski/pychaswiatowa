# PS-67 — Plan implementacji widoków

## Zakres

Dodać sekcję „Subskrypcja” do istniejącej strony `/settings`, korzystając
z aktualnego `SubscriptionStateService` i kontraktów z planu API. Zachować
kolejność: dane konta, kredyty AI, subskrypcja, płatności, bezpieczeństwo.
Admin nie widzi sekcji subskrypcji ani historii płatności.

## Pliki i komponenty

- `src/app/pages/settings/components/subscription-settings-section/`
  (`subscription-settings-section.component.ts`, `.html`, `.scss`, `.spec.ts`)
- `src/app/core/services/billing.service.ts` — odczyt i mutacje Edge Function
- `src/app/core/services/subscription-state.service.ts` oraz
  `src/app/core/models/subscription.model.ts`
- `src/app/pages/settings/profile-settings-page.component.{ts,html,scss}`
- `src/app/shared/models` lub `shared/contracts/types.ts` — wyłącznie typy
  zgodne z planem API
- `src/app/pages/pricing/pricing.config.ts`
- źródło treści regulaminu `/legal/subscription` używane przez istniejący
  legal viewer

## Routing i komponent

Nie tworzyć nowej trasy: sekcja jest standalone komponentem
`pych-subscription-settings-section`, renderowany w `/settings` dla roli
innej niż `admin`. Gość pozostaje obsługiwany przez istniejący redirect
`/settings` → logowanie. Komponent używa `OnPush`, sygnałów i Angular
Material (`mat-card`, `mat-chip`, `mat-button`, `mat-dialog`, `mat-icon`).

Nie wystawiać `input()`/`output()` bez potrzeby; stan i akcje dostarczyć przez
serwis billingowy. Jeśli strona nadrzędna przekaże callback odświeżenia, użyć
jawnego `output()` i nie duplikować stanu w rodzicu.

## Model i prezentacja stanu

Rozszerzyć migawkę o metodę płatności i `gracePeriodEnd`. Przy wejściu
wywołać `ensureLoaded()`/odświeżenie `/me`; zachować poprzednią treść podczas
odświeżania. Dla rekordu subskrypcji pokazać:

- status: aktywna, anulowana, zaległa, okres próbny, wygasła;
- plan miesięczny/roczny;
- „Karta” albo „BLIK”;
- „Następna płatność” przy `autoRenew=true`, „Aktywne do” przy anulowaniu;
- przy `past_due` komunikat, datę końca grace period i akcję aktualizacji
  metody.

Brak subskrypcji: nie pokazywać akcji. Dla roli `premium` bez rekordu pokazać
komunikat, że Premium nie pochodzi z płatności w aplikacji. `trialing` jest
tylko etykietą, bez operacji.

Stany:

- pierwsze ładowanie: komunikat/skeleton sekcji;
- ponowne ładowanie: poprzednia treść widoczna i oznaczona stanem odświeżania;
- błąd odczytu: komunikat i „Spróbuj ponownie”, bez pustej karty;
- błąd akcji: komunikat z błędu API, bez fałszywego sukcesu;
- sukces cancel/resume: komunikat, odświeżenie `/me`;
- sukces portalu: przekierowanie na URL zwrócony przez API.

## Akcje i dialog

### Anulowanie

Przycisk wyłącznie dla opłaconego okresu z `active` i `autoRenew=true`.
Otworzyć `MatDialog` z datą końca dostępu i przyciskami „Anuluj” oraz
„Wróć”. Po potwierdzeniu wywołać `POST /billing/subscription/cancel`,
zablokować przyciski na czas żądania, a po sukcesie odświeżyć stan. Rezygnacja
z dialogu nie wywołuje API.

### Wznowienie

Przycisk wyłącznie dla `canceled` przed `currentPeriodEnd`. Wywołać
`POST /billing/subscription/resume`, bez checkoutu i bez zmiany okresu.

### Metoda płatności

Przycisk dla płatnej subskrypcji `active`, `canceled` lub `past_due`.
Wywołać `POST /billing/subscription/customer-portal` i przekierować do
`url`; nie udostępniać osobnych akcji anulowania/wznowienia z portalu.

Po każdej udanej mutacji odświeżyć `SubscriptionStateService` oraz stan
użytkownika, aby rola i JWT mogły zostać zaktualizowane przy zmianie dostępu.
Nie wykonywać `refreshSession` po samym anulowaniu/wznowieniu, bo rola się nie
zmienia; wykonać je po wykryciu przez `/me` degradacji do `user`.

## Serwisy i błędy

Dodać do `BillingService` metody Observable dla trzech endpointów. Wszystkie
wywołania idą przez `supabase.functions.invoke`, bez bezpośredniego dostępu
do tabel/RPC. Błędy mapować do `ApiError`, zachować status i komunikat
przydatny dla użytkownika. DTO i kody błędów są zdefiniowane w planie API —
nie kopiować ich tutaj.

`ProfileSettingsPageComponent` włącza sekcję obok `pych-payment-history`;
historia płatności pozostaje bez zmian poza ewentualnym wspólnym odświeżeniem.
Nie renderować sekcji dla `admin`.

## FAQ i regulamin

Zaktualizować FAQ na `/pricing`: anulowanie i wznowienie odbywają się
w Ustawieniach, a metodę zmienia się przez portal z Ustawień. Zaktualizować
sekcję 4 `/legal/subscription` o te same informacje oraz trzydniową łaskę
wyłącznie dla nieudanej płatności. Nie dodawać obietnic zmiany planu ani
maili poza zakresem PS-67.

## Testy Vitest

Testy komponentu i serwisu pokrywają scenariusze GWT **1–4, 6–9, 12, 14–15**:

- status, plan, metoda i właściwa etykieta daty;
- brak sekcji/akcji dla admina, usera bez subskrypcji i ręcznego Premium;
- statusy `trialing`, `canceled`, `past_due`, `expired`;
- widoczność cancel/resume/portal według statusu;
- dialog anulowania, rezygnację i blokadę podczas zapisu;
- wywołania cancel/resume/portal oraz odświeżenie stanu;
- komunikat i data grace period;
- loading z zachowaniem poprzedniej treści, błąd z retry i błąd mutacji;
- reakcję na zmianę roli i aktualizację FAQ/regulaminu.

Zaktualizować test strony ustawień oraz `SubscriptionStateService`.
Nie planować testów Playwright; przejście ekranu w przeglądarce wykonuje
implementer widoków osobno.

## Responsywność i dostępność

Na szerokości 1280 karta zachowuje układ istniejących ustawień. Na szerokości
375 akcje układać pionowo, datę i metodę zawijać bez poziomego przewijania.
Dialog ma poprawny fokus, etykiety przycisków i komunikaty dostępne dla
czytnika; kolory statusów nie mogą być jedynym nośnikiem informacji.

## Założenia

- Jedna sekcja korzysta z istniejącego `/me`; nie powstaje osobny endpoint
  odczytu ani nowa trasa.
- „Anulowana” oznacza dostęp do końca okresu, „zaległa” nie pokazuje cancel
  ani resume, a po wygaśnięciu dostępne jest ponowne kupno przez `/checkout`.
- Ręczne Premium bez rekordu `subscriptions` pozostaje bez akcji billingowych.
- Portal Stripe jest otwierany tylko po udanym utworzeniu sesji; błąd sesji
  pozostawia użytkownika na `/settings`.
