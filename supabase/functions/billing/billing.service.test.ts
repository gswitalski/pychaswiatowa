import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import { assertRejects } from 'https://deno.land/std@0.224.0/assert/assert_rejects.ts';
import { ApplicationError } from '../_shared/errors.ts';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import {
    cancelSubscription,
    createCustomerPortalSession,
    getBillingPayments,
    resumeSubscription,
} from './billing.service.ts';
import { GetBillingPaymentsQuerySchema } from './billing.types.ts';

const USER_ID = '5fb3646f-8980-4afb-aeb1-8a4e5fa58212';

function createBillingClient(params: {
    data?: Record<string, unknown>[];
    error?: { code: string; message: string } | null;
}): {
    client: TypedSupabaseClient;
    getUserFilter: () => string | null;
    getLimit: () => number | null;
} {
    let userFilter: string | null = null;
    let appliedLimit: number | null = null;
    const query = {
        eq: (_column: string, value: string) => {
            userFilter = value;
            return query;
        },
        order: () => query,
        limit: (value: number) => {
            appliedLimit = value;
            return Promise.resolve({
                data: params.data ?? [],
                error: params.error ?? null,
            });
        },
    };

    return {
        client: {
            from: () => ({
                select: () => query,
            }),
        } as unknown as TypedSupabaseClient,
        getUserFilter: () => userFilter,
        getLimit: () => appliedLimit,
    };
}

Deno.test('billing service: filtruje właściciela, limituje i mapuje DTO', async () => {
    const fake = createBillingClient({
        data: [{
            id: 12,
            plan_id: 'premium_yearly',
            payment_method_type: 'card',
            amount_gross: 16900,
            currency: 'PLN',
            status: 'paid',
            paid_at: '2026-09-30T19:41:12.000Z',
            document_number: 'PYCH-12',
            document_url: 'https://invoice.example/12',
            document_pdf_url: null,
        }],
    });

    const result = await getBillingPayments({
        client: fake.client,
        userId: USER_ID,
        limit: 20,
    });

    assertEquals(result.length, 1);
    assertEquals(result[0].currency, 'PLN');
    assertEquals(fake.getUserFilter(), USER_ID);
    assertEquals(fake.getLimit(), 20);
});

Deno.test('billing service: błąd bazy mapuje na INTERNAL_ERROR', async () => {
    const fake = createBillingClient({
        error: { code: 'XX000', message: 'database unavailable' },
    });
    const error = await assertRejects(
        () => getBillingPayments({
            client: fake.client,
            userId: USER_ID,
            limit: 20,
        }),
        ApplicationError,
    );

    assertEquals(error.code, 'INTERNAL_ERROR');
});

Deno.test('billing query: domyślny i maksymalny limit', () => {
    assertEquals(GetBillingPaymentsQuerySchema.parse({}).limit, 20);
    assertEquals(GetBillingPaymentsQuerySchema.parse({ limit: '50' }).limit, 50);
});

for (const limit of ['0', '51', 'abc']) {
    Deno.test(`billing query: odrzuca limit ${limit}`, () => {
        assertEquals(GetBillingPaymentsQuerySchema.safeParse({ limit }).success, false);
    });
}

function createSubscriptionClient(subscription: Record<string, unknown> | null): TypedSupabaseClient {
    const query = {
        eq: () => query,
        maybeSingle: () => Promise.resolve({ data: subscription, error: null }),
    };
    return {
        from: () => ({
            select: () => query,
        }),
    } as unknown as TypedSupabaseClient;
}

Deno.test('billing service: cancel odrzuca past_due przed Stripe', async () => {
    const error = await assertRejects(
        () => cancelSubscription({
            client: createSubscriptionClient({
                status: 'past_due',
                plan_id: 'premium_monthly',
                payment_method_type: 'card',
                current_period_start: '2026-01-01T00:00:00.000Z',
                current_period_end: '2027-01-01T00:00:00.000Z',
                auto_renew: true,
                canceled_at: null,
            }),
            userId: USER_ID,
        }),
        ApplicationError,
    );
    assertEquals(error.code, 'INVALID_SUBSCRIPTION_STATE');
});

Deno.test('billing service: resume odrzuca zakończony okres', async () => {
    const error = await assertRejects(
        () => resumeSubscription({
            client: createSubscriptionClient({
                status: 'canceled',
                plan_id: 'premium_monthly',
                payment_method_type: 'blik',
                current_period_start: '2025-01-01T00:00:00.000Z',
                current_period_end: '2025-02-01T00:00:00.000Z',
                auto_renew: false,
                canceled_at: '2025-01-01T00:00:00.000Z',
            }),
            userId: USER_ID,
        }),
        ApplicationError,
    );
    assertEquals(error.code, 'INVALID_SUBSCRIPTION_STATE');
});

Deno.test('billing service: portal odrzuca wygasłą subskrypcję', async () => {
    const error = await assertRejects(
        () => createCustomerPortalSession({
            client: createSubscriptionClient({
                status: 'expired',
                plan_id: 'premium_yearly',
                payment_method_type: 'card',
                current_period_start: '2025-01-01T00:00:00.000Z',
                current_period_end: '2025-02-01T00:00:00.000Z',
                auto_renew: false,
                canceled_at: null,
            }),
            userId: USER_ID,
        }),
        ApplicationError,
    );
    assertEquals(error.code, 'FORBIDDEN_SUBSCRIPTION');
});

Deno.test('billing service: portal dopuszcza kartę i BLIK na subskrypcji', async () => {
    const previousBaseUrl = Deno.env.get('APP_BASE_URL');
    Deno.env.set('APP_BASE_URL', 'https://pychaswiatowa.pl');
    let updatedSubscriptionId = '';
    let updatedMethods: string[] | undefined;
    let portalLocale: string | undefined;
    const adminClient = {
        from: (table: string) => {
            const query = {
                eq: () => query,
                maybeSingle: () => Promise.resolve({
                    data: { provider_customer_id: 'cus_test' },
                    error: null,
                }),
                single: () => Promise.resolve({
                    data: { provider_subscription_id: 'sub_test' },
                    error: null,
                }),
            };
            return {
                select: () => query,
                table,
            };
        },
    } as unknown as TypedSupabaseClient;
    const stripe = {
        subscriptions: {
            update: (subscriptionId: string, payload: {
                payment_settings?: { payment_method_types?: string[] };
            }) => {
                updatedSubscriptionId = subscriptionId;
                updatedMethods = payload.payment_settings?.payment_method_types;
                return Promise.resolve({});
            },
        },
        billingPortal: {
            sessions: {
                create: (payload: { locale?: string }) => {
                    portalLocale = payload.locale;
                    return Promise.resolve({ url: 'https://billing.example/session' });
                },
            },
        },
    };

    try {
        const result = await createCustomerPortalSession({
            client: createSubscriptionClient({
                status: 'active',
                plan_id: 'premium_monthly',
                payment_method_type: 'card',
                current_period_start: '2026-01-01T00:00:00.000Z',
                current_period_end: '2027-01-01T00:00:00.000Z',
                auto_renew: true,
                canceled_at: null,
            }),
            userId: USER_ID,
            adminClient,
            stripe: stripe as never,
        });

        assertEquals(updatedSubscriptionId, 'sub_test');
        assertEquals(updatedMethods, ['card', 'blik']);
        assertEquals(portalLocale, 'pl');
        assertEquals(result.url, 'https://billing.example/session');
    } finally {
        if (previousBaseUrl === undefined) {
            Deno.env.delete('APP_BASE_URL');
        } else {
            Deno.env.set('APP_BASE_URL', previousBaseUrl);
        }
    }
});
