import type { Locator, Page } from '@playwright/test';

/** Powłoka aplikacji dla zalogowanych (topbar z menu użytkownika). */
export class AppShell {
    readonly userMenuButton: Locator;
    readonly logoutItem: Locator;
    readonly adminItem: Locator;

    constructor(private readonly page: Page) {
        this.userMenuButton = page.getByRole('button', { name: /Zalogowano jako|Menu użytkownika/ });
        this.logoutItem = page.getByRole('menuitem', { name: 'Wyloguj się' });
        this.adminItem = page.getByRole('menuitem', { name: 'Admin' });
    }

    async openUserMenu(): Promise<void> {
        await this.userMenuButton.click();
    }

    /** Wylogowuje i czeka, aż topbar przestanie pokazywać menu użytkownika (sesja zakończona). */
    async logout(): Promise<void> {
        await this.openUserMenu();
        await this.logoutItem.click();
        await this.userMenuButton.waitFor({ state: 'detached' });
    }
}
