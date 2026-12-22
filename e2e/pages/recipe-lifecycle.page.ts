import { expect, type Page } from '@playwright/test';

export class RecipeLifecyclePage {
    constructor(private readonly page: Page) {}

    async openCreate(): Promise<void> {
        await this.page.goto('/recipes/new');
        await expect(this.page.getByRole('heading', { name: 'Nowy przepis' })).toBeVisible();
    }

    async fillRecipe(name: string, ingredient = '1 szklanka mąki', step = 'Wymieszaj składniki.'): Promise<void> {
        await this.page.getByLabel('Nazwa przepisu').fill(name);
        await this.page.getByLabel('Składnik').fill(ingredient);
        await this.page.getByRole('button', { name: 'Dodaj', exact: true }).first().click();
        await this.page.getByLabel('Krok').fill(step);
        await this.page.getByRole('button', { name: 'Dodaj', exact: true }).nth(1).click();
    }

    async saveCreate(): Promise<void> {
        await this.page.getByRole('button', { name: 'Dodaj przepis', exact: true }).click();
    }

    async openEdit(): Promise<void> {
        await this.page.getByRole('button', { name: 'Edytuj przepis' }).click();
        await expect(this.page).toHaveURL(/\/recipes\/\d+\/edit$/);
        await expect(this.page.getByRole('heading', { name: 'Edytuj przepis' })).toBeVisible();
    }

    async saveEdit(): Promise<void> {
        await this.page.getByRole('button', { name: 'Zapisz zmiany', exact: true }).click();
    }

    async deleteAndConfirm(): Promise<void> {
        await this.page.getByRole('button', { name: 'Usuń przepis' }).click();
        await expect(this.page.getByRole('heading', { name: 'Usuń przepis' })).toBeVisible();
        await this.page.getByRole('button', { name: 'Usuń', exact: true }).click();
    }
}
