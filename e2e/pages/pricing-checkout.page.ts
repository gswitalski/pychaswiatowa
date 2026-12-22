import type { Locator, Page } from '@playwright/test';

/** Wspólny model stron `/pricing` i `/checkout` dla PRD-8. */
export class PricingCheckoutPage {
    readonly pricingHeading: Locator;
    readonly freePlanCta: Locator;
    readonly premiumPlanCta: Locator;
    readonly annualPlan: Locator;
    readonly monthlyPlan: Locator;
    readonly cardPaymentMethod: Locator;
    readonly termsConsent: Locator;
    readonly digitalWaiverConsent: Locator;
    readonly payButton: Locator;

    constructor(private readonly page: Page) {
        this.pricingHeading = page.getByRole('heading', { name: 'Wybierz plan dla siebie' });
        this.freePlanCta = page.getByRole('link', { name: 'Zacznij za darmo' });
        this.premiumPlanCta = page.getByRole('link', { name: 'Wybierz Premium' });
        this.annualPlan = page.getByRole('radio', { name: /^Roczny/ });
        this.monthlyPlan = page.getByRole('radio', { name: /^Miesięczny/ });
        this.cardPaymentMethod = page.getByRole('radio', { name: /Karta płatnicza/ });
        this.termsConsent = page.getByRole('checkbox', {
            name: /Akceptuję.*Regulamin subskrypcji/,
        });
        this.digitalWaiverConsent = page.getByRole('checkbox', {
            name: /Chcę korzystać z Premium od razu/,
        });
        this.payButton = page.getByRole('button', { name: /Zapłać/ });
    }

    async gotoPricing(): Promise<void> {
        await this.page.goto('/pricing');
    }

    async gotoCheckout(): Promise<void> {
        await this.page.goto('/checkout');
    }

    async acceptRequiredConsents(): Promise<void> {
        await this.termsConsent.check();
        await this.digitalWaiverConsent.check();
    }
}
