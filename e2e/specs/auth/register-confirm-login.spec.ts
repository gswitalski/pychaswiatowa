import { randomUUID } from 'node:crypto';
import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { LoginPage } from '../../pages/login.page';
import { RegisterPage } from '../../pages/register.page';

test.describe('Rejestracja i logowanie użytkownika', () => {
    test.fixme(
        'potwierdzenie e-mail wymaga włączonych potwierdzeń Auth @PRD-1',
        async () => {
            // Lokalny SMTP działa, ale przy enable_confirmations=false rejestracja
            // nie generuje wiadomości (54334/api/v1/messages zwraca 0). Nie wolno
            // włączać potwierdzeń w supabase/config.toml tylko na potrzeby testu.
        },
    );

    test('rejestruje konto ze zgodą marketingową i loguje użytkownika @PRD-1 @smoke', async ({
        page,
    }) => {
        const account = {
            email: `e2e-${randomUUID().slice(0, 8)}@example.test`,
            displayName: `E2E ${randomUUID().slice(0, 8)}`,
            password: `E2e-${randomUUID()}`,
        };
        const registerPage = new RegisterPage(page);

        await registerPage.goto();
        await expect(registerPage.submitButton).toBeDisabled();
        await expect(registerPage.marketingConsent).not.toBeChecked();

        await registerPage.register(
            account.email,
            account.displayName,
            account.password,
            true,
        );

        // Lokalny Supabase ma enable_confirmations=false, ale UI nadal pokazuje
        // ekran przewidziany po wysłaniu wiadomości aktywacyjnej.
        await expect(registerPage.verifySentTitle).toBeVisible();
        await expect(page.getByText(account.email, { exact: true })).toBeVisible();
        await expect(registerPage.loginLink).toHaveAttribute('href', '/login');

        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(account.email, account.password);

        await expect(page).toHaveURL(/\/dashboard/);
        await expect(new AppShell(page).userMenuButton).toBeVisible();
    });
});
