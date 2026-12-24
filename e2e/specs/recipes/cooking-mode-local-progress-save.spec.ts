import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { CookingModePage, recipeLoadTimeout } from '../../pages/cooking-mode.page';
import { LoginPage } from '../../pages/login.page';
import { stubTimerSignals } from '../../support/stubs';

const steps = 'Obierz owoce.\nPokrój owoce.\nPodaj na talerzu.';

function remainingSeconds(label: string): number {
    const [minutes, seconds] = label.trim().split(':').map(Number);
    return minutes * 60 + seconds;
}

async function readRemaining(mode: CookingModePage, name: string): Promise<number> {
    return remainingSeconds(await mode.remaining(name).innerText());
}

async function expectRunning(mode: CookingModePage, name: string, startedAt: number): Promise<void> {
    await expect(mode.timerItem(name).getByText('Działa', { exact: true })).toBeVisible();
    await expect.poll(() => readRemaining(mode, name)).toBeLessThan(startedAt);
}

test.describe('Gotuj — lokalny zapis kroku i timerów', () => {
    // GWT 1, 3, 12
    test('odświeżenie, adres trybu i ponowne Gotuj przywracają krok 3 i czas z zegara @PS-176 @smoke @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        const cookingPath = mode.path(recipe, { cooking: true });
        await mode.start(recipe);
        await mode.next.click();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await mode.addTimer('Sos', 90);
        await expectRunning(mode, 'Sos', 90);
        await expect(page).toHaveURL(cookingPath);

        await page.reload();
        await mode.waitUntilReady();
        await expect(mode.step(3, 3)).toBeVisible();
        await expect(page).toHaveURL(cookingPath);
        await expectRunning(mode, 'Sos', 90);

        await mode.openCooking(recipe);
        await expect(mode.step(3, 3)).toBeVisible();
        await expectRunning(mode, 'Sos', 90);

        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(page.getByRole('dialog')).toHaveCount(0);
        const afterExit = Date.now();
        await expect.poll(async () => Date.now() - afterExit >= 1500).toBe(true);
        await mode.enterFromDetails();
        await expect(mode.step(3, 3)).toBeVisible();
        await expectRunning(mode, 'Sos', 90);

        await page.goBack();
        await expect(mode.step(2, 3)).toBeVisible();
        await page.goBack();
        await expect(mode.step(1, 3)).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(mode.cook).toBeVisible(recipeLoadTimeout);
    });

    // GWT 2, 5
    test('wstrzymany timer zostaje wstrzymany po odświeżeniu, wyjściu i nowej karcie @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.addTimer('Pauza', 90);
        await mode.pauseTimer('Pauza');
        await expect(mode.timerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();
        const frozen = await readRemaining(mode, 'Pauza');
        const pausedAt = Date.now();
        await expect.poll(async () => Date.now() - pausedAt >= 1500 && await readRemaining(mode, 'Pauza') === frozen).toBe(true);

        await page.reload();
        await mode.waitUntilReady();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();
        expect(await readRemaining(mode, 'Pauza')).toBe(frozen);

        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await mode.enterFromDetails();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();
        expect(await readRemaining(mode, 'Pauza')).toBe(frozen);

        const context = page.context();
        await page.close();
        const next = await context.newPage();
        const restored = new CookingModePage(next);
        await restored.openCooking(recipe);
        await expect(restored.step(2, 3)).toBeVisible();
        await expect(restored.timerItem('Pauza').getByText('Wstrzymany', { exact: true })).toBeVisible();
        expect(await readRemaining(restored, 'Pauza')).toBe(frozen);
        await restored.resumeTimer('Pauza');
        await expect(restored.timerItem('Pauza').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(restored, 'Pauza')).toBeLessThan(frozen);
    });

    // GWT 4
    test('zamknięcie karty liczy timer z zegara i nie odtwarza spóźnionego sygnału @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.next.click();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await mode.addTimer('Długi', 90);
        await mode.addTimer('Krótki', 2);
        await expectRunning(mode, 'Długi', 90);

        const context = page.context();
        await page.close();
        const closedAt = Date.now();
        const next = await context.newPage();
        const signals = await stubTimerSignals(next);
        await expect.poll(async () => Date.now() - closedAt >= 2500).toBe(true);
        const restored = new CookingModePage(next);
        await restored.openCooking(recipe);
        await expect(restored.step(3, 3)).toBeVisible();
        await expectRunning(restored, 'Długi', 90);
        await expect(restored.timerItem('Krótki').getByText('Zakończony', { exact: true })).toBeVisible();
        expect(await signals.events()).toEqual([]);
    });

    // GWT 6 — wylogowanie unieważnia sesję globalnie, więc konto jest tymczasowe.
    test('logowanie i wylogowanie zostawiają ten sam krok i te same timery @PS-176 @mobile', async ({
        page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', steps_raw: steps });
        const account = await testData.createUser('user');
        const mode = new CookingModePage(page);
        await mode.start(recipe, { explore: true });
        await mode.next.click();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await mode.addTimer('Sos', 90);
        await expectRunning(mode, 'Sos', 90);
        await mode.leave();

        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(account.email, account.password);
        await expect(page).toHaveURL(/\/dashboard/);
        await mode.start(recipe);
        await expect(mode.step(3, 3)).toBeVisible();
        await expectRunning(mode, 'Sos', 90);
        await mode.leave();
        await new AppShell(page).logout();

        await mode.start(recipe, { explore: true });
        await expect(mode.step(3, 3)).toBeVisible();
        await expectRunning(mode, 'Sos', 90);
        await expect(page.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
    });

    // GWT 7
    test('Gotuj wariantu B startuje od kroku 1 albo wraca do zapisu B, a timery A zostają @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const variant = await testData.createRecipeVariant(recipe, 'Z malinami');
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.next.click();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await mode.addTimer('Baza', 90);
        await expect(mode.timerItem('Baza')).toBeVisible();
        await mode.leave();

        await page.goto(mode.path(recipe, { variant: variant.id }));
        await expect(page.getByRole('tab', { name: 'Z malinami', selected: true })).toBeVisible(recipeLoadTimeout);
        await mode.enterFromDetails();
        await expect(mode.step(1, 3)).toBeVisible();
        await expect(mode.timers).toHaveCount(0);
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.addTimer('Wariant', 90);
        await mode.leave();

        await mode.enterFromDetails();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Wariant')).toBeVisible();
        await expect(mode.timerItem('Baza')).toHaveCount(0);
        await mode.leave();

        await page.goto(mode.path(recipe));
        await mode.enterFromDetails();
        await expect(mode.step(3, 3)).toBeVisible();
        await expect(mode.timerItem('Baza')).toBeVisible();
        await expect(mode.timerItem('Wariant')).toHaveCount(0);
    });

    // GWT 8
    test('Zacznij od nowa pyta, anulowanie zostawia stan, potwierdzenie czyści tylko ten wariant @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { steps_raw: steps });
        const variant = await testData.createRecipeVariant(recipe, 'Z malinami');
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.startOver).toBeEnabled();
        await mode.requestStartOver();
        await expect(mode.resetDialog).toBeVisible();
        await mode.cancelStartOver();
        await expect(mode.resetDialog).toHaveCount(0);
        await expect(mode.step(1, 3)).toBeVisible();

        await mode.next.click();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await mode.addTimer('Baza', 90);
        await mode.requestStartOver();
        await mode.cancelStartOver();
        await expect(mode.step(3, 3)).toBeVisible();
        await expect(mode.timerItem('Baza')).toBeVisible();

        await mode.leave();
        await page.goto(mode.path(recipe, { variant: variant.id }));
        await mode.enterFromDetails();
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.addTimer('Wariant', 90);
        await mode.requestStartOver();
        await expect(mode.resetDialog.getByText('Wrócisz do pierwszego kroku i usuniesz wszystkie timery tego wariantu przepisu.')).toBeVisible();
        await mode.confirmStartOver();
        await expect(mode.step(1, 3)).toBeVisible();
        await expect(mode.timers).toHaveCount(0);
        await mode.leave();

        await page.goto(mode.path(recipe));
        await mode.enterFromDetails();
        await expect(mode.step(3, 3)).toBeVisible();
        await expect(mode.timerItem('Baza')).toBeVisible();
    });
});
