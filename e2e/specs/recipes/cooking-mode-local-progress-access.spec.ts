import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { CookingModePage } from '../../pages/cooking-mode.page';
import { analyticsEvents } from '../../support/stubs';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';

function remainingSeconds(label: string): number {
    const [minutes, seconds] = label.trim().split(':').map(Number);
    return minutes * 60 + seconds;
}

async function readRemaining(mode: CookingModePage, name: string): Promise<number> {
    return remainingSeconds(await mode.remaining(name).innerText());
}

test.describe('Gotuj — zapis postępu dla ról i pomiaru', () => {
    // GWT 13
    test('gość i każda rola przywracają ten sam zapis publicznego przepisu @PS-176 @mobile', async ({
        page, userPage, premiumPage, adminPage, testData,
    }) => {
        test.setTimeout(60_000);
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
            await expect(viewer.page.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
            await mode.next.click();
            await expect(mode.step(2, 3)).toBeVisible();
            await mode.addTimer('Rola', 90);
            await viewer.page.reload();
            await mode.waitUntilReady();
            await expect(mode.step(2, 3)).toBeVisible();
            await expect(mode.timerItem('Rola').getByText('Działa', { exact: true })).toBeVisible();
            await expect.poll(() => readRemaining(mode, 'Rola')).toBeLessThan(90);
        }

        const owner = new CookingModePage(userPage);
        await owner.leave();
        await owner.openCooking(recipe, { explore: true });
        await expect(owner.step(2, 3)).toBeVisible();
        await expect(owner.timerItem('Rola')).toBeVisible();
    });

    // GWT 14 — wpis GA w usłudze zostaje ręczny; tu lokalna kolejka gtag.
    test('GA wysyła zdarzenie otwarcia także przy powrocie do zapisanego kroku @PS-176', async ({
        page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC' });
        const mode = new CookingModePage(page);
        const events = () => analyticsEvents(page, 'recipe_cooking_mode_open');
        const expected = [{ recipe_id: recipe.id, variant_id: recipe.id }];
        await mode.start(recipe, { explore: true });
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        expect(await events()).toEqual(expected);
        await page.reload();
        await mode.waitUntilReady();
        await expect(mode.step(2, 2)).toBeVisible();
        expect(await events()).toEqual(expected);
        await mode.leave();
        await mode.enterFromDetails();
        await expect(mode.step(2, 2)).toBeVisible();
        expect(await events()).toEqual([...expected, ...expected]);
    });
});
