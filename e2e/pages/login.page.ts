import type { Locator, Page } from '@playwright/test';

/** Strona `/login` (komponent `pych-login-form`). */
export class LoginPage {
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly submitButton: Locator;
    readonly apiError: Locator;
    readonly googleButton: Locator;
    readonly registerLink: Locator;

    constructor(private readonly page: Page) {
        this.emailInput = page.getByLabel('Email');
        this.passwordInput = page.getByLabel('Hasło');
        this.submitButton = page.getByRole('button', { name: 'Zaloguj się', exact: true });
        this.apiError = page.getByRole('alert');
        this.googleButton = page.getByRole('button', { name: /przez Google/i });
        // Link „Zarejestruj się” występuje też w topbarze, więc zawężamy do treści strony.
        this.registerLink = page.getByRole('main').getByRole('link', { name: 'Zarejestruj się' });
    }

    async goto(query = ''): Promise<void> {
        await this.page.goto(`/login${query}`);
    }

    async login(email: string, password: string): Promise<void> {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.submitButton.click();
    }
}
