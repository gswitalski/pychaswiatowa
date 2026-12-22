import { expect, test } from '../../fixtures';
import { SubscriptionSettingsPage } from '../../pages/subscription-settings.page';
import { stubFunction, stubStripePortal } from '../../support/stubs';

const periodEnd = '2030-01-15T12:00:00.000Z';

function meResponse(
    overrides: Partial<{
        app_role: 'user' | 'premium' | 'admin';
        subscription_status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'expired' | null;
        subscription_plan_id: 'premium_monthly' | 'premium_yearly' | null;
        current_period_end: string | null;
        auto_renew: boolean | null;
        payment_method_type: 'card' | 'blik' | null;
        grace_period_end: string | null;
    }> = {},
) {
    return {
        id: 'e2e-ps67-user',
        username: 'e2e-ps67',
        app_role: 'premium' as const,
        ai_credits: null,
        subscription_status: 'active' as const,
        subscription_plan_id: 'premium_monthly' as const,
        current_period_end: periodEnd,
        auto_renew: true,
        trial_ends_at: null,
        payment_method_type: 'card' as const,
        grace_period_end: null,
        features: {
            recipe_variants: {
                enabled: true,
                mode: 'all' as const,
            },
        },
        ...overrides,
    };
}

async function stubPaymentHistory(page: Parameters<typeof stubFunction>[0]): Promise<void> {
    await stubFunction(page, 'billing/payments', {
        method: 'GET',
        json: { data: [] },
    });
}

test.describe('Zarządzanie subskrypcją Premium', () => {
    test('premium widzi status i może potwierdzić anulowanie odnowienia @PS-67 @smoke', async ({
        premiumPage: page,
    }) => {
        await stubFunction(page, 'me', { method: 'GET', json: meResponse() });
        await stubPaymentHistory(page);
        const cancel = await stubFunction(page, 'billing/subscription/cancel', {
            method: 'POST',
        });
        const settings = new SubscriptionSettingsPage(page);

        await settings.open();
        await expect(page.getByText('Aktywna', { exact: true })).toBeVisible();
        await expect(page.getByText('Premium — miesięczny', { exact: true }).first()).toBeVisible();
        await expect(page.getByText('Karta', { exact: true })).toBeVisible();
        await expect(page.getByText('Następna płatność', { exact: true })).toBeVisible();

        await settings.confirmCancellation();

        await expect.poll(() => cancel.requests.length).toBe(1);
        await expect(page.getByText('Odnowienie subskrypcji zostało anulowane.')).toBeVisible();
    });

    test('rezygnacja z dialogu anulowania nie wywołuje mutacji @PS-67', async ({
        premiumPage: page,
    }) => {
        await stubFunction(page, 'me', { method: 'GET', json: meResponse() });
        await stubPaymentHistory(page);
        const cancel = await stubFunction(page, 'billing/subscription/cancel', {
            method: 'POST',
        });
        const settings = new SubscriptionSettingsPage(page);

        await settings.open();
        await settings.cancelButton.click();
        await page.getByRole('heading', { name: 'Anulować odnowienie?' }).waitFor();
        await page.getByRole('dialog').getByRole('button', { name: 'Wróć', exact: true }).click();

        await expect(cancel.requests).toHaveLength(0);
        await expect(settings.cancelButton).toBeVisible();
    });

    test('anulowana subskrypcja pozwala wznowić odnowienie bez nowej płatności @PS-67', async ({
        premiumPage: page,
    }) => {
        await stubFunction(page, 'me', {
            method: 'GET',
            json: meResponse({
                subscription_status: 'canceled',
                auto_renew: false,
            }),
        });
        await stubPaymentHistory(page);
        const resume = await stubFunction(page, 'billing/subscription/resume', {
            method: 'POST',
        });
        const settings = new SubscriptionSettingsPage(page);

        await settings.open();
        await expect(page.getByText('Anulowana', { exact: true })).toBeVisible();
        await expect(settings.resumeButton).toBeVisible();
        await settings.resumeButton.click();

        await expect.poll(() => resume.requests.length).toBe(1);
        await expect(page.getByText('Subskrypcja została wznowiona.')).toBeVisible();
    });

    test('premium otwiera portal aktualizacji metody płatności przez stub @PS-67', async ({
        premiumPage: page,
    }) => {
        await stubFunction(page, 'me', { method: 'GET', json: meResponse() });
        await stubPaymentHistory(page);
        const portal = await stubStripePortal(page);
        const settings = new SubscriptionSettingsPage(page);

        await settings.open();
        await settings.portalButton.click();

        await expect.poll(() => portal.requests.length).toBe(1);
        await expect(page).toHaveURL(/\/settings$/);
    });

    test('user nie ma akcji subskrypcji, admin nie ma sekcji, a gość trafia do logowania @PS-67', async ({
        userPage,
        adminPage,
        page,
    }) => {
        await stubFunction(userPage, 'me', {
            method: 'GET',
            json: meResponse({
                app_role: 'user',
                subscription_status: null,
                subscription_plan_id: null,
                current_period_end: null,
                auto_renew: null,
                payment_method_type: null,
            }),
        });
        await stubPaymentHistory(userPage);
        const userSettings = new SubscriptionSettingsPage(userPage);

        await userSettings.open();
        await expect(userPage.getByText('Nie masz aktywnej płatnej subskrypcji.')).toBeVisible();
        await expect(userSettings.cancelButton).toHaveCount(0);
        await expect(userSettings.resumeButton).toHaveCount(0);
        await expect(userSettings.portalButton).toHaveCount(0);

        await new SubscriptionSettingsPage(adminPage).open();
        await expect(adminPage.getByRole('heading', { name: 'Subskrypcja' })).toHaveCount(0);
        await expect(adminPage.getByRole('heading', { name: 'Płatności' })).toHaveCount(0);

        await page.goto('/settings');
        await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
    });
});
