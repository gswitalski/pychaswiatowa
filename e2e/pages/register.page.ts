import type { Locator, Page } from '@playwright/test';

/** Strony rejestracji i informacji o wysłaniu wiadomości. */
export class RegisterPage {
    readonly emailInput: Locator;
    readonly displayNameInput: Locator;
    readonly passwordInput: Locator;
    readonly passwordConfirmInput: Locator;
    readonly marketingConsent: Locator;
    readonly submitButton: Locator;
    readonly verifySentTitle: Locator;
    readonly loginLink: Locator;

    constructor(private readonly page: Page) {
        this.emailInput = page.getByLabel('Email');
        this.displayNameInput = page.getByLabel('Nazwa wyświetlana');
        this.passwordInput = page.getByLabel('Hasło', { exact: true });
        this.passwordConfirmInput = page.getByLabel('Potwierdź hasło');
        this.marketingConsent = page.getByRole('checkbox', {
            name: 'Chcę otrzymywać informacje marketingowe (opcjonalnie)',
        });
        this.submitButton = page.getByRole('button', { name: 'Zarejestruj się', exact: true });
        this.verifySentTitle = page.getByText('Sprawdź skrzynkę e-mail', { exact: true });
        this.loginLink = page.getByRole('main').getByRole('link', { name: 'Zaloguj się', exact: true });
    }

    async goto(): Promise<void> {
        await this.page.goto('/register');
    }

    async register(
        email: string,
        displayName: string,
        password: string,
        marketingConsent = false,
    ): Promise<void> {
        await this.emailInput.fill(email);
        await this.displayNameInput.fill(displayName);
        await this.passwordInput.fill(password);
        await this.passwordConfirmInput.fill(password);
        if (marketingConsent) {
            await this.marketingConsent.check();
        }
        await this.submitButton.click();
    }
}
