import { expect, test } from '../../fixtures';
import { PricingCheckoutPage } from '../../pages/pricing-checkout.page';
import { stubStripeCheckout } from '../../support/stubs';

test.describe('Cennik i checkout', () => {
    test('gość wybiera Premium i otrzymuje adres rejestracji z powrotem do checkoutu @PRD-8', async ({
        page,
    }) => {
        const pricing = new PricingCheckoutPage(page);

        await pricing.gotoPricing();

        await expect(pricing.pricingHeading).toBeVisible();
        await expect(pricing.freePlanCta).toHaveAttribute('href', /\/register/);
        await expect(pricing.premiumPlanCta).toHaveAttribute(
            'href',
            /\/register\?next=.*checkout/,
        );

        await pricing.premiumPlanCta.click();
        await expect(page).toHaveURL(/\/register\?next=/);
        await expect(page).not.toHaveURL(/checkout\.stripe\.com/);
    });

    test('zalogowany user widzi CTA planu zgodne ze swoją rolą @PRD-8', async ({
        userPage: page,
    }) => {
        const pricing = new PricingCheckoutPage(page);

        await pricing.gotoPricing();

        await expect(pricing.pricingHeading).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Twój aktualny plan', exact: true }),
        ).toBeVisible();
        await expect(pricing.premiumPlanCta).toHaveAttribute('href', /\/checkout\?plan=premium_yearly/);
        await expect(page).not.toHaveURL(/checkout\.stripe\.com/);
    });

    test('premium i admin nie widzą CTA zakupu dla niedostępnej roli @PRD-8', async ({
        premiumPage,
        adminPage,
    }) => {
        const premiumPricing = new PricingCheckoutPage(premiumPage);
        const adminPricing = new PricingCheckoutPage(adminPage);

        await premiumPricing.gotoPricing();
        await expect(
            premiumPage.getByRole('button', { name: 'Twój aktualny plan', exact: true }),
        ).toBeVisible();
        await expect(premiumPricing.premiumPlanCta).toHaveCount(0);
        await expect(premiumPage).not.toHaveURL(/checkout\.stripe\.com/);

        await adminPricing.gotoPricing();
        await expect(adminPricing.premiumPlanCta).toHaveCount(0);
        await expect(adminPricing.freePlanCta).toHaveCount(0);
        await expect(adminPage).not.toHaveURL(/checkout\.stripe\.com/);
    });

    test('user akceptuje zgody i przechodzi do stubu Stripe @PRD-8 @smoke', async ({
        userPage: page,
    }) => {
        const stripe = await stubStripeCheckout(
            page,
            '/checkout/success?session_id=cs_test_e2e_stub',
        );
        const checkout = new PricingCheckoutPage(page);

        await checkout.gotoCheckout();

        await expect(page.getByRole('heading', { name: 'Kup Premium' })).toBeVisible();
        await expect(checkout.annualPlan).toBeChecked();
        await expect(checkout.cardPaymentMethod).toBeChecked();
        await expect(checkout.payButton).toBeDisabled();

        await checkout.acceptRequiredConsents();
        await expect(checkout.payButton).toBeEnabled();
        await checkout.payButton.click();

        await expect(page).toHaveURL(/\/checkout\/success\?session_id=cs_test_e2e_stub/);
        await expect(page).not.toHaveURL(/checkout\.stripe\.com/);
        await expect(stripe.requests).toHaveLength(1);
        expect(stripe.requests[0]?.body).toMatchObject({
            plan_id: 'premium_yearly',
            payment_method: 'card',
            accepted_terms: true,
            accepted_digital_content_waiver: true,
        });
    });
});
