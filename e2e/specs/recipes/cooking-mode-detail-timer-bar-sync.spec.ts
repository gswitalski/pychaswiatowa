import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { CookingModePage, recipeLoadTimeout } from '../../pages/cooking-mode.page';
import { LoginPage } from '../../pages/login.page';
import { analyticsEvents, stubTimerSignals } from '../../support/stubs';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';

function remainingSeconds(label: string): number {
    const match = label.trim().match(/^(\d{2}):(\d{2})$/);
    if (!match) return Number.NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

async function readBarRemaining(mode: CookingModePage, name: string): Promise<number> {
    await expect(mode.barRemaining(name)).toHaveText(/^\d{2}:\d{2}$/);
    return remainingSeconds(await mode.barRemaining(name).innerText());
}

test.describe('Szczegóły — pasek timerów: zapis, sygnał i notatka', () => {
    // GWT 10
    test('odświeżenie, login i druga karta czytają ten sam pasek i zegar @PS-177 @mobile', async ({
        page, testData,
    }) => {
        test.setTimeout(60_000);
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', steps_raw: steps });
        const account = await testData.createUser('user');
        const mode = new CookingModePage(page);
        await mode.start(recipe, { explore: true });
        await mode.addTimer('Sos', 90);
        await mode.addTimer('Lody', 90);
        await mode.pauseTimer('Lody');
        await expect(mode.remaining('Lody')).toHaveText(/^\d{2}:\d{2}$/);
        const frozen = remainingSeconds(await mode.remaining('Lody').innerText());
        expect(Number.isFinite(frozen)).toBe(true);
        await mode.leave();
        await expect(mode.barTimerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readBarRemaining(mode, 'Sos')).toBeLessThan(90);

        await page.reload();
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readBarRemaining(mode, 'Sos')).toBeLessThan(90);
        await expect(mode.barTimerItem('Lody').getByText('Wstrzymany', { exact: true })).toBeVisible();
        expect(await readBarRemaining(mode, 'Lody')).toBe(frozen);

        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(account.email, account.password);
        await expect(page).toHaveURL(/\/dashboard/);
        await page.goto(mode.path(recipe));
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Sos')).toBeVisible(recipeLoadTimeout);
        await expect.poll(() => readBarRemaining(mode, 'Sos')).toBeLessThan(90);
        expect(await readBarRemaining(mode, 'Lody')).toBe(frozen);
        await new AppShell(page).logout();
        await page.goto(mode.path(recipe, { explore: true }));
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Sos')).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Lody').getByText('Wstrzymany', { exact: true })).toBeVisible();

        const otherPage = await page.context().newPage();
        const second = new CookingModePage(otherPage);
        await otherPage.goto(second.path(recipe, { explore: true }));
        await expect(second.cook).toBeVisible(recipeLoadTimeout);
        await expect(second.barTimerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readBarRemaining(second, 'Sos')).toBeLessThan(90);
        expect(await readBarRemaining(second, 'Lody')).toBe(frozen);
        await otherPage.close();
    });

    // GWT 11 — dźwięk, wibracja i zgaszony ekran zostają ręczne; tu stub sygnału i karty w tle.
    test('koniec na szczegółach oznacza timer, a karta w tle nie gra spóźnionego sygnału @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const signals = await stubTimerSignals(page);
        await mode.start(recipe);
        await mode.addTimer('Koniec', 2);
        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(mode.barTimerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await expect.poll(signals.events).toEqual(['sound', 'vibrate']);

        await mode.enterFromDetails();
        await mode.closeTimer('Koniec');
        await mode.addTimer('Tło', 4);
        await mode.leave();
        await expect(mode.barTimerItem('Tło')).toBeVisible(recipeLoadTimeout);
        await signals.setVisibility('hidden');
        const hiddenAt = Date.now();
        await expect.poll(async () => Date.now() - hiddenAt >= 4500).toBe(true);
        expect(await signals.events()).toEqual(['sound', 'vibrate']);
        await signals.setVisibility('visible');
        await expect(mode.barTimerItem('Tło').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual(['sound', 'vibrate']);
    });

    // GWT 12
    test('inne strony nie pokazują globalnego paska, a sygnał gra przy otwartej karcie @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const signals = await stubTimerSignals(page);
        await mode.start(recipe);
        await mode.addTimer('Poza', 6);
        await expect(mode.timerBar).toHaveCount(0);
        await mode.leave();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);

        await page.goto('/shopping');
        await expect(mode.timerBar).toHaveCount(0);
        await expect.poll(signals.events).toEqual(['sound', 'vibrate']);
        for (const path of ['/dashboard', '/collections', '/cookbooks', '/explore']) {
            await page.goto(path);
            await expect(mode.timerBar).toHaveCount(0);
        }
        await page.goto(mode.path(recipe));
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Poza').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual([]);
    });

    // GWT 15
    test('zejście z paska przy niezapisanej notatce pyta tak samo jak Gotuj @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Notatka', 90);
        await mode.leave();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);

        await page.getByRole('button', { name: 'Dodaj notatkę' }).click();
        await page.getByRole('textbox', { name: 'Moja notatka' }).fill('Szkic bez zapisu');
        const dialog = page.getByRole('dialog', { name: 'Niezapisane zmiany' });
        await mode.cook.click();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByText('Masz niezapisaną notatkę. Jeśli opuścisz stronę, zmiany przepadną.')).toBeVisible();
        await dialog.getByRole('button', { name: 'Zostań' }).click();
        await expect(dialog).toHaveCount(0);
        await expect(page).toHaveURL(mode.path(recipe));

        await mode.barCook.click();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByText('Masz niezapisaną notatkę. Jeśli opuścisz stronę, zmiany przepadną.')).toBeVisible();
        await dialog.getByRole('button', { name: 'Opuść' }).click();
        await expect(page).toHaveURL(mode.path(recipe, { cooking: true }));
        await mode.waitUntilReady();
        await expect(mode.step(1, 3)).toBeVisible();
    });

    // GWT 16 — wpis w bazie zostaje ręczny; tu parametr odczytu szczegółów.
    test('wejście na szczegóły nadal rejestruje wizytę i nie dodaje zdarzenia paska @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const reads = mode.observeRecipeReads(recipe);
        await mode.start(recipe);
        await mode.addTimer('Pomiar', 90);
        await mode.leave();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
        expect(reads.map((read) => read.recordVisit)).toEqual([null, 'false', null]);
        expect(await analyticsEvents(page, 'recipe_cooking_mode_open')).toEqual([
            { recipe_id: recipe.id, variant_id: recipe.id },
        ]);
    });
});
