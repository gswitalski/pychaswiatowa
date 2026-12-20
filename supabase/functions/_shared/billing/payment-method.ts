import type { Stripe } from './stripe-client.ts';

export type SubscriptionPaymentMethodType = 'card' | 'blik';

function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' ? value as Record<string, unknown> : null;
}

export function readPaymentMethodType(value: unknown): SubscriptionPaymentMethodType | null {
    const record = asRecord(value);
    const type = record?.type;
    return type === 'card' || type === 'blik' ? type : null;
}

export async function resolveSubscriptionPaymentMethodType(params: {
    stripe: Stripe;
    subscription: Stripe.Subscription;
}): Promise<SubscriptionPaymentMethodType | null> {
    const method = params.subscription.default_payment_method;
    if (!method) {
        return null;
    }
    if (typeof method !== 'string') {
        return readPaymentMethodType(method);
    }

    const retrieved = await params.stripe.paymentMethods.retrieve(method);
    return readPaymentMethodType(retrieved);
}
