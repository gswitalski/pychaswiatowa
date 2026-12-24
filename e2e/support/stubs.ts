import type { BrowserContext, Page, Route } from '@playwright/test';

/**
 * Stuby usług zewnętrznych (AI, Stripe, Google OAuth, e-mail).
 *
 * Zasada: testy E2E nigdy nie wywołują płatnych ani zewnętrznych usług.
 * Fixture `context` instaluje strażnika (`installExternalGuard`), który blokuje takie
 * wywołania i oblewa test, jeśli nie zostały jawnie zastubowane. Stub zarejestrowany
 * w teście na `page` ma pierwszeństwo przed strażnikiem zarejestrowanym na `context`.
 */

export interface ExternalCallViolation {
    method: string;
    url: string;
}

/** Wywołania Edge Functions, które kończą się u zewnętrznego dostawcy. */
const GUARDED_FUNCTION_ROUTES: { methods: string[]; pattern: RegExp }[] = [
    { methods: ['POST', 'PUT'], pattern: /\/functions\/v1\/ai\// },
    { methods: ['POST'], pattern: /\/functions\/v1\/checkout\/sessions/ },
    { methods: ['POST'], pattern: /\/functions\/v1\/billing\/subscription\// },
];

/** Hosty, do których przeglądarka nie może nigdy przejść w teście. */
const GUARDED_HOSTS = /^https:\/\/(checkout|billing)\.stripe\.com\/|^https:\/\/accounts\.google\.com\//;

/** Przekierowanie OAuth z lokalnego Supabase do Google. */
const OAUTH_AUTHORIZE = /\/auth\/v1\/authorize\?.*provider=google/;

/**
 * Skrypty stron trzecich, które nie należą do testowanej logiki i przeszkadzają:
 * baner zgód (Clickio) przykrywa stronę i przechwytuje kliknięcia, a analityka (GTM/GA)
 * wysyłałaby zdarzenia z testów. Blokujemy je po cichu (to nie jest naruszenie).
 */
const THIRD_PARTY_NOISE = /clickiocmp\.com|googletagmanager\.com|google-analytics\.com|doubleclick\.net/;

export async function installExternalGuard(
    context: BrowserContext,
    violations: ExternalCallViolation[],
): Promise<void> {
    await context.route(
        (url) => THIRD_PARTY_NOISE.test(url.href),
        (route) => route.abort('blockedbyclient'),
    );

    await context
        .route(
            (url) =>
                GUARDED_HOSTS.test(url.href) ||
                OAUTH_AUTHORIZE.test(url.href) ||
                GUARDED_FUNCTION_ROUTES.some((rule) => rule.pattern.test(url.href)),
            async (route: Route) => {
                const request = route.request();
                const url = request.url();
                const method = request.method();

                const guardedFunction = GUARDED_FUNCTION_ROUTES.some(
                    (rule) => rule.pattern.test(url) && rule.methods.includes(method),
                );
                const guardedExternal = GUARDED_HOSTS.test(url) || OAUTH_AUTHORIZE.test(url);

                // Odczyty i preflight (OPTIONS/GET) tych samych tras nie wychodzą na zewnątrz.
                if (!guardedFunction && !guardedExternal) {
                    await route.fallback();
                    return;
                }

                violations.push({ method, url });
                await route.abort('blockedbyclient');
            },
        );
}

export function describeViolations(violations: ExternalCallViolation[]): string {
    const lines = violations.map((violation) => `  ${violation.method} ${violation.url}`);
    return [
        'Niezastubowane wywołanie usługi zewnętrznej w teście E2E:',
        ...lines,
        'Dodaj stub (np. stubFunction / stubStripeRedirect) przed akcją, która je wywołuje.',
    ].join('\n');
}

/** Strażnik blokuje GA i Clickio; czytamy tylko lokalną kolejkę gtag z index.html. */
export async function analyticsEvents(page: Page, name: string): Promise<unknown[]> {
    return page.evaluate((eventName) => {
        const dataLayer: ArrayLike<unknown>[] = Reflect.get(window, 'dataLayer') ?? [];
        return dataLayer
            .filter((entry) => entry[0] === 'event' && entry[1] === eventName)
            .map((entry) => entry[2]);
    }, name);
}

/** Symuluje niedostępność pomiaru po odmowie zgody w bieżącym dokumencie. */
export async function disableAnalytics(page: Page): Promise<void> {
    await page.evaluate(() => Reflect.set(window, 'gtag', undefined));
}

/** Liczy próby dźwięku i wibracji końca timera; `unlockTimerAudio` jest wyciszony i pomijany. */
export async function stubTimerSignals(page: Page) {
    await page.addInitScript(() => {
        const events: string[] = [];
        Reflect.set(window, 'timerSignalEvents', events);
        class StubAudio {
            muted = false;
            constructor(public src = '') {}
            play() {
                if (!this.muted) events.push('sound');
                return Promise.resolve();
            }
            pause() {}
        }
        Object.defineProperty(window, 'Audio', { configurable: true, value: StubAudio });
        Object.defineProperty(navigator, 'vibrate', {
            configurable: true,
            value: () => {
                events.push('vibrate');
                return true;
            },
        });
    });

    return {
        events: () => page.evaluate<string[]>(() => Reflect.get(window, 'timerSignalEvents') ?? []),
        setVisibility: (state: DocumentVisibilityState) => page.evaluate((visibility) => {
            Object.defineProperties(document, {
                visibilityState: { configurable: true, value: visibility },
                hidden: { configurable: true, value: visibility === 'hidden' },
            });
            document.dispatchEvent(new Event('visibilitychange'));
        }, state),
    };
}

/** Dziennik żądań i zwolnień dotyczy jednego dokumentu, również po odświeżeniu. */
export async function stubScreenWakeLock(
    page: Page,
    ...responses: ('granted' | 'denied' | 'unsupported')[]
) {
    await page.addInitScript((answers) => {
        const events: string[] = [];
        Reflect.set(window, 'wakeLockEvents', events);
        if (answers[0] === 'unsupported') {
            Object.defineProperty(navigator, 'wakeLock', { value: undefined });
            return;
        }

        async function request(type: string) {
            events.push(type);
            if ((answers.length > 1 ? answers.shift() : answers[0]) === 'denied') {
                throw new DOMException('Wake Lock denied', 'NotAllowedError');
            }
            const sentinel = Object.assign(new EventTarget(), {
                type,
                released: false,
                async release() {
                    if (sentinel.released) return;
                    sentinel.released = true;
                    events.push('release');
                    document.removeEventListener('visibilitychange', onVisibility);
                    sentinel.dispatchEvent(new Event('release'));
                },
            });
            function onVisibility() {
                if (document.hidden) void sentinel.release();
            }
            document.addEventListener('visibilitychange', onVisibility);
            return sentinel;
        }
        Object.defineProperty(navigator, 'wakeLock', { value: { request } });
    }, responses);

    return {
        events: () => page.evaluate<string[]>(() => Reflect.get(window, 'wakeLockEvents')),
        setVisibility: (state: DocumentVisibilityState) => page.evaluate((visibility) => {
            Object.defineProperties(document, {
                visibilityState: { configurable: true, value: visibility },
                hidden: { configurable: true, value: visibility === 'hidden' },
            });
            document.dispatchEvent(new Event('visibilitychange'));
        }, state),
    };
}

export interface StubFunctionOptions {
    /** Metoda HTTP; domyślnie dowolna. */
    method?: string;
    status?: number;
    json?: unknown;
}

/**
 * Podmienia odpowiedź Edge Function (`/functions/v1/{path}`).
 * `path` bez wiodącego ukośnika, np. `ai/recipes/draft`.
 * Zwraca tablicę żądań, które trafiły w stub (do asercji o wywołaniu i treści).
 */
export async function stubFunction(
    page: Page,
    path: string,
    options: StubFunctionOptions = {},
): Promise<{ requests: { method: string; body: unknown }[] }> {
    const calls: { method: string; body: unknown }[] = [];
    const { method, status = 200, json = {} } = options;

    await page.route(`**/functions/v1/${path}**`, async (route) => {
        const request = route.request();
        if (method && request.method() !== method) {
            await route.fallback();
            return;
        }
        if (request.method() === 'OPTIONS') {
            await route.fallback();
            return;
        }
        calls.push({ method: request.method(), body: request.postDataJSON?.() ?? null });
        await route.fulfill({
            status,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify(json),
        });
    });

    return { requests: calls };
}

/**
 * Stub sesji płatności Stripe: funkcja zwraca dozwolony adres operatora, ale
 * przejście do hosta Stripe jest przekierowane z powrotem do lokalnej aplikacji.
 * Test sprawdza więc rzeczywisty redirect bez otwierania zewnętrznego checkoutu.
 */
export async function stubStripeCheckout(
    page: Page,
    redirectPath = '/checkout/success',
): Promise<{ requests: { method: string; body: unknown }[] }> {
    const base = new URL(page.url() === 'about:blank' ? 'http://localhost:4200' : page.url());
    await page.route('https://checkout.stripe.com/**', async (route) => {
        await route.fulfill({
            status: 302,
            headers: {
                location: new URL(redirectPath, base.origin).toString(),
            },
        });
    });

    return stubFunction(page, 'checkout/sessions', {
        method: 'POST',
        json: {
            checkout_url: 'https://checkout.stripe.com/c/pay/cs_test_e2e_stub',
            session_id: 'cs_test_e2e_stub',
            expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        },
    });
}

/** Stub portalu klienta Stripe (`billing/subscription/customer-portal`). */
export async function stubStripePortal(
    page: Page,
    redirectPath = '/settings',
): Promise<{ requests: { method: string; body: unknown }[] }> {
    const base = new URL(page.url() === 'about:blank' ? 'http://localhost:4200' : page.url());
    return stubFunction(page, 'billing/subscription/customer-portal', {
        method: 'POST',
        json: { url: new URL(redirectPath, base.origin).toString() },
    });
}

/**
 * Stub rozpoczęcia logowania Google: przekierowanie od razu na adres powrotny
 * z kodem błędu OAuth (ścieżka „anulowanie/błąd” z PRD). Dla ścieżki sukcesu użyj
 * konta z hasłem — nie symulujemy tokenów Google.
 */
export async function stubGoogleOAuthCancel(
    page: Page,
    errorCode: 'access_denied' | 'oauth_error' = 'access_denied',
): Promise<void> {
    await page.route(OAUTH_AUTHORIZE, async (route) => {
        const target = new URL('/login', page.url() === 'about:blank' ? 'http://localhost:4200' : page.url());
        target.searchParams.set('error', errorCode);
        await route.fulfill({ status: 302, headers: { location: target.toString() } });
    });
}
