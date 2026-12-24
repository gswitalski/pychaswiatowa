import { expect, test } from '../../fixtures';
import { CookingModePage, recipeLoadTimeout } from '../../pages/cooking-mode.page';
import { stubTimerSignals } from '../../support/stubs';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';

function remainingSeconds(label: string): number {
    const [minutes, seconds] = label.trim().split(':').map(Number);
    return minutes * 60 + seconds;
}

async function readRemaining(mode: CookingModePage, name: string): Promise<number> {
    return remainingSeconds(await mode.remaining(name).innerText());
}

test.describe('Gotuj — zapis postępu między kartami i sygnał poza trybem', () => {
    // GWT 9 — dźwięk i wibracja przez stub; prawdziwy głośnik i haptyka zostają ręczne.
    test('sygnał końca gra poza trybem w otwartej karcie, także na innym przepisie @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const other = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const signals = await stubTimerSignals(page);
        await mode.start(recipe);
        await mode.addTimer('Koniec', 2);
        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect.poll(signals.events).toEqual(['sound', 'vibrate']);

        await mode.start(recipe);
        await mode.addTimer('Drugi', 4);
        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await page.goto(mode.path(other));
        await expect(page.getByRole('heading', { name: other.name })).toBeVisible(recipeLoadTimeout);
        await expect.poll(signals.events).toEqual(['sound', 'vibrate']);
        await mode.openCooking(recipe);
        await expect(mode.timerItem('Drugi').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual([]);
    });

    // GWT 10 — zgaszony ekran zostaje ręczny; tu karta w tle przez stub visibility.
    test('karta w tle poza trybem kończy timer bez spóźnionego sygnału @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const signals = await stubTimerSignals(page);
        await mode.start(recipe);
        await mode.addTimer('Tło', 2);
        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await signals.setVisibility('hidden');
        const hiddenAt = Date.now();
        await expect.poll(async () => Date.now() - hiddenAt >= 2500).toBe(true);
        expect(await signals.events()).toEqual([]);
        await signals.setVisibility('visible');
        expect(await signals.events()).toEqual([]);
        await mode.enterFromDetails();
        await expect(mode.timerItem('Tło').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual([]);
    });

    // GWT 11
    test('druga karta czyta ten sam krok, timer i reset bez ręcznego odświeżenia @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const first = new CookingModePage(page);
        await first.start(recipe);
        await first.next.click();
        await expect(first.step(2, 3)).toBeVisible();
        await first.addTimer('Wspólny', 90);
        await expect(first.timerItem('Wspólny')).toBeVisible();

        const otherPage = await page.context().newPage();
        const second = new CookingModePage(otherPage);
        await second.openCooking(recipe);
        await expect(second.step(2, 3)).toBeVisible();
        await expect(second.timerItem('Wspólny').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(second, 'Wspólny')).toBeLessThan(90);

        await first.next.click();
        await expect(first.step(3, 3)).toBeVisible();
        await expect(second.step(3, 3)).toBeVisible();
        await first.pauseTimer('Wspólny');
        await expect(second.timerItem('Wspólny').getByText('Wstrzymany', { exact: true })).toBeVisible();

        await first.requestStartOver();
        await first.confirmStartOver();
        await expect(first.step(1, 3)).toBeVisible();
        await expect(first.timers).toHaveCount(0);
        await expect(second.step(1, 3)).toBeVisible();
        await expect(second.timers).toHaveCount(0);
        await otherPage.close();
    });
});
