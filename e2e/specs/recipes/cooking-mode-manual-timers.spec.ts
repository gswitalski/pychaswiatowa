import { expect, test } from '../../fixtures';
import { CookingModePage } from '../../pages/cooking-mode.page';
import { stubTimerSignals } from '../../support/stubs';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';

function remainingSeconds(label: string): number {
    const [minutes, seconds] = label.trim().split(':').map(Number);
    return minutes * 60 + seconds;
}

async function readRemaining(mode: CookingModePage, name: string): Promise<number> {
    return remainingSeconds(await mode.remaining(name).innerText());
}

test.describe('Gotuj — ręczne timery', () => {
    // GWT 1–3
    test('timer startuje, liczy przy zmianie kroku i wznawia od pozostałego czasu @PS-174 @smoke @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps, tips_raw: 'Schłódź owoce.' });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.step(1, 3)).toBeVisible();
        await mode.addTimer('Sos', 90);
        await expect(mode.timerItem('Sos')).toBeVisible();
        await expect(mode.timerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(mode, 'Sos')).toBeLessThan(90);

        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Sos')).toBeVisible();
        await page.goBack();
        await expect(mode.step(1, 3)).toBeVisible();
        await expect(mode.timerItem('Sos')).toBeVisible();
        await page.goForward();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.tips.click();
        await expect(page.getByText('Schłódź owoce.', { exact: true })).toBeVisible();
        await expect(mode.timerItem('Sos')).toBeVisible();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await expect(mode.timerItem('Sos')).toBeVisible();

        await mode.pauseTimer('Sos');
        await expect(mode.timerItem('Sos').getByText('Wstrzymany', { exact: true })).toBeVisible();
        const frozen = await readRemaining(mode, 'Sos');
        const pausedAt = Date.now();
        await expect.poll(async () => Date.now() - pausedAt >= 1500 && await readRemaining(mode, 'Sos') === frozen).toBe(true);
        await mode.resumeTimer('Sos');
        await expect(mode.timerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(mode, 'Sos')).toBeLessThan(frozen);
    });

    // GWT 4
    test('zatrzymanie i zamknięcie zdejmuje timer działający, wstrzymany i zakończony @PS-174 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Działa', 90);
        await mode.addTimer('Pauza', 90);
        await mode.addTimer('Koniec', 2);
        await mode.pauseTimer('Pauza');
        await expect(mode.timerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await mode.stopTimer('Działa');
        await expect(mode.timerItem('Działa')).toHaveCount(0);
        await mode.stopTimer('Pauza');
        await expect(mode.timerItem('Pauza')).toHaveCount(0);
        await mode.closeTimer('Koniec');
        await expect(mode.timers).toHaveCount(0);
        await expect(page.getByRole('dialog')).toHaveCount(0);
    });

    // GWT 5
    test('szósty timer nie powstaje, dopóki na liście jest pięć wpisów z zakończonym @PS-174 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.addTimer('Koniec', 2);
        await expect(mode.timerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        for (const name of ['A', 'B', 'C', 'D']) await mode.addTimer(name, 90);
        await expect(mode.timers.getByRole('listitem')).toHaveCount(5);
        await expect(mode.timerLimit).toBeVisible();
        await mode.addTimer('Szósty', 90);
        await expect(mode.timerItem('Szósty')).toHaveCount(0);
        await expect(mode.timers.getByRole('listitem')).toHaveCount(5);
        await mode.closeTimer('Koniec');
        await expect(mode.timerLimit).toHaveCount(0);
        await mode.addTimer('Szósty', 90);
        await expect(mode.timerItem('Szósty')).toBeVisible();
    });

    // GWT 6 — dźwięk i wibracja przez stub; prawdziwy głośnik i haptyka zostają ręczne.
    test('koniec na wierzchu oznacza timer jako zakończony i próbuje sygnału @PS-174 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const signals = await stubTimerSignals(page);
        await mode.start(recipe);
        await mode.addTimer('Koniec', 2);
        await expect(mode.timerItem('Koniec').getByText('Zakończony', { exact: true })).toBeVisible();
        await expect.poll(signals.events).toEqual(['sound', 'vibrate']);
        await expect(mode.timerItem('Koniec').getByRole('button', { name: 'Zamknij: Koniec' })).toBeVisible();
        await expect(mode.timerItem('Koniec').getByRole('button', { name: 'Wznów: Koniec' })).toHaveCount(0);
    });

    // GWT 7
    test('karta w tle kończy timer bez spóźnionego sygnału @PS-174 @mobile', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const signals = await stubTimerSignals(page);
        await mode.start(recipe);
        await mode.addTimer('Tło', 2);
        await signals.setVisibility('hidden');
        await expect(mode.timerItem('Tło').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual([]);
        await signals.setVisibility('visible');
        await expect(mode.timerItem('Tło').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual([]);
    });

    // GWT 9–10; PS-176 GWT 1–3
    test('wyjście z timerem jest natychmiastowe, a Gotuj wraca do zapisanego kroku i czasu @PS-174 @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.exit.click();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(page.getByRole('dialog')).toHaveCount(0);

        await mode.cook.click();
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.addTimer('Sos', 90);
        await mode.exit.click();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(mode.timerBar.getByText('Sos')).toBeVisible();
        await expect.poll(async () => remainingSeconds(await mode.timerBar.getByText(/^\d{2}:\d{2}$/).innerText())).toBeLessThan(90);
        await mode.cook.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(mode, 'Sos')).toBeLessThan(90);

        await mode.back.click();
        await expect(mode.step(1, 3)).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(mode.timerBar.getByText('Sos')).toBeVisible();
    });

    // GWT 11
    test('gość i każda rola mają te same timery na publicznym przepisie @PS-174', async ({
        page, userPage, premiumPage, adminPage, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', steps_raw: steps });
        for (const viewer of [page, userPage, premiumPage, adminPage]) {
            const mode = new CookingModePage(viewer);
            await mode.start(recipe, { explore: true });
            await expect(mode.step(1, 3)).toBeVisible();
            await expect(viewer.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
            await mode.addTimer('Gość', 90);
            await expect(mode.timerItem('Gość').getByText('Działa', { exact: true })).toBeVisible();
            await mode.pauseTimer('Gość');
            await expect(mode.timerItem('Gość').getByText('Wstrzymany', { exact: true })).toBeVisible();
            await mode.resumeTimer('Gość');
            await mode.stopTimer('Gość');
            await expect(mode.timers).toHaveCount(0);
        }
        const owner = new CookingModePage(userPage);
        await owner.start(recipe);
        await expect(userPage).toHaveURL(owner.path(recipe, { cooking: true }));
        await owner.addTimer('Właściciel', 90);
        await expect(owner.timerItem('Właściciel')).toBeVisible();
    });

    // GWT 12–13; PS-176 GWT 1
    test('pusta nazwa dostaje Krok N, zły czas blokuje start, a odświeżenie przywraca zapis @PS-174 @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.fillTimer('   ', '45');
        await mode.submitTimer();
        await expect(mode.timerItem('Krok 2')).toBeVisible();
        await expect(mode.timerItem('Krok 2').getByText('Działa', { exact: true })).toBeVisible();

        for (const duration of ['', '0']) {
            await mode.fillTimer('Zły czas', duration);
            await mode.submitTimer();
            await expect(mode.timerDurationError).toBeVisible();
            await expect(mode.timerItem('Zły czas')).toHaveCount(0);
        }
        await mode.fillTimer('Zły czas', '-3');
        await mode.submitTimer();
        await expect(mode.timerItem('Zły czas')).toHaveCount(0);
        await expect(mode.timerItem('Krok 2')).toBeVisible();

        await page.reload();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(page).toHaveURL(mode.path(recipe, { cooking: true }));
        await expect(mode.timerItem('Krok 2')).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0);
    });
});
