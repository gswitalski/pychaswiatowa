import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { createServiceRoleClient, type TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { getStripeClient, type Stripe } from '../_shared/billing/stripe-client.ts';
import {
    BILLING_PAYMENT_SELECT_COLUMNS,
    BILLING_SUBSCRIPTION_SELECT_COLUMNS,
} from './billing.types.ts';

export interface BillingPaymentDto {
    id: number;
    plan_id: 'premium_monthly' | 'premium_yearly';
    payment_method_type: 'card' | 'blik';
    amount_gross: number;
    currency: 'PLN';
    status: 'paid' | 'failed';
    paid_at: string | null;
    document_number: string | null;
    document_url: string | null;
    document_pdf_url: string | null;
}

export async function getBillingPayments(params: {
    client: TypedSupabaseClient;
    userId: string;
    limit: number;
}): Promise<BillingPaymentDto[]> {
    const { data, error } = await params.client
        .from('subscription_payments')
        .select(BILLING_PAYMENT_SELECT_COLUMNS)
        .eq('user_id', params.userId)
        .order('paid_at', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false })
        .limit(params.limit);

    if (error) {
        logger.error('[billing] Failed to fetch payment history', {
            userId: params.userId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch billing payments');
    }

    return (data ?? []).map((row) => {
        const hasValidPlan = row.plan_id === 'premium_monthly'
            || row.plan_id === 'premium_yearly';
        const hasValidMethod = row.payment_method_type === 'card'
            || row.payment_method_type === 'blik';
        const hasValidStatus = row.status === 'paid' || row.status === 'failed';

        if (!hasValidPlan || !hasValidMethod || !hasValidStatus || row.currency !== 'PLN') {
            logger.error('[billing] Invalid payment row returned from database', {
                userId: params.userId,
                paymentId: row.id,
            });
            throw new ApplicationError('INTERNAL_ERROR', 'Invalid billing payment data');
        }

        return {
            id: row.id,
            plan_id: row.plan_id as BillingPaymentDto['plan_id'],
            payment_method_type:
                row.payment_method_type as BillingPaymentDto['payment_method_type'],
            amount_gross: row.amount_gross,
            currency: 'PLN',
            status: row.status as BillingPaymentDto['status'],
            paid_at: row.paid_at,
            document_number: row.document_number,
            document_url: row.document_url,
            document_pdf_url: row.document_pdf_url,
        };
    });
}

export interface BillingSubscriptionDto {
    status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired';
    plan_id: 'premium_monthly' | 'premium_yearly';
    payment_method_type: 'card' | 'blik';
    current_period_start: string;
    current_period_end: string;
    auto_renew: boolean;
    canceled_at: string | null;
    grace_period_end: string | null;
}

function mapSubscription(row: Record<string, unknown>): BillingSubscriptionDto {
    const status = row.status;
    const planId = row.plan_id;
    const method = row.payment_method_type;
    if (!['active', 'trialing', 'past_due', 'canceled', 'expired'].includes(String(status))
        || !['premium_monthly', 'premium_yearly'].includes(String(planId))
        || !['card', 'blik'].includes(String(method))) {
        throw new ApplicationError('INTERNAL_ERROR', 'Invalid subscription data');
    }
    const periodEnd = String(row.current_period_end);
    const rawDays = Number(Deno.env.get('BILLING_EXPIRY_GRACE_DAYS') ?? 3);
    const days = Number.isInteger(rawDays) && rawDays >= 0 ? rawDays : 3;
    return {
        status: status as BillingSubscriptionDto['status'],
        plan_id: planId as BillingSubscriptionDto['plan_id'],
        payment_method_type: method as BillingSubscriptionDto['payment_method_type'],
        current_period_start: String(row.current_period_start),
        current_period_end: periodEnd,
        auto_renew: Boolean(row.auto_renew),
        canceled_at: (row.canceled_at as string | null) ?? null,
        grace_period_end: status === 'past_due'
            ? new Date(new Date(periodEnd).getTime() + days * 86_400_000).toISOString()
            : null,
    };
}

async function getSubscription(params: {
    client: TypedSupabaseClient;
    userId: string;
}): Promise<BillingSubscriptionDto> {
    const { data, error } = await params.client.from('subscriptions')
        .select(BILLING_SUBSCRIPTION_SELECT_COLUMNS)
        .eq('user_id', params.userId)
        .maybeSingle();
    if (error) throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch subscription');
    if (!data) throw new ApplicationError('SUBSCRIPTION_NOT_FOUND', 'Paid subscription not found');
    return mapSubscription(data as unknown as Record<string, unknown>);
}

async function getProviderCustomerId(
    userId: string,
    client: TypedSupabaseClient = createServiceRoleClient(),
): Promise<string> {
    const { data, error } = await client.from('billing_customers')
        .select('provider_customer_id').eq('user_id', userId).maybeSingle();
    if (error || !data?.provider_customer_id) {
        throw new ApplicationError('SUBSCRIPTION_NOT_FOUND', 'Paid subscription not found');
    }
    return data.provider_customer_id;
}

async function getProviderSubscriptionId(
    userId: string,
    client: TypedSupabaseClient = createServiceRoleClient(),
): Promise<string> {
    const { data, error } = await client.from('subscriptions')
        .select('provider_subscription_id').eq('user_id', userId).single();
    if (error || !data?.provider_subscription_id) {
        throw new ApplicationError('SUBSCRIPTION_NOT_FOUND', 'Paid subscription not found');
    }
    return data.provider_subscription_id;
}

async function updateStripeSubscription(userId: string, cancelAtPeriodEnd: boolean): Promise<void> {
    const { data, error } = await createServiceRoleClient().from('subscriptions')
        .select('provider_subscription_id').eq('user_id', userId).single();
    if (error || !data?.provider_subscription_id) {
        throw new ApplicationError('SUBSCRIPTION_NOT_FOUND', 'Paid subscription not found');
    }
    try {
        await getStripeClient().subscriptions.update(data.provider_subscription_id, {
            cancel_at_period_end: cancelAtPeriodEnd,
        });
    } catch (error) {
        logger.error('[billing] Stripe subscription update failed', {
            userId,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        throw new ApplicationError('PAYMENT_PROVIDER_ERROR', 'Payment provider request failed');
    }
}

async function callBillingRpc(
    name: string,
    args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
    const client = createServiceRoleClient() as unknown as {
        rpc: (fn: string, params: Record<string, unknown>) => Promise<{
            data: unknown;
            error: { message?: string } | null;
        }>;
    };
    const { data, error } = await client.rpc(name, args);
    if (error) {
        const message = error.message ?? '';
        if (message.includes('SUBSCRIPTION_NOT_FOUND')) {
            throw new ApplicationError('SUBSCRIPTION_NOT_FOUND', 'Paid subscription not found');
        }
        if (message.includes('INVALID_SUBSCRIPTION_STATE')) {
            throw new ApplicationError('INVALID_SUBSCRIPTION_STATE', 'Invalid subscription state');
        }
        throw new ApplicationError('INTERNAL_ERROR', 'Subscription update failed');
    }
    return (data ?? {}) as Record<string, unknown>;
}

export async function cancelSubscription(params: {
    client: TypedSupabaseClient;
    userId: string;
}): Promise<BillingSubscriptionDto> {
    const current = await getSubscription(params);
    if (current.status === 'past_due') {
        throw new ApplicationError('INVALID_SUBSCRIPTION_STATE', 'Past due subscriptions cannot be canceled');
    }
    if (!current.auto_renew) return current;
    await getProviderCustomerId(params.userId);
    await updateStripeSubscription(params.userId, true);
    const result = await callBillingRpc('billing_cancel_subscription', { p_user_id: params.userId });
    return mapSubscription((result.subscription ?? {}) as Record<string, unknown>);
}

export async function resumeSubscription(params: {
    client: TypedSupabaseClient;
    userId: string;
}): Promise<BillingSubscriptionDto> {
    const current = await getSubscription(params);
    if (current.auto_renew) return current;
    if (new Date(current.current_period_end) <= new Date()) {
        throw new ApplicationError('INVALID_SUBSCRIPTION_STATE', 'Subscription period has ended');
    }
    await getProviderCustomerId(params.userId);
    await updateStripeSubscription(params.userId, false);
    const result = await callBillingRpc('billing_resume_subscription', { p_user_id: params.userId });
    return mapSubscription((result.subscription ?? {}) as Record<string, unknown>);
}

export async function createCustomerPortalSession(params: {
    client: TypedSupabaseClient;
    userId: string;
    stripe?: Stripe;
    adminClient?: TypedSupabaseClient;
}): Promise<{ url: string }> {
    const current = await getSubscription(params);
    if (!['active', 'canceled', 'past_due'].includes(current.status)) {
        throw new ApplicationError('FORBIDDEN_SUBSCRIPTION', 'Subscription portal is unavailable');
    }
    const adminClient = params.adminClient ?? createServiceRoleClient();
    const stripe = params.stripe ?? getStripeClient();
    const customer = await getProviderCustomerId(params.userId, adminClient);
    const providerSubscriptionId = await getProviderSubscriptionId(params.userId, adminClient);
    const returnUrl = `${Deno.env.get('APP_BASE_URL')?.trim().replace(/\/+$/, '')}/settings`;
    if (!Deno.env.get('APP_BASE_URL')?.trim()) {
        throw new ApplicationError('INTERNAL_ERROR', 'Missing billing configuration: APP_BASE_URL');
    }
    try {
        await stripe.subscriptions.update(providerSubscriptionId, {
            payment_settings: {
                payment_method_types: ['card', 'blik'],
            },
        });
        const session = await stripe.billingPortal.sessions.create({
            customer,
            return_url: returnUrl,
            locale: 'pl',
            configuration: Deno.env.get('STRIPE_BILLING_PORTAL_CONFIGURATION_ID')?.trim() || undefined,
        });
        return { url: session.url };
    } catch (error) {
        logger.error('[billing] Stripe portal session failed', {
            userId: params.userId,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        throw new ApplicationError('PAYMENT_PROVIDER_ERROR', 'Payment provider request failed');
    }
}
