# Stripe na produkcji — wskazówki dla agenta

> **Dla kogo:** agent prowadzący konfigurację płatności live na produkcji,
> analogicznie do sandboxu na stagingu (14.12.2026).
> **Nie jest** instrukcją dla stagingu. Staging jest już skonfigurowany.
> **Gdy ten plik kłóci się** z `premium-users-payments-launch-plan.md`,
> `PS-66-checkout-payments-deployment-plan.md` albo z krokiem 9 w
> `staging-environment.md`, ważniejszy jest ten plik i aktualny kod na
> `develop` (commit `7e52746` i późniejsze).

Cel: pierwsza prawdziwa płatność na `https://pychaswiatowa.pl` kartą albo
Płatnościami Powtarzalnymi BLIK. Klucze, ceny i webhook są **live**. Identyfikatory
ze sandboxu stagingu nie działają na produkcji.

## Zasady, które na stagingu oszczędziły błędy

- Sekretów nie wklejaj w czacie. Proś użytkownika, żeby wstawił je w Stripe,
  w GitHub albo w `supabase secrets set` u siebie. Potem sprawdzaj tylko nazwy
  (`gh api`), nigdy wartości.
- Jeden krok ręczny na raz. Nie zakładaj, że kliknięcie w panelu się udało.
- Nie uruchamiaj sam: `supabase secrets set` na projekcie produkcyjnym,
  `supabase functions deploy` produkcji, `git push` na `main`, merge do `main`.
  To robi użytkownik albo agent dopiero po jawnej zgodzie w tym czacie.
- Zanim cokolwiek ustawisz, pokaż użytkownikowi **referencję projektu**
  Supabase, do którego celujesz. Referencja stagingu to
  `eugnqwuxkfujjvfaijtm`. Produkcja jest innym projektem. Pomylenie ich
  wgra klucz live na kopię testową albo odwrotnie.
- Klucz live ma prefiks `rk_live_`. Webhook live ma własny `whsec_`, inny niż
  sandbox. Ceny live to nowe `price_`, inne niż na stagingu. Kwoty muszą być
  takie same: **2400** i **16900** groszy, waluta **PLN**, cena cykliczna,
  podatek w cenie (`tax behavior = inclusive`), jeśli pole jest widoczne.

## Co kod robi dzisiaj

Po commicie `7e52746` checkout sprzedaje **kartę i Płatności Powtarzalne BLIK**
jako subskrypcję na tych samych cenach cyklicznych. Nie ma osobnych cen
jednorazowych. Sekrety `STRIPE_PRICE_*_ONETIME` są zbędne. Stare zdania planu
startu („BLIK zostaw wyłączony”, „ceny ONETIME”) są nieaktualne.

Webhook (`payments-webhook.handlers.ts`) odrzuca zdarzenie, gdy `livemode`
nie zgadza się z prefiksem klucza (`rk_live_` / `sk_live_` = live). Klucz
testowy i endpoint live nie zadziałają razem.

`APP_BASE_URL` i `APP_PUBLIC_URL` to dwie zmienne. Checkout i webhook czytają
`APP_BASE_URL`. Na produkcji ma to być `https://pychaswiatowa.pl` (HTTPS, bez
ukośnika na końcu). Samo `APP_PUBLIC_URL` nie wystarczy.

Wersja regulaminu zapisana przy zakupie to wartość
`SUBSCRIPTION_TERMS_VERSION`. Po zmianie tekstu o BLIK-u (14.12.2026) na
stagingu jest `subscription-terms-pl-v2`. Na produkcji ustaw **tę samą** wersję
dopiero wtedy, gdy na produkcji jest już plik
`public/assets/legal/subscription-terms.md` z opisem odnowienia BLIK-iem.
Jeśli `main` ma jeszcze zdanie, że BLIK jest jednorazowy, najpierw wjedź
z tym plikiem, potem ustaw `v2`. Nie ustawiaj `v2` przy starym tekście.

Zanim obiecasz BLIK na produkcji, sprawdź:

```powershell
git fetch origin
git log origin/main --oneline -n 20
```

Bez `7e52746` na `main` produkcyjny interfejs nie pokaże BLIK-a, nawet gdy
metoda jest włączona w Stripe. Nie scalaj `develop` do `main` bez wyraźnej
prośby.

## Czego produkcyjny workflow nie zrobi sam

`.github/workflows/main-deploy.yml` (push na `main`) ustawia tylko część
sekretów: `APP_PUBLIC_URL`, klucze AI i progi kredytów. **Nie** ustawia:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_PREMIUM_MONTHLY_RECURRING`
- `STRIPE_PRICE_PREMIUM_YEARLY_RECURRING`
- `APP_BASE_URL`
- `SUBSCRIPTION_TERMS_VERSION`
- `BILLING_EXPIRY_GRACE_DAYS`

Dodanie ich do Environment `staging` albo tylko do sekretów repozytorium
**nie** trafi do funkcji produkcji. Workflow produkcji nie ma
`environment:` i nie czyta sekretów Stripe.

Na stagingu zadziałała inna ścieżka: sekrety w GitHub Environment `staging`,
potem zielony *Deploy to Staging*. Tego wzorca nie kopiuj na produkcję,
dopóki `main-deploy.yml` nie zostanie o to rozszerzony. Dziś sekrety live
ustawia się raz ręcznie na projekcie produkcyjnym. `supabase secrets set`
dopisuje klucze i nie kasuje pozostałych. Kolejne wdrożenie z `main` ich nie
usuwa, o ile krok „Set Edge Function secrets” nadal wymienia tylko klucze AI
i `APP_PUBLIC_URL`.

Wartości:

| Nazwa | Wartość |
|---|---|
| `STRIPE_SECRET_KEY` | `rk_live_…` z konta live, nie ze sandboxu |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` endpointu live |
| `STRIPE_PRICE_PREMIUM_MONTHLY_RECURRING` | `price_…` 24,00 zł / miesiąc |
| `STRIPE_PRICE_PREMIUM_YEARLY_RECURRING` | `price_…` 169,00 zł / rok |
| `APP_BASE_URL` | `https://pychaswiatowa.pl` |
| `SUBSCRIPTION_TERMS_VERSION` | `subscription-terms-pl-v2`, gdy ten tekst jest już opublikowany |
| `BILLING_EXPIRY_GRACE_DAYS` | `3` |

Nie ustawiaj `RESEND_API_KEY`, `EMAIL_FROM` ani `STRIPE_PRICE_*_ONETIME`.

Po `secrets set` funkcje i tak trzeba wdrożyć (albo poczekać na push do
`main`), jeśli jeszcze nie ma `checkout`, `billing` i `payments-webhook`.
Sprawdź `supabase functions list` na **produkcyjnym** projekcie.

## Panel Stripe — gdzie klikać

Stan interfejsu z grudnia 2026. Stare ścieżki „Developers → Webhooks” i
zakładka Webhooks obok API keys **nie istnieją** na stronie kluczy.

1. Zostań na koncie **live** (przełącznik „Switch to live account”). Sandbox
   „Pycha Światowa sandbox” to staging. Ceny i webhook z niego nie obsługują
   produkcji.
2. Klucz: **Shortcuts → API keys → Create secret key**, potem kafelek
   **Custom permissions**. Nie wybieraj „Full access” ani „Full access except
   sensitive operations”. W komunikacie o „unified secret keys” i tak utwórz
   klucz ograniczony. Ma zaczynać się od `rk_live_`. Nie używaj `sk_live_`.
3. Uprawnienia ustawiaj na **konkretnych zasobach**, nie na całej sekcji.
   Sekcji **Billing** nie ustawiaj na Write. Reszta zostaje **None**.

   | Zasób | Poziom |
   |---|---|
   | Customers | Write |
   | Payment Intents | Read |
   | Checkout Sessions (zasób w sekcji Checkout Sessions) | Write |
   | Invoices (w Billing) | Read |
   | Subscriptions (w Billing) | Read |

   Checkout Sessions Write obejmuje odczyt sesji. Osobny Read przy Payment
   Intents, Invoices i Subscriptions jest potrzebny, bo webhook pobiera te
   obiekty przy potwierdzaniu płatności.
4. Webhook: pole **Search** u góry strony (nie „Search by name” na liście
   kluczy) → `Workbench` albo `Webhooks` → **Create new destination**.
   - zdarzenia z własnego konta, nie z connected accounts,
   - format **Snapshot** (nie Thin); handler woła `constructEventAsync`,
   - wersja API `2026-08-26.dahlia`, jeśli jest na liście (tę wersję ma
     `supabase/functions/_shared/billing/stripe-client.ts`),
   - typ celu: **Webhook endpoint**,
   - URL: `https://<PROD_REF>.supabase.co/functions/v1/payments-webhook`,
   - zdarzenia, dokładnie te: `checkout.session.completed`,
     `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`, `checkout.session.expired`,
     `invoice.paid`.
5. Błędy dostarczenia tuż po utworzeniu endpointu są normalne, dopóki funkcja
   nie jest wdrożona i sekret nie jest ustawiony. Nie zakładaj nowego
   endpointu z tego powodu.
6. Ceny: jeden produkt, dwie ceny **cykliczne** (24,00 zł co miesiąc i
   169,00 zł co rok). Na stagingu użytkownik miał już jedną cenę. Sprawdź
   kwotę, walutę i to, że cena jest recurring, zanim zapiszesz `price_`.
   Jednorazowa cena albo inna kwota nie przejdzie webhooka.

BLIK powtarzalny w sandboxie **był już włączony**. Brak płatności BLIK-iem
wynikał z kodu (ukryta metoda, tryb jednorazowy), nie z wyłącznika w Stripe.
Na live i tak wejdź w **Payment methods → BLIK** i włącz płatności oraz
recurring payments. Capability live bywa w weryfikacji albo niedostępne dla
części działalności. Jeśli panel pokaże odmowę albo „contact support”,
zatrzymaj się i przekaż komunikat. Nie obiecuj BLIK-a, dopóki obie możliwości
nie są aktywne. Karta może ruszyć wcześniej.

Na live ustaw też to, czego staging nie wymagał: publiczną nazwę
„PychaŚwiatowa”, support `kontakt@pychaswiatowa.pl`, regulamin
`https://pychaswiatowa.pl/legal/subscription`, politykę prywatności
`https://pychaswiatowa.pl/legal/privacy`, statement descriptor
`PYCHASWIATOWA`, dane sprzedawcy na fakturze i e-maile Stripe o udanej
płatności oraz zwrocie. Metoda płatności na start: karty oraz BLIK
powtarzalny, gdy capability jest aktywne.

## Test, który nie jest kopią stagingu

Na stagingu zadziałały karta `4242 4242 4242 4242` i dowolny kod BLIK
`123456`. **Na live te dane nie są testem.** Płatność schodzi z prawdziwej
karty albo prawdziwego konta bankowego. Smoke test robi użytkownik na własnym
koncie (nie administrator). Oczekiwany ekran: **Witaj w Premium!** Potem
zwrot w Dashboardzie Stripe, jeśli to był tylko test.

Konto z aktywnym Premium nie wejdzie drugi raz w checkout (przekierowanie na
`/pricing`, API `409`). To nie jest awaria sekretów. Drugi test wymaga innego
konta albo świadomego zdjęcia subskrypcji.

Po zmianie `app_role` w bazie stary JWT nadal niesie poprzednią rolę. Trzeba
wylogować się i zalogować ponownie.

## Czego nie rób na produkcji

- Nie uruchamiaj `docs/scripts/staging-reset-premium-user.sql` na płacącym
  kliencie. Skrypt jest do kont testowych na stagingu. Sam SQL i tak nie
  anuluje subskrypcji w Stripe: kolejny `invoice.paid` przywróci Premium.
  Anulowanie live to decyzja użytkownika w Dashboardzie, nie skrypt.
- Nie kopiuj klientów, `price_` ani `whsec_` ze sandboxu.
- Nie rób pustego commita na `staging/baseline`. Ten sposób z kroku 9
  instrukcji stagingu jest nieaktualny. Staging wdraża się z `develop`,
  produkcja z `main`.
- Nie instaluj Stripe CLI tylko po to, żeby czytać docs, jeśli panel
  wystarcza. Na maszynie, na której powstał staging, CLI nie było w `PATH`.
- Nie zmieniaj `main-deploy.yml` przy okazji, chyba że użytkownik prosi
  o przeniesienie sekretów Stripe do GitHuba na wzór stagingu.

## Kolejność w nowym czacie

1. Ustal, czy `origin/main` ma checkout z BLIK-iem (`7e52746`) i czy funkcje
   `checkout`, `billing`, `payments-webhook` są na produkcji.
2. Użytkownik: produkt i dwie ceny live, klucz `rk_live_`, endpoint Snapshot,
   włączenie kart i BLIK-a powtarzalnego, dane firmy i e-maile faktur.
3. Użytkownik: `supabase secrets set` na **produkcyjnym** projekcie (tabela
   wyżej). Agent nie wkleja wartości.
4. Wdrożenie funkcji, jeśli jeszcze ich nie ma, albo świadomy push na `main`,
   gdy użytkownik o niego prosi.
5. Użytkownik: jedna prawdziwa płatność kontem niebędącym administratorem,
   potem decyzja o zwrocie.
6. Dopiero na końcu zapytaj, czy konfiguracja live jest gotowa. Zielone CI
   i własna ocena agenta nie zamykają zadania.
