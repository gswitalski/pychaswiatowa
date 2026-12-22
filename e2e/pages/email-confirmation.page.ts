import type { Locator, Page } from '@playwright/test';

/** Ekrany po kliknięciu linku aktywacyjnego. */
export class EmailConfirmationPage {
    readonly confirmedTitle: Locator;
    readonly invalidTitle: Locator;
    readonly loginLink: Locator;

    constructor(page: Page) {
        this.confirmedTitle = page.getByText('Adres e-mail potwierdzony!', { exact: true });
        this.invalidTitle = page.getByText('Link nieważny lub wygasł', { exact: true });
        this.loginLink = page.getByRole('link', { name: 'Przejdź do logowania' });
    }
}
