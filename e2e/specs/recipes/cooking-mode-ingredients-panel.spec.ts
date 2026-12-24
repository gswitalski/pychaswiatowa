import type { Locator } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { CookingModePage } from '../../pages/cooking-mode.page';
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
    await expect(panel.getByText(baseIngredient)).toHaveCount(0);
}

async function expectLeftColumn(mode: CookingModePage, currentStep: Locator) {
    await expect(mode.ingredientsColumn).toBeVisible();
    await expect(mode.ingredientsSection).toHaveCount(0);
    await expect.poll(async () => {
        const column = await mode.ingredientsColumn.boundingBox();
        const text = await currentStep.boundingBox();
        return column && text && column.x + column.width <= text.x &&
            column.y < text.y + text.height && text.y < column.y + column.height;
    }).toBe(true);
}

async function expectAbove(upper: Locator, lower: Locator) {
    await expect.poll(async () => {
        const top = await upper.boundingBox();
        const bottom = await lower.boundingBox();
        return top && bottom && top.y + top.height <= bottom.y;
    }).toBe(true);
}

test.describe('Gotuj — składniki', () => {
    // GWT 1–3, 7; PS-171 GWT 7, PS-178 GWT 1
    test('właściciel widzi sekcje i ilości wybranego wariantu jak na szczegółach @PS-172 @PS-171 @PS-178 @smoke @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        const { recipe, variant } = await createVariant(testData, 'PRIVATE');
        const mode = new CookingModePage(page);
        await page.goto(mode.path(recipe, { variant: variant.id }));
        await expect(page.getByRole('list').filter({ hasText: '250 g malin' }).getByRole('listitem')).toHaveText(variantLines);
        await mode.cook.click();
        await expect(page).toHaveURL(mode.path(variant, { cooking: true, variant: variant.id }));
        await expect(mode.step(1, 2)).toBeVisible();
        if (isMobile) {
            await expect(mode.ingredientsSection).not.toHaveAttribute('open');
            await mode.ingredients.click();
        } else {
            await expectLeftColumn(mode, page.getByText(step, { exact: true }));
        }
        await expectVariantIngredients(mode);
    });

    // GWT 2–3, 7; PS-171 GWT 7, PS-178 GWT 1
    test('gość, premium i administrator widzą te same składniki publicznego wariantu @PS-172 @PS-171 @PS-178 @smoke @mobile', async ({
        page, premiumPage, adminPage, testData, isMobile,
    }) => {
        const { recipe, variant } = await createVariant(testData, 'PUBLIC');
        for (const viewer of [page, premiumPage, adminPage]) {
            const mode = new CookingModePage(viewer);
            await mode.start(recipe, { explore: true, variant: variant.id });
            await expect(viewer).toHaveURL(mode.path(variant, { explore: true, cooking: true, variant: variant.id }));
            await expect(mode.step(1, 2)).toBeVisible();
            if (isMobile) {
                await expect(mode.ingredientsSection).toBeVisible();
                await expect(mode.ingredientsSection).not.toHaveAttribute('open');
                await expect(viewer.getByText('250 g malin')).toBeHidden();
                await expectAbove(viewer.getByText(step, { exact: true }), mode.ingredientsSection);
                await expectAbove(mode.ingredientsSection, mode.tips);
                await mode.ingredients.click();
            }
            await expectVariantIngredients(mode);
        }
    });

    // GWT 4 — zapis nie przyjmuje pustej listy, więc zmieniamy tylko pole odpowiedzi GET trybu.
    test('pusta lista pokazuje „Brak elementów” także po rozwinięciu na telefonie @PS-172 @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const api = await testData.api('user');
        const path = `recipes/${recipe.id}?record_visit=false`;
        const detail = await api.request<{ ingredients: unknown[] }>('GET', path);
        expect(detail.status).toBe(200);
        await stubFunction(page, path, { method: 'GET', json: { ...detail.body, ingredients: [] } });
        await page.goto(mode.path(recipe, { cooking: true }));
        const empty = mode.ingredientsPanel.getByText('Brak elementów', { exact: true });
        await expect(mode.ingredients).toBeVisible();
        if (isMobile) {
            await expect(empty).toBeHidden();
            await mode.ingredients.click();
        }
        await expect(empty).toBeVisible();
        await expect(mode.ingredientsPanel.getByRole('listitem')).toHaveCount(0);
    });

    // GWT 3, 5
    test('lista działa niezależnie od wskazówek i zostaje otwarta przy zmianach kroku @PS-172 @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        if (!isMobile) await page.setViewportSize({ width: 375, height: 800 });
        const recipe = await testData.createRecipe('user', {
            ingredients_raw: baseIngredient, tips_raw: tip, steps_raw: `${step}\nPokrój owoce.\nPodaj.`,
        });
        const mode = new CookingModePage(page);
        const ingredient = mode.ingredientsPanel.getByText(baseIngredient);
        const hint = page.getByText(tip, { exact: true });
        await mode.start(recipe);
        await mode.tips.click();
        await expect(hint).toBeVisible();
        await mode.ingredients.click();
        await expect(ingredient).toBeVisible();
        await expect(hint).toBeVisible();
        await mode.ingredients.click();
        await expect(ingredient).toBeHidden();
        await expect(hint).toBeVisible();
        await mode.ingredients.click();
        await expect(ingredient).toBeVisible();

        for (const [action, number] of [
            [() => mode.next.click(), 2],
            [() => mode.next.click(), 3],
            [() => page.goBack(), 2],
            [() => page.goForward(), 3],
            [() => mode.back.click(), 2],
        ] as const) {
            await action();
            await expect(mode.step(number, 3)).toBeVisible();
            await expect(ingredient).toBeVisible();
            await expect(hint).toBeHidden();
            await mode.tips.click();
            await expect(hint).toBeVisible();
        }
    });

    // GWT 1–2, 6; PS-178 GWT 1
    test('próg 769 px zachowuje rozwinięcie, ale odświeżenie i nowe wejście zwijają listę @PS-172 @PS-178 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { ingredients_raw: baseIngredient, steps_raw: `${step}\nPodaj.` });
        const mode = new CookingModePage(page);
        const reads = mode.observeRecipeReads(recipe);
        const narrow = { width: 768, height: 900 };
        await page.setViewportSize(narrow);
        await mode.start(recipe);
        const ingredient = mode.ingredientsPanel.getByText(baseIngredient);
        await expect(mode.ingredientsSection).toBeVisible();
        await expect(ingredient).toBeHidden();
        await mode.ingredients.click();
        await expect(ingredient).toBeVisible();
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(ingredient).toBeVisible();
        await page.setViewportSize({ width: 769, height: 900 });
        await expectLeftColumn(mode, page.getByText('Podaj.', { exact: true }));
        await expect(ingredient).toBeVisible();
        await page.setViewportSize(narrow);
        await expect(mode.ingredientsSection).toBeVisible();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(ingredient).toBeVisible();
        expect(reads.map((read) => read.recordVisit)).toEqual([null, 'false']);

        await page.reload();
        await expect(mode.ingredientsSection).toBeVisible();
        await expect(ingredient).toBeHidden();
        await mode.ingredients.click();
        await expect(ingredient).toBeVisible();
        await mode.exit.click();
        await mode.cook.click();
        await expect(mode.ingredientsSection).toBeVisible();
        await expect(ingredient).toBeHidden();
    });

    // Plan E2E 7
    test('brak dostępu do cudzego przepisu nie ujawnia panelu ani składników @PS-172', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe('premium', { ingredients_raw: baseIngredient });
        const mode = new CookingModePage(page);
        await page.goto(mode.path(recipe, { cooking: true }));
        await expect(page.getByRole('alert').getByRole('heading', { name: 'Nie można uruchomić trybu „Gotuj”' })).toBeVisible();
        await expect(mode.ingredients).toHaveCount(0);
        await expect(page.getByText(baseIngredient)).toHaveCount(0);
    });

    // Plan E2E 7
    test('po usunięciu wariantu stary link pokazuje składniki domyślne @PS-172', async ({ userPage: page, testData }) => {
        const { recipe, variant } = await createVariant(testData, 'PRIVATE');
        const mode = new CookingModePage(page);
        const path = mode.path(recipe, { cooking: true, variant: variant.id });
        await page.goto(path);
        await expectVariantIngredients(mode);
        const api = await testData.api('user');
        expect((await api.request('DELETE', `recipes/${recipe.id}/variants/${variant.id}`)).status).toBe(200);
        await page.goto(path);
        await expect(mode.ingredientsPanel.getByRole('listitem')).toHaveText([baseIngredient]);
        await expect(mode.ingredientsPanel.getByText('250 g malin')).toHaveCount(0);
    });
});
