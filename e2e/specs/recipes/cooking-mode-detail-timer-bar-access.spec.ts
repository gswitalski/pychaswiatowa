import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { CookingModePage, recipeLoadTimeout } from '../../pages/cooking-mode.page';
import { stubFunction } from '../../support/stubs';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';
const progressKey = 'pycha:cooking-mode:progress:v1';

function remainingSeconds(label: string): number {
    const match = label.trim().match(/^(\d{2}):(\d{2})$/);
    if (!match) return Number.NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

async function readBarRemaining(mode: CookingModePage, name: string): Promise<number> {
    await expect(mode.barRemaining(name)).toHaveText(/^\d{2}:\d{2}$/);
    return remainingSeconds(await mode.barRemaining(name).innerText());
}

async function seedRunningTimer(page: Page, recipeId: number, name: string): Promise<void> {
    await page.addInitScript(({ key, id, timerName }) => {
        const current = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
        current[String(id)] = {
            item: 1,
            timers: [{
                id: `seed-${id}`,
                name: timerName,
                remainingMs: 90_000,
                status: 'running',
                startedAt: Date.now(),
                finishedSignalPlayed: false,
                soundFailed: false,
                vibrationFailed: false,
            }],
        };
        localStorage.setItem(key, JSON.stringify(current));
    }, { key: progressKey, id: recipeId, timerName: name });
}

test.describe('Szczegóły — pasek timerów: warianty, role i dostęp', () => {
    // GWT 6
    test('pasek znika na innym wariancie i przepisie, a timer A liczy dalej @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(60_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const variant = await testData.createRecipeVariant(recipe, 'Z malinami');
        const other = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Baza', 90);
        await mode.leave();
        await expect(mode.barTimerItem('Baza')).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Baza').getByText('Działa', { exact: true })).toBeVisible();
        const started = await readBarRemaining(mode, 'Baza');
        expect(Number.isFinite(started)).toBe(true);

        await page.getByRole('tab', { name: 'Z malinami' }).click();
        await expect(page.getByRole('tab', { name: 'Z malinami', selected: true })).toBeVisible(recipeLoadTimeout);
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.timerBar).toHaveCount(0);

        await page.goto(mode.path(other));
        await expect(page.getByRole('heading', { name: other.name })).toBeVisible(recipeLoadTimeout);
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.timerBar).toHaveCount(0);

        await page.goto(mode.path(recipe));
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Baza')).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Baza').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readBarRemaining(mode, 'Baza')).toBeLessThan(started);
    });

    // GWT 9
    test('gość i każda rola widzą ten sam pasek publicznego przepisu @PS-177 @mobile', async ({
        page, userPage, premiumPage, adminPage, testData,
    }) => {
        test.setTimeout(90_000);
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', steps_raw: steps });
        const viewers: { page: Page; explore: boolean }[] = [
            { page, explore: true },
            { page: userPage, explore: false },
            { page: premiumPage, explore: true },
            { page: adminPage, explore: true },
        ];
        for (const viewer of viewers) {
            const mode = new CookingModePage(viewer.page);
            await mode.start(recipe, { explore: viewer.explore });
            await expect(mode.step(1, 3)).toBeVisible();
            await expect(viewer.page.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
            await mode.addTimer('Rola', 90);
            await mode.leave();
            await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
            await expect(mode.barTimerItem('Rola').getByText('Działa', { exact: true })).toBeVisible();
            await expect(mode.cook).toBeVisible(recipeLoadTimeout);
            await expect(mode.barCook).toBeEnabled();
            await expect(viewer.page.getByRole('button', { name: 'Otwórz tryb Gotuj' })).toBeVisible();
        }
    });

    // GWT 13
    test('bez kroków item pasek może pokazać timer, a wejście zostaje zablokowane @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: '# Ciasto\n# Krem' });
        const mode = new CookingModePage(page);
        await seedRunningTimer(page, recipe.id, 'Zapis');
        await page.goto(mode.path(recipe));
        await expect(page.getByText('Brak kroków do gotowania.', { exact: true })).toBeVisible(recipeLoadTimeout);
        await expect(mode.cook).toBeDisabled();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Zapis')).toBeVisible();
        await expect(mode.barCook).toBeDisabled();
        await mode.barCook.click({ force: true });
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(mode.navigation).toHaveCount(0);
    });

    // GWT 14
    test('ładowanie, błąd i brak dostępu chowają pasek, a zapis wraca po dostępie @PS-177 @mobile', async ({
        page, userPage, testData,
    }) => {
        test.setTimeout(60_000);
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', steps_raw: steps });
        const owner = new CookingModePage(userPage);
        await owner.start(recipe);
        await owner.addTimer('Dostęp', 90);
        await owner.leave();
        await expect(owner.barTimerItem('Dostęp')).toBeVisible(recipeLoadTimeout);

        let release: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
            release = resolve;
        });
        await userPage.route(`**/functions/v1/recipes/${recipe.id}**`, async (route) => {
            if (route.request().method() !== 'GET') {
                await route.fallback();
                return;
            }
            await held;
            await route.continue();
        });
        const loading = userPage.goto(owner.path(recipe));
        await expect(userPage.getByText('Ładowanie przepisu...')).toBeVisible();
        await expect(owner.timerBar).toHaveCount(0);
        release();
        await loading;
        await expect(owner.barTimerItem('Dostęp')).toBeVisible(recipeLoadTimeout);
        await userPage.unroute(`**/functions/v1/recipes/${recipe.id}**`);

        await stubFunction(userPage, `recipes/${recipe.id}`, {
            method: 'GET',
            status: 500,
            json: { error: 'fail' },
        });
        await userPage.reload();
        await expect(userPage.getByRole('heading', { name: 'Wystąpił błąd' })).toBeVisible();
        await expect(owner.timerBar).toHaveCount(0);
        await userPage.unroute(`**/functions/v1/recipes/${recipe.id}**`);
        await userPage.goto(owner.path(recipe));
        await expect(owner.barTimerItem('Dostęp')).toBeVisible(recipeLoadTimeout);

        const guest = new CookingModePage(page);
        await seedRunningTimer(page, recipe.id, 'Gość');
        await page.goto(guest.path(recipe, { explore: true }));
        await expect(guest.barTimerItem('Gość')).toBeVisible(recipeLoadTimeout);
        const api = await testData.api('user');
        expect((await api.request('PUT', `recipes/${recipe.id}`, { visibility: 'PRIVATE' })).status).toBe(200);
        await page.reload();
        await expect(page.getByText(/Ten przepis nie został znaleziony lub jest prywatny/)).toBeVisible();
        await expect(guest.timerBar).toHaveCount(0);
        expect((await api.request('PUT', `recipes/${recipe.id}`, { visibility: 'PUBLIC' })).status).toBe(200);
        await page.reload();
        await expect(guest.barTimerItem('Gość')).toBeVisible(recipeLoadTimeout);
    });
});
