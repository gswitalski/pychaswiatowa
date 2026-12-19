import { syncAiCreditsForRole } from '../_shared/ai-credits-sync.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { renderSubscriptionWinbackEmail } from '../_shared/email/templates/subscription-winback.ts';
import { sendEmail } from '../_shared/email/send-email.ts';
import { getStripeClient, type Stripe } from '../_shared/billing/stripe-client.ts';
import {
    getSupabaseServiceClient,
    type TypedSupabaseClient,
} from '../_shared/supabase-client.ts';

export interface BillingExpiryResponseDto {
    expired_count: number;
    credits_synced: number;
    credits_failed: number;
    processed_at: string;
}

interface ExpiryCandidate {
    user_id: string;
    status: 'active' | 'past_due';
    provider_subscription_id: string | null;
    current_period_end: string;
}

async function cancelProviderSubscriptionsBeforeExpiry(params: {
    client: TypedSupabaseClient;
    graceDays: number;
    stripe?: Stripe;
}): Promise<string[]> {
    const queryClient = params.client as unknown as {
        from: (table: string) => {
            select: (columns: string) => {
                in: (column: string, values: string[]) => Promise<{
                    data: ExpiryCandidate[] | null;
                    error: { code?: string; message?: string } | null;
                }>;
            };
        };
    };
    const { data, error } = await queryClient.from('subscriptions')
        .select('user_id, status, provider_subscription_id, current_period_end')
        .in('status', ['active', 'past_due']);
    if (error) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch subscription expiry candidates');
    }

    const threshold = Date.now() - params.graceDays * 86_400_000;
    const candidates = (data ?? []).filter((row) =>
        new Date(row.current_period_end).getTime() < threshold
    );
    if (candidates.length === 0) {
        return [];
    }
    const skippedUserIds: string[] = [];
    const stripe = params.stripe ?? getStripeClient();
    for (const candidate of candidates) {
        if (!candidate.provider_subscription_id) {
            logger.error('[billing-expiry] Missing Stripe subscription identifier', {
                userId: candidate.user_id,
            });
            skippedUserIds.push(candidate.user_id);
            continue;
        }
        try {
            await stripe.subscriptions.cancel(candidate.provider_subscription_id);
        } catch (error) {
            skippedUserIds.push(candidate.user_id);
            logger.error('[billing-expiry] Failed to cancel Stripe subscription before expiry', {
                userId: candidate.user_id,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
    return skippedUserIds;
}

export async function runBillingExpiry(params: {
    graceDays: number;
    supabaseAdmin?: TypedSupabaseClient;
    syncCredits?: typeof syncAiCreditsForRole;
    stripe?: Stripe;
}): Promise<BillingExpiryResponseDto> {
    const supabaseAdmin = params.supabaseAdmin ?? getSupabaseServiceClient();
    const syncCredits = params.syncCredits ?? syncAiCreditsForRole;
    const skippedUserIds = typeof (supabaseAdmin as unknown as { from?: unknown }).from === 'function'
        ? await cancelProviderSubscriptionsBeforeExpiry({
            client: supabaseAdmin,
            graceDays: params.graceDays,
            stripe: params.stripe,
        })
        : [];
    const { data, error } = await supabaseAdmin.rpc('billing_expire_subscriptions', {
        p_grace_days: params.graceDays,
        p_skip_user_ids: skippedUserIds,
    });

    if (error) {
        logger.error('[billing-expiry] Subscription expiry RPC failed', {
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to expire subscriptions');
    }

    const expiredUsers = data ?? [];
    let creditsSynced = 0;
    let creditsFailed = 0;

    for (const row of expiredUsers) {
        if (!row.user_id) {
            throw new ApplicationError('INTERNAL_ERROR', 'Invalid billing expiry result');
        }

        try {
            await syncCredits({
                userId: row.user_id,
                newRole: 'user',
                usageMode: 'keep',
            }, supabaseAdmin);
            creditsSynced += 1;
        } catch (syncError) {
            creditsFailed += 1;
            logger.error('[billing-expiry] Failed to sync AI credits', {
                userId: row.user_id,
                error: syncError instanceof Error ? syncError.message : 'Unknown error',
            });
        }
        if (row.was_past_due && row.winback_email_required) {
            try {
                const [userResult, profileResult] = await Promise.all([
                    supabaseAdmin.auth.admin.getUserById(row.user_id),
                    supabaseAdmin.from('profiles').select('username').eq('id', row.user_id).single(),
                ]);
                const email = userResult.data.user?.email;
                const baseUrl = Deno.env.get('APP_BASE_URL')?.trim().replace(/\/+$/, '');
                if (!email || profileResult.error || !baseUrl) {
                    throw new Error('Winback recipient or configuration is incomplete');
                }
                const content = renderSubscriptionWinbackEmail({
                    username: profileResult.data.username ?? '',
                    pricingUrl: `${baseUrl}/pricing`,
                });
                const result = await sendEmail({
                    to: email,
                    ...content,
                    idempotencyKey: `subscription-lifecycle/winback/${row.user_id}`,
                });
                if (!result.ok) logger.error('[billing-expiry] Winback email failed', {
                    userId: row.user_id,
                    status: result.status,
                });
            } catch (emailError) {
                logger.error('[billing-expiry] Winback email failed', {
                    userId: row.user_id,
                    error: emailError instanceof Error ? emailError.message : 'Unknown error',
                });
            }
        }
    }

    return {
        expired_count: expiredUsers.length,
        credits_synced: creditsSynced,
        credits_failed: creditsFailed,
        processed_at: new Date().toISOString(),
    };
}
