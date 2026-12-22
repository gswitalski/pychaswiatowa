import { randomUUID } from 'node:crypto';
import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { EmailConfirmationPage } from '../../pages/email-confirmation.page';
import { LoginPage } from '../../pages/login.page';
import { RegisterPage } from '../../pages/register.page';
import { getBaseUrl, getSupabaseUrl } from '../../support/env';
import { waitForConfirmationUrl } from '../../support/mailpit';

test.describe('Rejestracja, potwierdzenie e-mail i logowanie', () => {
    test('potwierdza e-mail z lokalnej skrzynki i loguje użytkownika @PRD-1 @smoke', async ({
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

        await expect(registerPage.verifySentTitle).toBeVisible();
        await expect(page.getByText(account.email, { exact: true })).toBeVisible();
        await expect(registerPage.loginLink).toHaveAttribute('href', '/login');

        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(account.email, account.password);
        await expect(loginPage.apiError).toBeVisible();
        await expect(page).toHaveURL(/\/login/);

        const confirmationUrl = await waitForConfirmationUrl(account.email);
        await page.goto(confirmationUrl);

        const confirmationPage = new EmailConfirmationPage(page);
        await expect(page).toHaveURL(/\/email-confirmed/);
        await expect(confirmationPage.confirmedTitle).toBeVisible();

        await confirmationPage.loginLink.click();
        await loginPage.login(account.email, account.password);

        await expect(page).toHaveURL(/\/dashboard/);
        await expect(new AppShell(page).userMenuButton).toBeVisible();
    });

    test('nieważny link aktywacyjny pokazuje stronę błędu @PRD-1', async ({ page }) => {
        const redirectTo = `${getBaseUrl()}/auth/callback?type=email`;
        const invalidLink =
            `${getSupabaseUrl()}/auth/v1/verify?token=invalid-token&type=signup` +
            `&redirect_to=${encodeURIComponent(redirectTo)}`;

        await page.goto(invalidLink);

        const confirmationPage = new EmailConfirmationPage(page);
        await expect(page).toHaveURL(/\/email-confirmation-invalid/);
        await expect(confirmationPage.invalidTitle).toBeVisible();
    });
});
