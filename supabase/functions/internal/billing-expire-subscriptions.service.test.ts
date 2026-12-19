import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import { assertRejects } from 'https://deno.land/std@0.224.0/assert/assert_rejects.ts';
import type { SyncAiCreditsForRoleParams } from '../_shared/ai-credits-sync.ts';
import type { Stripe } from '../_shared/billing/stripe-client.ts';
import { ApplicationError } from '../_shared/errors.ts';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { parseBillingExpiryGraceDays } from './billing-expire-subscriptions.handlers.ts';
import { runBillingExpiry } from './billing-expire-subscriptions.service.ts';

function createExpiryClient(params: {
    userIds?: string[];
    candidates?: Array<{
        user_id: string;
        status: 'active' | 'past_due';
        provider_subscription_id: string | null;
        current_period_end: string;
    }>;
    expiredRows?: Array<{
        user_id: string;
        was_past_due: boolean;
        winback_email_required: boolean;
    }>;
    error?: { code: string; message: string } | null;
}): TypedSupabaseClient {
    return {
        rpc: (_name: string, args: Record<string, unknown>) => Promise.resolve({
            data: params.expiredRows ?? (params.userIds ?? []).map((user_id) => ({
                user_id,
                was_past_due: false,
                winback_email_required: false,
            })),
            error: params.error ?? null,
        }),
        from: () => ({
            select: () => ({
                in: () => Promise.resolve({
                    data: params.candidates ?? [],
                    error: null,
                }),
            }),
        }),
    } as unknown as TypedSupabaseClient;
}

Deno.test('parseBillingExpiryGraceDays: akceptuje zero i używa wartości domyślnej', () => {
    assertEquals(parseBillingExpiryGraceDays('0'), 0);
    assertEquals(parseBillingExpiryGraceDays('7'), 7);
    assertEquals(parseBillingExpiryGraceDays('-1'), 3);
    assertEquals(parseBillingExpiryGraceDays('abc'), 3);
    assertEquals(parseBillingExpiryGraceDays(undefined), 3);
});

Deno.test('runBillingExpiry: obsługuje brak wygasłych subskrypcji', async () => {
    const result = await runBillingExpiry({
        graceDays: 3,
        supabaseAdmin: createExpiryClient({}),
        syncCredits: () => Promise.resolve(),
    });

    assertEquals(result.expired_count, 0);
    assertEquals(result.credits_synced, 0);
    assertEquals(result.credits_failed, 0);
});

Deno.test('runBillingExpiry: synchronizuje kredyty wszystkich użytkowników', async () => {
    const syncedUsers: string[] = [];
    const result = await runBillingExpiry({
        graceDays: 3,
        supabaseAdmin: createExpiryClient({
            userIds: [
                '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                '722f7cc3-f5f0-47bc-bd75-994821480add',
            ],
        }),
        syncCredits: (params: SyncAiCreditsForRoleParams) => {
            syncedUsers.push(params.userId);
            assertEquals(params.usageMode, 'keep');
            return Promise.resolve();
        },
    });

    assertEquals(result.expired_count, 2);
    assertEquals(result.credits_synced, 2);
    assertEquals(syncedUsers.length, 2);
});

Deno.test('runBillingExpiry: błąd synchronizacji jednego użytkownika nie przerywa pętli', async () => {
    let calls = 0;
    const result = await runBillingExpiry({
        graceDays: 3,
        supabaseAdmin: createExpiryClient({
            userIds: [
                '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                '722f7cc3-f5f0-47bc-bd75-994821480add',
            ],
        }),
        syncCredits: () => {
            calls += 1;
            if (calls === 1) {
                return Promise.reject(new Error('sync failed'));
            }
            return Promise.resolve();
        },
    });

    assertEquals(result.credits_synced, 1);
    assertEquals(result.credits_failed, 1);
    assertEquals(calls, 2);
});

Deno.test('runBillingExpiry: błąd RPC mapuje na INTERNAL_ERROR', async () => {
    const error = await assertRejects(
        () => runBillingExpiry({
            graceDays: 3,
            supabaseAdmin: createExpiryClient({
                error: { code: 'XX000', message: 'database unavailable' },
            }),
        }),
        ApplicationError,
    );

    assertEquals(error.code, 'INTERNAL_ERROR');
});

Deno.test('runBillingExpiry: kończy active i past_due w Stripe przed RPC', async () => {
    const canceled: string[] = [];
    const stripe = {
        subscriptions: {
            cancel: (id: string) => {
                canceled.push(id);
                return Promise.resolve({});
            },
        },
    } as unknown as Stripe;
    const result = await runBillingExpiry({
        graceDays: 3,
        supabaseAdmin: createExpiryClient({
            userIds: [
                '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                '722f7cc3-f5f0-47bc-bd75-994821480add',
            ],
            candidates: [
                {
                    user_id: '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                    status: 'active',
                    provider_subscription_id: 'sub_active',
                    current_period_end: '2020-01-01T00:00:00.000Z',
                },
                {
                    user_id: '722f7cc3-f5f0-47bc-bd75-994821480add',
                    status: 'past_due',
                    provider_subscription_id: 'sub_past_due',
                    current_period_end: '2020-01-01T00:00:00.000Z',
                },
            ],
        }),
        stripe,
        syncCredits: () => Promise.resolve(),
    });

    assertEquals(canceled, ['sub_active', 'sub_past_due']);
    assertEquals(result.expired_count, 2);
});

Deno.test('runBillingExpiry: obsługuje canceled, past_due i idempotentny winback', async () => {
    const syncedUsers: string[] = [];
    const result = await runBillingExpiry({
        graceDays: 3,
        supabaseAdmin: createExpiryClient({
            expiredRows: [
                {
                    user_id: '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                    was_past_due: false,
                    winback_email_required: false,
                },
                {
                    user_id: '722f7cc3-f5f0-47bc-bd75-994821480add',
                    was_past_due: true,
                    winback_email_required: true,
                },
            ],
        }),
        syncCredits: ({ userId }: SyncAiCreditsForRoleParams) => {
            syncedUsers.push(userId);
            return Promise.resolve();
        },
    });

    assertEquals(result.expired_count, 2);
    assertEquals(syncedUsers.length, 2);
});
