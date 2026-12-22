import type { Page } from '@playwright/test';

export class SubscriptionSettingsPage {
    readonly heading;
    readonly cancelButton;
    readonly resumeButton;
    readonly portalButton;

    constructor(private readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Ustawienia' });
        this.cancelButton = page.getByRole('button', { name: 'Anuluj subskrypcję', exact: true });
        this.resumeButton = page.getByRole('button', { name: 'Wznów subskrypcję', exact: true });
        this.portalButton = page.getByRole('button', {
            name: 'Zaktualizuj metodę płatności',
            exact: true,
        });
    }

    async open(): Promise<void> {
        await this.page.goto('/settings');
        await this.heading.waitFor();
    }

    async confirmCancellation(): Promise<void> {
        await this.cancelButton.click();
        await this.page.getByRole('heading', { name: 'Anulować odnowienie?' }).waitFor();
        await this.page
            .getByRole('dialog')
            .getByRole('button', { name: 'Anuluj subskrypcję', exact: true })
            .click();
    }
}
