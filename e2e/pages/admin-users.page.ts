import { expect, type Locator, type Page } from '@playwright/test';

export class AdminUsersPage {
    readonly heading;
    readonly table;

    constructor(private readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Użytkownicy' });
        this.table = page.getByRole('table');
    }

    async goto(): Promise<void> {
        await this.page.goto('/admin/users');
        await expect(this.heading).toBeVisible();
        await expect(this.table).toBeVisible();
    }

    async sortByLogin(): Promise<void> {
        await this.page.getByRole('columnheader', { name: 'Login' }).click();
    }

    async goToLastPage(): Promise<void> {
        await this.page.getByRole('button', { name: 'Ostatnia strona' }).click();
    }

    userRow(identifier: string): Locator {
        return this.page.getByRole('row', { name: new RegExp(this.escapeRegExp(identifier)) });
    }

    async openRoleEditor(identifier: string): Promise<void> {
        const row = this.userRow(identifier);
        await expect(row).toBeVisible();
        await row
            .getByRole('button', { name: /Zmień rolę użytkownika/ })
            .click();
        await expect(
            this.page.getByRole('heading', { name: 'Edytuj użytkownika' }),
        ).toBeVisible();
    }

    async chooseRole(label: string): Promise<void> {
        await this.page.getByRole('combobox', { name: 'Nowa rola' }).click();
        await this.page.getByRole('option', { name: label, exact: true }).click();
    }

    async saveRole(): Promise<void> {
        await this.page.getByRole('button', { name: 'Zapisz zmiany', exact: true }).click();
        await expect(
            this.page.getByRole('heading', { name: 'Edytuj użytkownika' }),
        ).toBeHidden();
    }

    roleCell(identifier: string, role: string): Locator {
        return this.userRow(identifier).getByRole('cell', { name: role, exact: true });
    }

    private escapeRegExp(value: string): string {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
}
