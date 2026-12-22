import { expect, type Page } from '@playwright/test';

export class CollectionsPlanShoppingPage {
    constructor(private readonly page: Page) {}

    async openCollections(): Promise<void> {
        await this.page.goto('/collections');
        await expect(
            this.page.getByRole('heading', { name: 'Moje kolekcje' }),
        ).toBeVisible();
    }

    async createCollection(name: string): Promise<void> {
        await this.page.getByRole('button', { name: 'Utwórz kolekcję' }).click();
        await expect(
            this.page.getByRole('heading', { name: 'Utwórz nową kolekcję' }),
        ).toBeVisible();
        await this.page.getByLabel('Nazwa kolekcji').fill(name);
        await this.page.getByRole('button', { name: 'Utwórz', exact: true }).click();
        await expect(
            this.page.getByRole('link', { name: `Otwórz kolekcję ${name}` }),
        ).toBeVisible();
    }

    async addRecipeToCollection(collectionName: string): Promise<void> {
        await this.page.getByRole('button', { name: 'Dodaj do kolekcji' }).last().click();
        await expect(
            this.page.getByRole('heading', { name: 'Dodaj do kolekcji' }),
        ).toBeVisible();
        await this.page
            .getByRole('checkbox', { name: collectionName })
            .check();
        await this.page.getByRole('button', { name: 'Zapisz', exact: true }).click();
        await expect(
            this.page.getByText('Zapisano kolekcje dla przepisu', { exact: true }),
        ).toBeVisible();
    }

    async openCollection(name: string): Promise<void> {
        await this.page
            .getByRole('link', { name: `Otwórz kolekcję ${name}` })
            .click();
        await expect(this.page).toHaveURL(/\/collections\/\d+$/);
        await expect(
            this.page.getByRole('heading', { name: name, exact: true }).first(),
        ).toBeVisible();
    }

    async deleteCollection(name: string): Promise<void> {
        await this.openCollections();
        const collectionCard = this.page
            .getByRole('article')
            .filter({
                has: this.page.getByRole('link', {
                    name: `Otwórz kolekcję ${name}`,
                }),
            });
        await collectionCard.getByRole('button', { name: 'Usuń' }).click();
        await expect(
            this.page.getByRole('heading', { name: 'Usuń kolekcję' }),
        ).toBeVisible();
        await this.page
            .getByRole('dialog', { name: 'Usuń kolekcję' })
            .getByRole('button', { name: 'Usuń', exact: true })
            .last()
            .click();
        await expect(
            this.page.getByRole('link', { name: `Otwórz kolekcję ${name}` }),
        ).toHaveCount(0);
    }

    async openRecipe(recipeId: number): Promise<void> {
        await this.page.goto(`/recipes/${recipeId}`);
        await expect(this.page).toHaveURL(new RegExp(`/recipes/${recipeId}-`));
    }

    async addRecipeToPlan(): Promise<void> {
        await this.page.getByRole('button', { name: 'Dodaj do planu' }).last().click();
        await expect(
            this.page.getByRole('button', { name: 'Zobacz listę' }).last(),
        ).toBeVisible();
    }

    async openPlan(): Promise<void> {
        await this.page
            .getByRole('button', { name: /Otwórz mój plan/ })
            .click();
        await expect(
            this.page.getByRole('region', { name: 'Panel Mój plan' }),
        ).toBeVisible();
    }

    async removeRecipeFromPlan(recipeName: string): Promise<void> {
        await this.page
            .getByRole('button', { name: `Usuń z planu: ${recipeName}` })
            .click();
        await expect(
            this.page.getByRole('button', {
                name: `Usuń z planu: ${recipeName}`,
            }),
        ).toHaveCount(0);
    }

    async openShopping(): Promise<void> {
        await this.page.goto('/shopping');
        await expect(
            this.page.getByRole('heading', { name: 'Zakupy' }),
        ).toBeVisible();
    }

    async addManualShoppingItem(text: string): Promise<void> {
        await this.page
            .getByRole('textbox', { name: 'Dodaj pozycję' })
            .fill(text);
        await this.page
            .getByRole('button', { name: 'Dodaj pozycję do listy zakupów' })
            .click();
        await expect(this.page.getByText(text, { exact: true })).toBeVisible();
    }

    async markShoppingItemOwned(text: string): Promise<void> {
        const row = this.page.locator('pych-shopping-list-item').filter({
            has: this.page.getByText(text, { exact: true }),
        });
        const checkbox = row.getByRole('checkbox');
        await checkbox.check();
        await expect(checkbox).toBeChecked();
    }

    async deleteManualShoppingItem(text: string): Promise<void> {
        await this.page
            .getByRole('button', { name: `Usuń: ${text}` })
            .click();
        await expect(
            this.page.getByRole('button', { name: `Usuń: ${text}` }),
        ).toHaveCount(0);
    }
}
