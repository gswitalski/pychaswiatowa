import { expect, test } from '../../fixtures';
import { CookingModePage } from '../../pages/cooking-mode.page';
import { stubScreenWakeLock } from '../../support/stubs';

test.describe('Gotuj — utrzymanie ekranu', () => {
    // GWT 1, 4
    test('ekran jest utrzymywany dopiero po wejściu w kroki @PS-173 @smoke', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const lock = await stubScreenWakeLock(page);
        await page.goto('/settings');
        await expect(page.getByRole('heading', { name: 'Ustawienia' })).toBeVisible();
        expect(await lock.events()).toEqual([]);
        await page.goto(mode.path(recipe));
        await expect(mode.cook).toBeEnabled();
        expect(await lock.events()).toEqual([]);
        await mode.cook.click();
        await expect(mode.step(1, 2)).toBeVisible();
        await expect.poll(lock.events).toEqual(['screen']);
        await expect(mode.wakeLockWarning).toBeHidden();
    });

    // GWT 2, 4; PS-176 GWT 2
    for (const exit of ['Wyjdź do przepisu', 'Wstecz przeglądarki']) {
        test(`${exit} z kroku 1 zwalnia blokadę mimo timera @PS-173 @PS-176 @mobile`, async ({ userPage: page, testData }) => {
            const recipe = await testData.createRecipe();
            const mode = new CookingModePage(page);
            const lock = await stubScreenWakeLock(page);
            await mode.start(recipe);
            await expect(mode.step(1, 2)).toBeVisible();
            await mode.addTimer('Pieczenie', 600);
            await expect(mode.timers.getByText('Pieczenie')).toBeVisible();
            expect(await lock.events()).toEqual(['screen']);
            if (exit === 'Wyjdź do przepisu') await mode.exit.click();
            else await page.goBack();
            await expect(page).toHaveURL(mode.path(recipe));
            await expect(mode.cook).toBeVisible();
            await expect(page.getByRole('dialog')).toHaveCount(0);
            await expect.poll(lock.events).toEqual(['screen', 'release']);
            await expect(mode.wakeLockWarning).toBeHidden();
        });
    }

    // GWT 3, 5
    test('odmowa utrzymania ekranu nie blokuje gościa na explore @PS-173 @smoke @mobile', async ({ page, testData }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC' });
        const mode = new CookingModePage(page);
        const lock = await stubScreenWakeLock(page, 'denied');
        await mode.start(recipe, { explore: true });
        await expect(page).toHaveURL(mode.path(recipe, { explore: true, cooking: true }));
        await expect(mode.step(1, 2)).toBeVisible();
        await expect(mode.wakeLockWarning).toBeVisible();
        await expect(mode.wakeLockWarning).toHaveAttribute('aria-live', 'polite');
        expect(await lock.events()).toEqual(['screen']);
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(mode.wakeLockWarning).toBeVisible();
        await mode.back.click();
        await expect(mode.step(1, 2)).toBeVisible();
        await mode.exit.click();
        await expect(mode.cook).toBeVisible();
        await expect(mode.wakeLockWarning).toBeHidden();
    });

    // GWT 3, 7
    test('bez API ostrzeżenie wraca po odświeżeniu i pozwala przejść dalej @PS-173 @mobile', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        await stubScreenWakeLock(page, 'unsupported');
        await page.goto(mode.path(recipe, { cooking: true }));
        await expect(mode.wakeLockWarning).toBeVisible();
        await page.reload();
        await expect(mode.step(1, 2)).toBeVisible();
        await expect(mode.wakeLockWarning).toBeVisible();
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(mode.wakeLockWarning).toBeVisible();
    });

    // GWT 5
    test('gość i wszystkie role utrzymują ekran na publicznym przepisie @PS-173', async ({
        page, userPage, premiumPage, adminPage, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC' });
        for (const viewer of [page, userPage, premiumPage, adminPage]) {
            const mode = new CookingModePage(viewer);
            const lock = await stubScreenWakeLock(viewer);
            await mode.start(recipe, { explore: true });
            await expect(mode.step(1, 2)).toBeVisible();
            await expect.poll(lock.events).toEqual(['screen']);
            await expect(mode.wakeLockWarning).toBeHidden();
            await expect(viewer.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
        }
    });

    // GWT 6
    test('przyciski i historia kroków zachowują tę samą blokadę @PS-173 @mobile', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const lock = await stubScreenWakeLock(page);
        await mode.start(recipe);
        await expect(mode.step(1, 2)).toBeVisible();
        await expect.poll(lock.events).toEqual(['screen']);
        for (const [action, step] of [
            [() => mode.next.click(), 2],
            [() => page.goBack(), 1],
            [() => page.goForward(), 2],
            [() => mode.back.click(), 1],
        ] as const) {
            await action();
            await expect(mode.step(step, 2)).toBeVisible();
            expect(await lock.events()).toEqual(['screen']);
            await expect(mode.wakeLockWarning).toBeHidden();
        }
    });

    // GWT 7; PS-176 GWT 1
    test('adres trybu i odświeżenie na zapisanym kroku włączają blokadę @PS-173 @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const lock = await stubScreenWakeLock(page);
        await page.goto(mode.path(recipe, { cooking: true }));
        await expect(mode.step(1, 2)).toBeVisible();
        await expect.poll(lock.events).toEqual(['screen']);
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await page.reload();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect.poll(lock.events).toEqual(['screen']);
        await expect(mode.wakeLockWarning).toBeHidden();
    });

    // GWT 8
    test('powrót karty ponawia blokadę, po odmowie kolejny sukces usuwa ostrzeżenie @PS-173 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const lock = await stubScreenWakeLock(page, 'granted', 'denied', 'granted');
        await mode.start(recipe);
        await expect(mode.step(1, 2)).toBeVisible();
        await expect.poll(lock.events).toEqual(['screen']);
        await lock.setVisibility('hidden');
        expect(await lock.events()).toEqual(['screen', 'release']);
        await lock.setVisibility('visible');
        await expect.poll(lock.events).toEqual(['screen', 'release', 'screen']);
        await expect(mode.wakeLockWarning).toBeVisible();
        await lock.setVisibility('hidden');
        expect(await lock.events()).toEqual(['screen', 'release', 'screen']);
        await lock.setVisibility('visible');
        await expect.poll(lock.events).toEqual(['screen', 'release', 'screen', 'screen']);
        await expect(mode.wakeLockWarning).toBeHidden();
        await expect(mode.step(1, 2)).toBeVisible();
    });
});
