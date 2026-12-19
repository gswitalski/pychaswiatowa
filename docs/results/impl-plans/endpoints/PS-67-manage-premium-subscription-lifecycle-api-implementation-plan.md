# PS-67 — Plan implementacji API

## Zakres i istniejące elementy

Rozszerzyć `billing`, `payments-webhook`, `me`, współdzieloną warstwę Stripe
i e-maili oraz model billingowy. Zachować zasadę: klient wywołuje wyłącznie
Edge Functions, a mutacje danych wykonują RPC `service_role`.
Istnieją `billing_customers`, `subscriptions`, `subscription_payments`,
`payment_webhook_events`, `billing_renew_subscription` i job
`billing_expire_subscriptions`; obecny webhook obsługuje checkout oraz
`invoice.paid`.

## Pliki

- `supabase/migrations/<timestamp>_extend_billing_subscription_lifecycle.sql`
- `supabase/functions/billing/{index.ts,billing.handlers.ts,billing.service.ts,billing.types.ts}`
- `supabase/functions/payments-webhook/{payments-webhook.service.ts,payments-webhook.types.ts}`
- `supabase/functions/me/me.service.ts`
- `supabase/functions/internal/billing-expire-subscriptions.service.ts`
- `supabase/functions/_shared/billing/stripe-client.ts`
- `supabase/functions/_shared/email/templates/{payment-failed,subscription-winback}.ts`
- `supabase/functions/_shared/email/send-email.ts` (tylko użycie istniejącego API)
- `shared/contracts/types.ts`, `shared/types/database.types.ts`,
  `supabase/functions/_shared/database.types.ts`
- odpowiadające testy `*.test.ts`

## Kontrakt i endpointy

### Rozszerzenie `GET /me`

Do istniejącego DTO dodać:

- `payment_method_type: 'card' | 'blik' | null`;
- `grace_period_end: string | null` — tylko informacja dla `past_due`,
  wyliczana z `current_period_end` i `BILLING_EXPIRY_GRACE_DAYS`.

`status`, `plan_id`, daty i `auto_renew` pozostają źródłem prawdy dla UI.
Admin nadal otrzymuje brak danych billingowych.

### `POST /billing/subscription/cancel`

JWT, wyłącznie własna subskrypcja płatna, status `active`, `auto_renew=true`
i `current_period_end` w przyszłości; `admin` oraz brak rekordu płatnego
zwracają `403`/`404` zgodnie z istniejącą mapą błędów. Serwis:

1. pobiera rekord po `user_id` oraz klienta Stripe po `billing_customers`;
2. wywołuje `stripe.subscriptions.update(provider_subscription_id,
   { cancel_at_period_end: true })`;
3. RPC transakcyjnie ustawia `auto_renew=false`, `canceled_at=now()`,
   status `canceled` (lub zachowuje status do momentu końca okresu zgodnie
   z istniejącym modelem; rekomendacja: `canceled`, bo UI ma ten stan);
4. zwraca migawkę subskrypcji.

Idempotencja: ponowne anulowanie z już wyłączonym odnowieniem zwraca bieżący
stan bez drugiego błędnego wywołania Stripe. Błąd Stripe nie zmienia bazy.

### `POST /billing/subscription/resume`

JWT, status `canceled`, `auto_renew=false`, okres jeszcze trwa i nie jest
`past_due`. Wywołać `stripe.subscriptions.update(...,
{ cancel_at_period_end: false })`, a następnie RPC ustawić
`auto_renew=true`, wyczyścić `canceled_at`, zachować okres i status `active`.
Ponowienie jest idempotentne. Po końcu okresu zwrócić `409` i nie tworzyć
nowej płatności.

### `POST /billing/subscription/customer-portal`

JWT, płatna subskrypcja w statusie `active`, `canceled` lub `past_due`.
Utworzyć Stripe Billing Portal Session dla klienta, z `return_url =
APP_BASE_URL/settings`, konfiguracją ograniczającą portal do aktualizacji
metody płatności; zwrócić `200 { url }`. Jeśli konfiguracja Stripe nie pozwala
na zmianę BLIK, użyć ustalonego flow Stripe dla BLIK, nadal pod tym samym
przyciskiem. Nie udostępniać w portalu anulowania, wznowienia ani zmiany planu.

### `POST /payments-webhook`

Zachować podpis, idempotencję i `payment_webhook_events`. Dodać:

- `invoice.payment_failed`: rozpoznać subskrypcję, RPC ustawić `past_due`
  i zachować Premium; wysłać jeden mail Resend z CTA `/settings`;
- `customer.subscription.updated`: synchronizować status, `auto_renew`,
  `canceled_at` i okres, z ochroną przed przywróceniem odnowienia po lokalnym
  anulowaniu;
- `customer.subscription.deleted`: ustawić `expired` po faktycznym końcu,
  zakończyć rolę `user`, synchronizować kredyty `keep` i wysłać idempotentny
  winback z CTA `/pricing` lub `/checkout`;
- `invoice.paid` dla `subscription_cycle`: rozszerzyć istniejące RPC tak,
  aby działało dla aktywnego auto-renew oraz skutecznego retry `past_due`;
  po wygaśnięciu nie przywracać Premium.

Wszystkie przejścia i deduplikację maili wykonać transakcyjnie przez nowe lub
rozszerzone RPC. Błąd Resend logować i nie wycofywać zmiany statusu/roli.

### Job `billing_expire_subscriptions`

Rozszerzyć RPC i serwis o:

- `canceled` po `current_period_end` bez grace period;
- `past_due` po `current_period_end + grace_days`;
- zakończenie subskrypcji Stripe przed lokalnym `expired` dla `past_due`;
- `app_role=user`, synchronizację kredytów `keep`;
- winback tylko dla `past_due`, z idempotencją.

Webhook pozostaje ścieżką główną, job jest siatką bezpieczeństwa.

## Migracja, RPC, RLS i błędy

Migracja doda/zmieni RPC dla anulowania, wznowienia, synchronizacji zdarzeń,
wygaśnięcia i znaczników wysłanych maili; ewentualnie doda kolumny
`payment_method_type`, `grace_period_end` nie są przechowywane, lecz wynikają
z danych. Zachować RLS: użytkownik tylko SELECT własnej subskrypcji i płatności,
brak bezpośrednich zapisów. Każda funkcja `SECURITY DEFINER` musi mieć
`revoke all ... from public, anon, authenticated` oraz jawny `grant` wyłącznie
dla `service_role`; migracja ma sprawdzić przywileje.

Używane kody: `200`, `204` dla OPTIONS, `400 VALIDATION_ERROR`,
`401 UNAUTHORIZED`, `403 FORBIDDEN_ROLE/FORBIDDEN_SUBSCRIPTION`,
`404 SUBSCRIPTION_NOT_FOUND`, `409 INVALID_SUBSCRIPTION_STATE`,
`502 PAYMENT_PROVIDER_ERROR`, `500 INTERNAL_ERROR`. Nie ujawniać ID Stripe.

## Testy `deno test`

Pokryć scenariusze GWT: **1–4, 5–13** (odczyt, uprawnienia, cancel/resume,
portal, webhooki, retry, grace, role, JWT i odporność maili), w tym
idempotencję operacji i webhooków, brak dostępu admina/manual Premium,
kartę i BLIK, cudzą subskrypcję, błędy Stripe/Resend oraz job dla `canceled`
i `past_due`. Zaktualizować testy routera, kontraktów, RPC i mapowania Stripe.

Weryfikacja: `deno test` dla zmienionych funkcji, `npm run lint`,
`npm run build`; bez testów Playwright.

## Czynności ręczne

1. W Stripe skonfigurować Customer Portal i konfigurację ograniczoną do
   aktualizacji metody; potwierdzić obsługę karty i BLIK.
2. Dodać/zweryfikować webhooki `invoice.payment_failed`,
   `customer.subscription.updated`, `customer.subscription.deleted` oraz
   `invoice.paid`.
3. Ustawić Supabase Secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
   `APP_BASE_URL`, `BILLING_EXPIRY_GRACE_DAYS`, `RESEND_API_KEY`,
   `EMAIL_FROM`; skonfigurować domenę nadawcy Resend.
4. Zastosować migrację produkcyjną i zweryfikować RPC, RLS oraz job
   `billing-expire-subscriptions` w `pg_cron`.
5. Wyłączyć dublujące maile o nieudanej płatności po stronie Stripe.
6. Zaktualizować FAQ `/pricing` i sekcję 4 `/legal/subscription`, a następnie
   wykonać ręczny scenariusz testowy w Stripe dla anulowania, wznowienia,
   błędnej płatności i końca grace period.

## Założenia

- BLIK pozostaje subskrypcją Stripe, zgodnie z aktualnym `checkout.service.ts`
  i `resolvePurchase`; dzięki temu cancel/resume używa tej samej ścieżki.
- `canceled` oznacza wyłączone odnowienie, ale dostęp trwa do
  `current_period_end`; `expired` jest ustawiane dopiero po końcu dostępu.
- Grace period jest konfigurowalny przez `BILLING_EXPIRY_GRACE_DAYS`, domyślnie
  3 dni, i dotyczy wyłącznie `past_due`.
- Jedno zdarzenie `past_due` wysyła jeden mail; winback tylko przy wygaśnięciu
  z powodu zaległości.
- Konfiguracja Stripe/Resend jest operacyjna i nie zmienia kontraktu aplikacji.
