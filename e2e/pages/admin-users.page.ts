import { expect, type Locator, type Page } from '@playwright/test';

export class AdminUsersPage {
    readonly heading;
    readonly table;
    readonly pagination;
    readonly nextPageButton;

    constructor(private readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Użytkownicy' });
        this.table = page.getByRole('table');
        this.pagination = page.getByLabel('Paginacja listy użytkowników');
        this.nextPageButton = page.getByRole('button', { name: 'Następna strona' });
    }

    async goto(): Promise<void> {
        await this.page.goto('/admin/users');
        await expect(this.heading).toBeVisible();
        await expect(this.table).toBeVisible();
    }

    async sortByLogin(): Promise<void> {
        await this.page.getByRole('columnheader', { name: 'Login' }).click();
    }

    /**
     * Szuka wiersza użytkownika na kolejnych stronach listy.
     * Działa przy jednej stronie (przycisk „Następna strona” wyłączony)
     * i przy wielu stronach, bez założenia pozycji konta.
     */
    async showUserRow(identifier: string): Promise<void> {
        const row = this.userRow(identifier);
        const rangeLabel = this.pagination.getByText(/\d+ – \d+ z \d+/);
        const firstDataRow = this.table.getByRole('row').nth(1);

        await expect(this.table).toBeVisible();
        await expect(rangeLabel).toBeVisible();
        await expect(firstDataRow).toBeVisible();

        while ((await row.count()) === 0) {
            if (await this.nextPageButton.isDisabled()) {
                break;
            }

            const previousRange = ((await rangeLabel.textContent()) ?? '').trim();
            const previousFirstRow = ((await firstDataRow.textContent()) ?? '').trim();
            await this.nextPageButton.click();
            await expect(rangeLabel).not.toHaveText(previousRange);
            await expect(firstDataRow).not.toHaveText(previousFirstRow);
        }

        await expect(
            row,
            `Nie znaleziono użytkownika ${identifier} na liście`,
        ).toBeVisible();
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
