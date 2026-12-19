import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import type { Stripe } from '../_shared/billing/stripe-client.ts';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { processStripeEvent } from './payments-webhook.service.ts';

const unusedStripe = {} as Stripe;
const unusedClient = {} as TypedSupabaseClient;

Deno.test('payments webhook service: ignoruje nieobsługiwane zdarzenie', async () => {
    const result = await processStripeEvent({
        event: {
            type: 'customer.updated',
            data: { object: {} },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client: unusedClient,
    });

    assertEquals(result, 'ignored');
});

Deno.test('payments webhook service: ignoruje wygaśniętą sesję', async () => {
    const result = await processStripeEvent({
        event: {
            type: 'checkout.session.expired',
            data: { object: { id: 'cs_expired' } },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client: unusedClient,
    });

    assertEquals(result, 'ignored');
});

Deno.test('payments webhook service: uzupełnia dokument pierwszej faktury', async () => {
    let calledFunction = '';
    const client = {
        rpc: (functionName: string) => {
            calledFunction = functionName;
            return Promise.resolve({ data: 1, error: null });
        },
    } as unknown as TypedSupabaseClient;
    const result = await processStripeEvent({
        event: {
            type: 'invoice.paid',
            data: {
                object: {
                    id: 'in_1',
                    billing_reason: 'subscription_create',
                    number: 'PYCH-1',
                    hosted_invoice_url: 'https://invoice.example/1',
                    invoice_pdf: 'https://invoice.example/1.pdf',
                },
            },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client,
    });

    assertEquals(result, 'processed');
    assertEquals(calledFunction, 'billing_attach_invoice_document');
});

Deno.test('payments webhook service: dołącza fakturę bez numeru i adresów dokumentu', async () => {
    let calledFunction = '';
    let calledArgs: Record<string, unknown> | undefined;
    const client = {
        rpc: (functionName: string, args: Record<string, unknown>) => {
            calledFunction = functionName;
            calledArgs = args;
            return Promise.resolve({ data: 1, error: null });
        },
    } as unknown as TypedSupabaseClient;
    const result = await processStripeEvent({
        event: {
            type: 'invoice.paid',
            data: {
                object: {
                    id: 'in_missing_document',
                    billing_reason: 'subscription_update',
                },
            },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client,
    });

    assertEquals(result, 'processed');
    assertEquals(calledFunction, 'billing_attach_invoice_document');
    assertEquals(calledArgs?.p_number, null);
    assertEquals(calledArgs?.p_url, null);
    assertEquals(calledArgs?.p_pdf_url, null);
});

Deno.test('payments webhook service: invoice.payment_failed oznacza zaległość przez RPC', async () => {
    let calledFunction = '';
    const client = {
        rpc: (functionName: string) => {
            calledFunction = functionName;
            return Promise.resolve({
                data: { user_id: '5fb3646f-8980-4afb-aeb1-8a4e5fa58212', email_required: false },
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient;
    const result = await processStripeEvent({
        event: {
            type: 'invoice.payment_failed',
            data: { object: { id: 'in_failed', subscription: 'sub_1' } },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client,
    });

    assertEquals(result, 'processed');
    assertEquals(calledFunction, 'billing_mark_invoice_payment_failed');
});

Deno.test('payments webhook service: invoice cycle przekazuje wynik expired bez reaktywacji', async () => {
    let calledFunction = '';
    const client = {
        rpc: (functionName: string) => {
            calledFunction = functionName;
            return Promise.resolve({
                data: {
                    result: 'ignored_expired',
                    role_changed: false,
                    user_id: '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                },
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient;
    const stripe = {
        subscriptions: {
            retrieve: () => Promise.resolve({
                id: 'sub_expired',
                current_period_start: 1_798_000_000,
                current_period_end: 1_801_000_000,
            }),
        },
    } as unknown as Stripe;
    const result = await processStripeEvent({
        event: {
            type: 'invoice.paid',
            data: {
                object: {
                    id: 'in_expired',
                    subscription: 'sub_expired',
                    billing_reason: 'subscription_cycle',
                    amount_paid: 16900,
                    currency: 'pln',
                    created: 1_798_000_000,
                    status_transitions: { paid_at: 1_798_000_000 },
                },
            },
        } as unknown as Stripe.Event,
        stripe,
        client,
    });

    assertEquals(result, 'processed');
    assertEquals(calledFunction, 'billing_renew_subscription');
});

Deno.test('payments webhook service: synchronizuje anulowanie subskrypcji z ochroną RPC', async () => {
    let calledFunction = '';
    const client = {
        rpc: (functionName: string) => {
            calledFunction = functionName;
            return Promise.resolve({ data: { user_id: 'user-1' }, error: null });
        },
    } as unknown as TypedSupabaseClient;
    const result = await processStripeEvent({
        event: {
            type: 'customer.subscription.updated',
            data: {
                object: {
                    id: 'sub_1',
                    status: 'canceled',
                    cancel_at_period_end: true,
                    current_period_start: 1_798_000_000,
                    current_period_end: 1_801_000_000,
                    canceled_at: 1_799_000_000,
                },
            },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client,
    });

    assertEquals(result, 'processed');
    assertEquals(calledFunction, 'billing_sync_subscription');
});

Deno.test('payments webhook service: deleted degraduje rolę i uruchamia winback', async () => {
    let calledFunction = '';
    const client = {
        rpc: (functionName: string) => {
            calledFunction = functionName;
            return Promise.resolve({
                data: {
                    user_id: '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                    email_required: true,
                },
                error: null,
            });
        },
        auth: {
            admin: {
                getUserById: () => Promise.resolve({
                    data: { user: { email: 'jan@example.com' } },
                    error: null,
                }),
            },
        },
        from: (table: string) => {
            if (table === 'profiles') {
                const query = {
                    eq: () => query,
                    single: () => Promise.resolve({ data: { username: 'jan' }, error: null }),
                };
                return { select: () => query };
            }
            const query = {
                eq: () => query,
                maybeSingle: () => Promise.resolve({
                    data: { draft_credits_used: 1, image_credits_used: 0 },
                    error: null,
                }),
            };
            return {
                select: () => query,
                upsert: () => Promise.resolve({ error: null }),
            };
        },
    } as unknown as TypedSupabaseClient;

    const result = await processStripeEvent({
        event: {
            type: 'customer.subscription.deleted',
            data: { object: { id: 'sub_deleted' } },
        } as unknown as Stripe.Event,
        stripe: unusedStripe,
        client,
    });

    assertEquals(result, 'processed');
    assertEquals(calledFunction, 'billing_mark_subscription_deleted');
});
