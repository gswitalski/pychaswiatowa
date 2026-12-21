import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { LoginPage } from '../../pages/login.page';
import { credentialKeys, getCredentials, ROLES } from '../../support/env';

/**
 * Logowanie i dostęp według roli (pilot infrastruktury E2E).
 * Scenariusz PRD nr 1/5: logowanie, odmowa dostępu do /admin dla roli `user`.
 */

test.describe('Strona logowania (gość)', () => {
    let loginPage: LoginPage;

    test.beforeEach(async ({ page }) => {
        loginPage = new LoginPage(page);
        await loginPage.goto();
    });

    test('pokazuje formularz logowania @smoke @mobile', async ({ page }) => {
        await expect(page.getByText('Witaj ponownie w PychaŚwiatowa')).toBeVisible();
        await expect(loginPage.emailInput).toBeVisible();
        await expect(loginPage.passwordInput).toBeVisible();
        await expect(loginPage.submitButton).toBeVisible();
        await expect(loginPage.registerLink).toHaveAttribute('href', /\/register/);
        await expect(loginPage.googleButton).toBeVisible();
    });

    test('blokuje wysłanie pustego formularza', async () => {
        await expect(loginPage.submitButton).toBeDisabled();
    });

    test('blokuje wysłanie przy nieprawidłowym adresie e-mail', async () => {
        await loginPage.emailInput.fill('nieprawidlowy-email');
        await loginPage.passwordInput.fill('haslo-testowe');
        await expect(loginPage.submitButton).toBeDisabled();
    });

    test('pokazuje błąd przy nieprawidłowych danych logowania', async ({ page }) => {
        await loginPage.login('nieistniejacy@example.test', 'zle-haslo-123');

        await expect(loginPage.apiError).toBeVisible();
        await expect(page).toHaveURL(/\/login/);
    });
});

test.describe('Logowanie według roli', () => {
    for (const role of ROLES) {
        test(`rola ${role} loguje się i trafia na dashboard @smoke`, async ({ page }) => {
            const credentials = getCredentials(role);
            test.skip(!credentials, `Brak ${credentialKeys(role)} w .env.local`);
            if (!credentials) return;

            const loginPage = new LoginPage(page);
            await loginPage.goto();
            await loginPage.login(credentials.email, credentials.password);

            await expect(page).toHaveURL(/\/dashboard/);
            await expect(new AppShell(page).userMenuButton).toBeVisible();
        });
    }

    // Wylogowanie unieważnia sesje konta globalnie, więc robimy je na własnym, tymczasowym
    // koncie. Wspólne konta ról (`userPage` itd.) zostałyby wylogowane także w innych testach.
    test('wylogowanie kończy sesję i chroni trasy zalogowanych', async ({ page, testData }) => {
        const account = await testData.createUser('user');
        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(account.email, account.password);
        await expect(page).toHaveURL(/\/dashboard/);

        await new AppShell(page).logout();

        await page.goto('/dashboard');
        await expect(page).toHaveURL(/\/login/);
    });
});

test.describe('Dostęp do panelu administratora', () => {
    test('gość jest kierowany do logowania z adresem powrotu @PRD-5', async ({ page }) => {
        await page.goto('/admin');

        await expect(page).toHaveURL(/\/login\?returnUrl=%2Fadmin/);
    });

    test('rola user nie wchodzi do panelu i nie widzi pozycji Admin @PRD-5', async ({ userPage: page }) => {
        // Najpierw zwykła strona: sesja jest wtedy już odtworzona (zob. test fixme niżej).
        await page.goto('/dashboard');
        await expect(new AppShell(page).userMenuButton).toBeVisible();

        await page.goto('/admin');
        await expect(page).toHaveURL(/\/forbidden/);

        await page.goto('/dashboard');
        const shell = new AppShell(page);
        await shell.openUserMenu();
        await expect(shell.logoutItem).toBeVisible();
        await expect(shell.adminItem).toHaveCount(0);
    });

    // Odkryte przez pilota E2E: bezpośrednie wejście zalogowanego `user` na /admin (zimne
    // załadowanie strony) kończy na /login?returnUrl=%2Fadmin w układzie gościa, zamiast na
    // /forbidden. Po wcześniejszym wejściu na inną stronę działa poprawnie. Do zbadania jako błąd;
    // po naprawie zamień `test.fixme` na `test`.
    test.fixme(
        'rola user wchodząca bezpośrednio na /admin trafia na /forbidden @PRD-5',
        async ({ userPage: page }) => {
            await page.goto('/admin');

            await expect(page).toHaveURL(/\/forbidden/);
        },
    );

    test('rola admin wchodzi do panelu i widzi pozycję Admin @smoke @PRD-5', async ({ adminPage: page }) => {
        await page.goto('/admin');
        await expect(page).toHaveURL(/\/admin/);
        await expect(page).not.toHaveURL(/\/forbidden/);

        await page.goto('/dashboard');
        const shell = new AppShell(page);
        await shell.openUserMenu();
        await expect(shell.adminItem).toBeVisible();
    });
});
