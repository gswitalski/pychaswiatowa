import type { Page } from '@playwright/test';

export class AiFeatureGatingPage {
    readonly textInput;
    readonly nextButton;
    readonly aiImageButton;

    constructor(private readonly page: Page) {
        this.textInput = page.getByLabel('Tekst przepisu');
        this.nextButton = page.getByRole('button', { name: 'Dalej', exact: true });
        this.aiImageButton = page.getByRole('button', {
            name: 'Wygeneruj zdjęcie za pomocą AI',
        });
    }

    async openAssist(): Promise<void> {
        await this.page.goto('/recipes/new/assist');
        await this.page.getByRole('heading', { name: 'Dodaj przepis' }).waitFor();
    }

    async generateDraftFromText(text: string): Promise<void> {
        await this.textInput.fill(text);
        await this.nextButton.click();
    }

    async fillRecipeForImage(name: string): Promise<void> {
        await this.page.getByLabel('Nazwa przepisu').fill(name);
        await this.page.getByLabel('Składnik').fill('500 g pomidorów');
        await this.page.getByRole('button', { name: 'Dodaj', exact: true }).first().click();
        await this.page.getByLabel('Krok').fill('Gotuj do miękkości.');
        await this.page.getByRole('button', { name: 'Dodaj', exact: true }).nth(1).click();
    }

    async openImageGenerator(): Promise<void> {
        await this.aiImageButton.click();
        await this.page
            .getByRole('heading', { name: 'Generuj zdjęcie AI' })
            .waitFor();
    }

    async requestImageGeneration(): Promise<void> {
        await this.page.getByRole('button', { name: 'Generuj', exact: true }).click();
    }
}
