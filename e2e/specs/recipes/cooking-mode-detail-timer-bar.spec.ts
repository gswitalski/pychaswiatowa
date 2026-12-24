import { expect, test } from '../../fixtures';
import { CookingModePage, recipeLoadTimeout } from '../../pages/cooking-mode.page';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';
const longSteps = Array.from({ length: 12 }, (_, index) => `Krok numer ${index + 1}.`).join('\n');
const longIngredients = Array.from({ length: 18 }, (_, index) => `- skladnik ${index + 1}`).join('\n');

function remainingSeconds(label: string): number {
    const match = label.trim().match(/^(\d{2}):(\d{2})$/);
    if (!match) return Number.NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

async function readBarRemaining(mode: CookingModePage, name: string): Promise<number> {
    await expect(mode.barRemaining(name)).toHaveText(/^\d{2}:\d{2}$/);
    return remainingSeconds(await mode.barRemaining(name).innerText());
}

test.describe('Szczegóły — pasek timerów gotowania', () => {
    // GWT 1, 4, 7
    test('pasek pokazuje działający timer i otwiera Gotuj na zapamiętanym kroku @PS-177 @smoke @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const variant = await testData.createRecipeVariant(recipe, 'Z malinami');
        const mode = new CookingModePage(page);
        await mode.start(recipe, { variant: variant.id });
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.addTimer('Maliny', 90);
        await mode.leave();
        await expect(page).toHaveURL(mode.path(variant, { variant: variant.id }));
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Maliny').getByText('Maliny', { exact: true })).toBeVisible();
        await expect(mode.barTimerItem('Maliny').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readBarRemaining(mode, 'Maliny')).toBeLessThan(90);
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.timerBar.getByRole('button', { name: /Pauza|Wznów|Zatrzymaj|Zamknij/ })).toHaveCount(0);
        await expect(mode.timerForm).toHaveCount(0);
        await mode.barCook.click();
        await expect(page).toHaveURL(mode.path(variant, { cooking: true, variant: variant.id }));
        await mode.waitUntilReady();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Maliny')).toBeVisible();
    });

    // GWT 2
    test('pasek pokazuje wstrzymany czas i zakończony timer bez wznowienia @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Pauza', 90);
        await mode.pauseTimer('Pauza');
        await expect(mode.timerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();
        await expect(mode.remaining('Pauza')).toHaveText(/^\d{2}:\d{2}$/);
        const frozen = remainingSeconds(await mode.remaining('Pauza').innerText());
        expect(Number.isFinite(frozen)).toBe(true);
        await mode.addTimer('Koniec', 2);
        await expect(mode.timerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await mode.leave();
        await expect(mode.barTimerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();
        expect(await readBarRemaining(mode, 'Pauza')).toBe(frozen);
        const pausedAt = Date.now();
        await expect.poll(async () => Date.now() - pausedAt >= 1500 && await readBarRemaining(mode, 'Pauza') === frozen).toBe(true);
        await expect(mode.barTimerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await expect(mode.barRemaining('Koniec')).toHaveText('00:00');
        await expect(mode.timerBar.getByRole('button', { name: /Wznów|Pauza/ })).toHaveCount(0);
        await mode.barCook.click();
        await mode.waitUntilReady();
        await expect(mode.timerItem('Pauza').getByRole('button', { name: 'Wznów: Pauza' })).toBeVisible();
    });

    // GWT 3–4
    test('pasek zostaje przy górze po przewinięciu i nie zasłania nawigacji @PS-177 @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        const recipe = await testData.createRecipe('user', {
            steps_raw: longSteps,
            ingredients_raw: longIngredients,
        });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Sos', 90);
        await mode.leave();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
        await page.getByText('Krok numer 12.', { exact: true }).scrollIntoViewIfNeeded();
        await expect(mode.timerBar).toBeInViewport();
        await expect(mode.barTimerItem('Sos').getByText('Sos', { exact: true })).toBeVisible();
        await expect(mode.barRemaining('Sos')).toBeVisible();
        await expect(mode.barCook).toBeVisible();
        const planFab = page.getByRole('button', { name: /Otwórz mój plan/ });
        if (await planFab.count()) await expect(planFab).toBeVisible();
        if (isMobile) {
            const nav = page.getByRole('navigation', { name: 'Nawigacja główna' });
            await expect(nav).toBeVisible();
            const barBox = await mode.timerBar.boundingBox();
            const navBox = await nav.boundingBox();
            expect(barBox && navBox && barBox.y + barBox.height <= navBox.y + 2).toBe(true);
        }
        await mode.barCook.click();
        await expect(page).toHaveURL(mode.path(recipe, { cooking: true }));
        await mode.waitUntilReady();
        await expect(mode.step(1, 12)).toBeVisible();
    });

    // GWT 5
    test('zamknięcie zakończonego i Zacznij od nowa zdejmują timer z paska @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Koniec', 2);
        await expect(mode.timerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await mode.leave();
        await expect(mode.barTimerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await mode.barCook.click();
        await mode.waitUntilReady();
        await mode.closeTimer('Koniec');
        await mode.leave();
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.timerBar).toHaveCount(0);

        await mode.enterFromDetails();
        await mode.addTimer('Reset', 90);
        await mode.leave();
        await expect(mode.barTimerItem('Reset')).toBeVisible();
        await mode.enterFromDetails();
        await mode.requestStartOver();
        await mode.confirmStartOver();
        await mode.leave();
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.timerBar).toHaveCount(0);
    });

    // GWT 8
    test('bez timerów paska nie ma, a same wstrzymane albo zakończone go zostawiają @PS-177 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await page.goto(mode.path(recipe));
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
        await expect(mode.timerBar).toHaveCount(0);

        await mode.enterFromDetails();
        await mode.addTimer('Pauza', 90);
        await mode.pauseTimer('Pauza');
        await mode.leave();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();

        await mode.enterFromDetails();
        await mode.stopTimer('Pauza');
        await mode.addTimer('Koniec', 2);
        await expect(mode.timerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await mode.leave();
        await expect(mode.timerBar).toBeVisible(recipeLoadTimeout);
        await expect(mode.barTimerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await expect(mode.barTimerItem('Pauza')).toHaveCount(0);
    });
});
