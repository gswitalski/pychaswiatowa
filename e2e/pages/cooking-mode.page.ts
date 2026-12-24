import { expect, type Page } from '@playwright/test';
import type { CreatedRecipe } from '../support/test-data';

/** Pod równoległym obciążeniem GET szczegółów i trybu lokalnie trwa kilka–kilkanaście sekund. */
export const recipeLoadTimeout = { timeout: 20_000 };

export class CookingModePage {
    readonly cook;
    readonly navigation;
    readonly back;
    readonly next;
    readonly exit;
    readonly wakeLockWarning;
    readonly tips;
    readonly ingredients;
    readonly ingredientsColumn;
    readonly ingredientsSection;
    readonly ingredientsPanel;
    readonly hideIngredients;
    readonly showIngredients;
    readonly startOver;
    readonly resetDialog;
    readonly timerBar;
    readonly barCook;
    readonly timers;
    readonly timerForm;
    readonly timerLimit;
    readonly timerDurationError;
    readonly suggestionsTitle;
    readonly suggestions;

    constructor(private readonly page: Page) {
        this.cook = page.getByRole('button', { name: 'Gotuj', exact: true });
        this.navigation = page.getByRole('navigation', { name: 'Nawigacja kroków' });
        this.back = this.navigation.getByRole('button', { name: 'Wstecz' });
        this.next = this.navigation.getByRole('button', { name: 'Dalej' });
        this.exit = page.getByRole('button', { name: 'Wyjdź do przepisu' });
        this.wakeLockWarning = page.getByRole('status').filter({ hasText: 'Ekran może zgasnąć podczas gotowania.' });
        this.tips = page.getByText('Wskazówki', { exact: true });
        this.ingredients = page.getByText('Składniki', { exact: true });
        this.ingredientsColumn = page.getByRole('complementary', { name: 'Składniki' });
        this.ingredientsSection = page.getByRole('group').filter({ has: this.ingredients });
        this.ingredientsPanel = this.ingredientsColumn.or(this.ingredientsSection);
        this.hideIngredients = page.getByRole('button', { name: 'Ukryj składniki' });
        this.showIngredients = page.getByRole('button', { name: 'Pokaż składniki' });
        this.startOver = page.getByRole('button', { name: 'Zacznij od nowa', exact: true });
        this.resetDialog = page.getByRole('dialog', { name: 'Zacząć od nowa?' });
        this.timerBar = page.getByRole('region', { name: 'Aktywne timery gotowania' });
        this.barCook = this.timerBar.getByRole('button', { name: 'Otwórz tryb Gotuj' });
        this.timers = page.getByRole('list', { name: 'Timery gotowania' });
        this.timerForm = page.getByRole('form', { name: 'Dodaj timer' });
        this.timerLimit = page.getByRole('status').filter({ hasText: 'Możesz mieć maksymalnie 5 timerów.' });
        this.timerDurationError = page.getByRole('alert').filter({ hasText: 'Podaj czas większy od zera.' });
        this.suggestionsTitle = page.getByRole('heading', { name: 'Propozycje timerów z kroku' });
        this.suggestions = page.getByRole('list', { name: 'Propozycje timerów z kroku' });
    }

    step(current: number, total: number) {
        return this.page.getByText(`${current} / ${total}`, { exact: true });
    }

    /** Domyślne nazwy z testData.createRecipe są w ASCII. */
    path(recipe: CreatedRecipe, options: { explore?: boolean; cooking?: boolean; variant?: number } = {}): string {
        const slug = recipe.name.toLowerCase().replaceAll(' ', '-');
        const prefix = options.explore ? '/explore' : '';
        const query = options.variant ? `?variant=${options.variant}` : '';
        return `${prefix}/recipes/${recipe.id}-${slug}${options.cooking ? '/cooking' : ''}${query}`;
    }

    async start(recipe: CreatedRecipe, options: { explore?: boolean; variant?: number } = {}): Promise<void> {
        await this.page.goto(this.path(recipe, options));
        await expect(this.cook).toBeVisible(recipeLoadTimeout);
        await this.cook.click();
        await this.waitUntilReady();
    }

    async waitUntilReady(): Promise<void> {
        await expect(this.exit).toBeVisible(recipeLoadTimeout);
    }

    async openCooking(recipe: CreatedRecipe, options: { explore?: boolean; variant?: number } = {}): Promise<void> {
        await this.page.goto(this.path(recipe, { ...options, cooking: true }));
        await this.waitUntilReady();
    }

    async enterFromDetails(): Promise<void> {
        await expect(this.cook).toBeVisible(recipeLoadTimeout);
        await this.cook.click();
        await this.waitUntilReady();
    }

    async leave(): Promise<void> {
        await this.exit.click();
        await expect(this.cook).toBeVisible(recipeLoadTimeout);
    }

    observeRecipeReads(recipe: CreatedRecipe) {
        const reads: { status: number; recordVisit: string | null }[] = [];
        this.page.on('response', (response) => {
            const url = new URL(response.url());
            if (response.request().method() !== 'GET' || url.pathname !== `/functions/v1/recipes/${recipe.id}`) return;
            reads.push({ status: response.status(), recordVisit: url.searchParams.get('record_visit') });
        });
        return reads;
    }

    timerItem(name: string) {
        return this.timers.getByRole('listitem').filter({ has: this.page.getByText(name, { exact: true }) });
    }

    remaining(name: string) {
        return this.timerItem(name).getByText(/^\d{2}:\d{2}$/);
    }

    barTimerItem(name: string) {
        return this.timerBar.getByRole('listitem').filter({ has: this.page.getByText(name, { exact: true }) });
    }

    barRemaining(name: string) {
        return this.barTimerItem(name).getByText(/^\d{2}:\d{2}$/);
    }

    async fillTimer(name: string, seconds: string): Promise<void> {
        await this.timerForm.getByLabel('Nazwa timera').fill(name);
        await this.timerForm.getByLabel('Czas w sekundach').fill(seconds);
    }

    async submitTimer(): Promise<void> {
        await this.timerForm.getByRole('button', { name: 'Dodaj timer' }).click();
    }

    async addTimer(name: string, seconds: number): Promise<void> {
        await this.fillTimer(name, String(seconds));
        await this.submitTimer();
    }

    async pauseTimer(name: string): Promise<void> {
        await this.timerItem(name).getByRole('button', { name: `Pauza: ${name}` }).click();
    }

    async resumeTimer(name: string): Promise<void> {
        await this.timerItem(name).getByRole('button', { name: `Wznów: ${name}` }).click();
    }

    async stopTimer(name: string): Promise<void> {
        await this.timerItem(name).getByRole('button', { name: `Zatrzymaj: ${name}` }).click();
    }

    async closeTimer(name: string): Promise<void> {
        await this.timerItem(name).getByRole('button', { name: `Zamknij: ${name}` }).click();
    }

    suggestionForm(fragment: string, timeLabel: string) {
        return this.page.getByRole('form', { name: `${fragment} · ${timeLabel}` });
    }

    suggestionItem(fragment: string, timeLabel: string) {
        return this.suggestions.getByRole('listitem').filter({ has: this.suggestionForm(fragment, timeLabel) });
    }

    startSuggestionButton(name: string) {
        return this.page.getByRole('button', { name: `Uruchom timer: ${name}` });
    }

    async fillSuggestion(fragment: string, timeLabel: string, name: string, seconds: string): Promise<void> {
        const form = this.suggestionForm(fragment, timeLabel);
        await form.getByLabel('Nazwa propozycji').fill(name);
        await form.getByLabel('Czas propozycji (s)').fill(seconds);
    }

    async startSuggestion(name: string): Promise<void> {
        await this.startSuggestionButton(name).click();
    }

    async requestStartOver(): Promise<void> {
        await this.startOver.click();
    }

    async confirmStartOver(): Promise<void> {
        await this.resetDialog.getByRole('button', { name: 'Zacznij od nowa' }).click();
    }

    async cancelStartOver(): Promise<void> {
        await this.resetDialog.getByRole('button', { name: 'Anuluj' }).click();
    }
}
