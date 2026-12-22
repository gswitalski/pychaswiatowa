import { expect, test } from '../../fixtures';
import { LoginPage } from '../../pages/login.page';
import { stubGoogleOAuthCancel } from '../../support/stubs';

test.describe('Błędy logowania Google', () => {
    test('pokazuje anulowanie logowania Google na stronie logowania @PRD-2 @smoke', async ({
        page,
    }) => {
        await stubGoogleOAuthCancel(page);
        const loginPage = new LoginPage(page);

        await loginPage.goto();
        await loginPage.googleButton.click();

        await expect(page).toHaveURL(/\/login\?error=access_denied/);
        await expect(page.getByRole('alert')).toHaveText('Anulowano logowanie przez Google.');
    });

    test('pokazuje błąd OAuth z kodem na stronie logowania @PRD-2', async ({ page }) => {
        await stubGoogleOAuthCancel(page, 'oauth_error');
        const loginPage = new LoginPage(page);

        await loginPage.goto();
        await loginPage.googleButton.click();

        await expect(page).toHaveURL(/\/login\?error=oauth_error/);
        await expect(page.getByRole('alert')).toHaveText(
            'Wystąpił błąd podczas logowania przez Google. Spróbuj ponownie. oauth_error',
        );
    });
});
