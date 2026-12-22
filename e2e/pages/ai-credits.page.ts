import type { Page } from '@playwright/test';

export class AiCreditsPage {
    readonly creditsHeading;
    readonly upgradeLink;

    constructor(private readonly page: Page) {
        this.creditsHeading = page.getByRole('heading', { name: 'Kredyty AI' });
        this.upgradeLink = page.getByRole('link', { name: /Przejdź na Premium/ });
    }

    async openSettings(): Promise<void> {
        await this.page.goto('/settings');
        await this.page.getByRole('heading', { name: 'Ustawienia' }).waitFor();
    }

    async openAssist(): Promise<void> {
        await this.page.goto('/recipes/new/assist');
        await this.page.getByRole('heading', { name: 'Dodaj przepis' }).waitFor();
    }

    async submitDraft(text: string): Promise<void> {
        await this.page.getByLabel('Tekst przepisu').fill(text);
        await this.page.getByRole('button', { name: 'Dalej', exact: true }).click();
    }

    async openAdminUserEditor(login: string): Promise<void> {
        await this.page.goto('/admin/users');
        await this.page.getByRole('cell', { name: login, exact: true }).waitFor();
        await this.page
            .getByRole('row', { name: new RegExp(login) })
            .getByRole('button', { name: new RegExp(`Zmień rolę użytkownika`) })
            .click();
        await this.page.getByRole('heading', { name: 'Edytuj użytkownika' }).waitFor();
    }
}
