import type { Locator } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { CookingModePage } from '../../pages/cooking-mode.page';
import { LoginPage } from '../../pages/login.page';
import { stubFunction } from '../../support/stubs';
import type { TestData } from '../../support/test-data';

const variantLines = ['Owoce', '250 g malin', '2 gruszki', 'Dekoracja', '3 listki mięty'];
const baseIngredient = '1 jabłko';
const step = 'Umyj owoce.';
const tip = 'Schłódź owoce.';

async function createVariant(testData: TestData, visibility: 'PRIVATE' | 'PUBLIC') {
    const recipe = await testData.createRecipe('user', {
        visibility,
        ingredients_raw: baseIngredient,
        steps_raw: `${step}\nPokrój owoce.`,
        tips_raw: tip,
    });
    const variant = await testData.createRecipeVariant(recipe, 'Z malinami');
    const api = await testData.api('user');
    const update = await api.request('PUT', `recipes/${variant.id}`, {
        ingredients_raw: '# Owoce\n250 g malin\n2 gruszki\n# Dekoracja\n3 listki mięty',
    });
    expect(update.status).toBe(200);
    return { recipe, variant };
}

async function expectVariantIngredients(mode: CookingModePage) {
    const panel = mode.ingredientsPanel;
    const headers = panel.getByRole('heading', { level: 3 });
    await expect(headers).toHaveText(['Owoce', 'Dekoracja']);
    await expect(headers.or(panel.getByRole('listitem'))).toHaveText(variantLines);
}

async function expectShown(mode: CookingModePage, mobile: boolean) {
    await expect(mode.hideIngredients).toBeVisible();
    await expect(mode.showIngredients).toHaveCount(0);
    if (mobile) {
        await expect(mode.ingredientsSection).toBeVisible();
        await expect(mode.ingredientsColumn).toHaveCount(0);
        return;
    }
    await expect(mode.ingredientsColumn).toBeVisible();
    await expect(mode.ingredientsSection).toHaveCount(0);
}

async function expectHidden(mode: CookingModePage) {
    await expect(mode.showIngredients).toBeVisible();
    await expect(mode.hideIngredients).toHaveCount(0);
    await expect(mode.ingredientsPanel).toHaveCount(0);
    await expect(mode.ingredients).toHaveCount(0);
}

async function expectWiderStep(stepText: Locator, before: number) {
    await expect.poll(async () => (await stepText.boundingBox())?.width ?? 0).toBeGreaterThan(before);
}

test.describe('Gotuj — ukrycie składników', () => {
    // GWT 1–2, 4, 6
    test('ukrycie zdejmuje panel, pokazanie go przywraca, a flaga zostaje w przeglądarce @PS-178 @smoke @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        test.setTimeout(60_000);
        const { recipe, variant } = await createVariant(testData, 'PRIVATE');
        const other = await testData.createRecipe('user', { ingredients_raw: baseIngredient });
        const mode = new CookingModePage(page);
        const stepText = page.getByText(step, { exact: true });
        await mode.start(recipe, { variant: variant.id });
        await expect(mode.step(1, 2)).toBeVisible();
        await expectShown(mode, isMobile);
        if (isMobile) {
            await expect(mode.ingredientsSection).not.toHaveAttribute('open');
            await mode.ingredients.click();
        }
        await expectVariantIngredients(mode);

        const shownWidth = (await stepText.boundingBox())?.width ?? 0;
        await mode.hideIngredients.click();
        await expectHidden(mode);
        if (!isMobile) await expectWiderStep(stepText, shownWidth);

        await mode.showIngredients.click();
        await expectShown(mode, isMobile);
        if (isMobile) {
            await expect(mode.ingredientsSection).not.toHaveAttribute('open');
            await mode.ingredients.click();
        }
        await expectVariantIngredients(mode);

        await mode.hideIngredients.click();
        await expectHidden(mode);
        await page.reload();
        await mode.waitUntilReady();
        await expect(mode.step(1, 2)).toBeVisible();
        await expectHidden(mode);
        await mode.leave();
        await mode.cook.click();
        await mode.waitUntilReady();
        await expectHidden(mode);
        await mode.start(other);
        await expect(mode.step(1, 2)).toBeVisible();
        await expectHidden(mode);

        await mode.showIngredients.click();
        await expectShown(mode, isMobile);
        if (isMobile) await expect(mode.ingredientsSection).not.toHaveAttribute('open');
        await mode.leave();
        await mode.cook.click();
        await mode.waitUntilReady();
        await expectShown(mode, isMobile);
        if (isMobile) await expect(mode.ingredientsSection).not.toHaveAttribute('open');
    });

    // GWT 3, 5
    test('na telefonie ukrycie zdejmuje pasek, pokazanie wraca zwinięty pasek, także przy pustej liście @PS-178 @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        if (!isMobile) await page.setViewportSize({ width: 375, height: 800 });
        const recipe = await testData.createRecipe('user', { ingredients_raw: baseIngredient, steps_raw: `${step}\nPodaj.` });
        const mode = new CookingModePage(page);
        const ingredient = mode.ingredientsPanel.getByText(baseIngredient);
        await mode.start(recipe);
        await expectShown(mode, true);
        await expect(mode.ingredientsSection).not.toHaveAttribute('open');
        await mode.hideIngredients.click();
        await expectHidden(mode);

        await mode.showIngredients.click();
        await expectShown(mode, true);
        await expect(ingredient).toBeHidden();
        await mode.ingredients.click();
        await expect(ingredient).toBeVisible();
        await mode.hideIngredients.click();
        await expectHidden(mode);
        await mode.showIngredients.click();
        await expectShown(mode, true);
        await expect(mode.ingredientsSection).not.toHaveAttribute('open');
        await expect(ingredient).toBeHidden();

        const api = await testData.api('user');
        const path = `recipes/${recipe.id}?record_visit=false`;
        const detail = await api.request<{ ingredients: unknown[] }>('GET', path);
        expect(detail.status).toBe(200);
        await stubFunction(page, path, { method: 'GET', json: { ...detail.body, ingredients: [] } });
        await page.reload();
        await mode.waitUntilReady();
        await expectShown(mode, true);
        await mode.ingredients.click();
        await expect(mode.ingredientsPanel.getByText('Brak elementów', { exact: true })).toBeVisible();
        await mode.hideIngredients.click();
        await expectHidden(mode);
        await mode.showIngredients.click();
        await expectShown(mode, true);
        await expect(mode.ingredientsSection).not.toHaveAttribute('open');
        await mode.ingredients.click();
        await expect(mode.ingredientsPanel.getByText('Brak elementów', { exact: true })).toBeVisible();
    });

    // GWT 7
    test('gość i każda rola ukrywają oraz pokazują składniki publicznego przepisu @PS-178 @mobile', async ({
        page, userPage, premiumPage, adminPage, testData, isMobile,
    }) => {
        test.setTimeout(60_000);
        const { recipe, variant } = await createVariant(testData, 'PUBLIC');
        for (const viewer of [page, userPage, premiumPage, adminPage]) {
            const mode = new CookingModePage(viewer);
            await mode.start(recipe, { explore: true, variant: variant.id });
            await expect(mode.step(1, 2)).toBeVisible();
            await expect(viewer.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
            await expectShown(mode, isMobile);
            await mode.hideIngredients.click();
            await expectHidden(mode);
            await mode.showIngredients.click();
            await expectShown(mode, isMobile);
        }
    });

    // GWT 7 — wylogowanie unieważnia sesję globalnie, więc konto jest tymczasowe.
    test('logowanie i wylogowanie w tej przeglądarce nie resetują flagi ukrycia @PS-178 @mobile', async ({
        page, testData, isMobile,
    }) => {
        test.setTimeout(45_000);
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', ingredients_raw: baseIngredient });
        const account = await testData.createUser('user');
        const mode = new CookingModePage(page);
        await mode.start(recipe, { explore: true });
        await expectShown(mode, isMobile);
        await mode.hideIngredients.click();
        await expectHidden(mode);
        await mode.exit.click();

        const loginPage = new LoginPage(page);
        await loginPage.goto();
        await loginPage.login(account.email, account.password);
        await expect(page).toHaveURL(/\/dashboard/);
        await mode.start(recipe);
        await expectHidden(mode);
        await mode.exit.click();
        await new AppShell(page).logout();

        await mode.start(recipe, { explore: true });
        await expectHidden(mode);
        await mode.showIngredients.click();
        await expectShown(mode, isMobile);
    });

    // GWT 8
    test('ukryty panel zostaje przy zmianie kroku i nie rusza wskazówek @PS-178 @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        const recipe = await testData.createRecipe('user', {
            ingredients_raw: baseIngredient, tips_raw: tip, steps_raw: `${step}\nPokrój owoce.\nPodaj.`,
        });
        const mode = new CookingModePage(page);
        const hint = page.getByText(tip, { exact: true });
        await mode.start(recipe);
        await mode.hideIngredients.click();
        await expectHidden(mode);
        await mode.tips.click();
        await expect(hint).toBeVisible();
        await mode.showIngredients.click();
        await expectShown(mode, isMobile);
        await expect(hint).toBeVisible();
        await mode.hideIngredients.click();
        await expectHidden(mode);
        await expect(hint).toBeVisible();

        for (const [action, number] of [
            [() => mode.next.click(), 2],
            [() => mode.next.click(), 3],
            [() => page.goBack(), 2],
            [() => page.goForward(), 3],
            [() => mode.back.click(), 2],
        ] as const) {
            await action();
            await expect(mode.step(number, 3)).toBeVisible();
            await expectHidden(mode);
            await expect(hint).toBeHidden();
            await mode.tips.click();
            await expect(hint).toBeVisible();
            await expectHidden(mode);
        }
    });

    // Mapa: PS-176 nie zdejmuje flagi PS-178
    test('Zacznij od nowa, zapis kroku i wyjście nie pokazują schowanego panelu @PS-178 @PS-176 @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        const recipe = await testData.createRecipe('user', { ingredients_raw: baseIngredient, steps_raw: `${step}\nPokrój owoce.\nPodaj.` });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.hideIngredients.click();
        await expectHidden(mode);
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.addTimer('Sos', 90);
        await expect(mode.timerItem('Sos')).toBeVisible();
        await mode.leave();
        await expect(page).toHaveURL(mode.path(recipe));
        await mode.cook.click();
        await mode.waitUntilReady();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(mode.timerItem('Sos')).toBeVisible();
        await expectHidden(mode);

        await mode.startOver.click();
        await page.getByRole('dialog').getByRole('button', { name: 'Zacznij od nowa' }).click();
        await expect(mode.step(1, 3)).toBeVisible();
        await expect(mode.timers).toHaveCount(0);
        await expectHidden(mode);

        await mode.showIngredients.click();
        await expectShown(mode, isMobile);
    });
});
