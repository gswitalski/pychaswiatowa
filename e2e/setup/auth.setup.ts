import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, test as setup } from '../fixtures';
import { AppShell } from '../pages/app-shell.page';
import { LoginPage } from '../pages/login.page';
import { authStatePath, credentialKeys, getCredentials, ROLES } from '../support/env';

/**
 * Projekt `setup`: loguje każdą rolę raz i zapisuje sesję (`e2e/.auth/{rola}.json`).
 * Testy używają jej przez fixtures `userPage` / `premiumPage` / `adminPage`,
 * więc nie logują się w każdym teście.
 *
 * Brak danych roli w `.env.local` pomija logowanie tej roli (nie zatrzymuje reszty);
 * test potrzebujący tej roli jest wtedy pominięty z nazwą brakujących kluczy.
 */
for (const role of ROLES) {
    setup(`logowanie roli: ${role}`, async ({ page }) => {
        const credentials = getCredentials(role);
        setup.skip(!credentials, `Brak ${credentialKeys(role)} w .env.local`);
        if (!credentials) return;

        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(credentials.email, credentials.password);

        // Po zalogowaniu aplikacja przechodzi na /dashboard (lub na adres powrotny).
        await expect(page).not.toHaveURL(/\/login/);
        await expect(new AppShell(page).userMenuButton).toBeVisible();

        const file = authStatePath(role);
        mkdirSync(dirname(file), { recursive: true });
        await page.context().storageState({ path: file });
    });
}
