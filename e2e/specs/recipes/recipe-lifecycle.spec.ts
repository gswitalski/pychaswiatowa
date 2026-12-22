import { expect, test } from '../../fixtures';
import { RecipeLifecyclePage } from '../../pages/recipe-lifecycle.page';

test.describe('Cykl życia przepisu', () => {
    test('tworzy, wyświetla, edytuje i usuwa przepis @PRD-3 @smoke', async ({
        userPage: page,
        testData,
    }) => {
        const recipePage = new RecipeLifecyclePage(page);
        const recipeName = `E2E cykl przepisu ${Date.now()}`;

        await recipePage.openCreate();
        await recipePage.fillRecipe(recipeName);
        await recipePage.saveCreate();

        await expect(page).toHaveURL(/\/recipes\/\d+-/);
        const recipeId = Number(new URL(page.url()).pathname.match(/\/recipes\/(\d+)-/)?.[1]);
        expect(recipeId).toBeGreaterThan(0);
        await testData.trackRecipe(recipeId, 'user', recipeName);
        await expect(page.getByRole('heading', { name: recipeName })).toBeVisible();

        await page.goto('/my-recipies');
        await expect(page.getByRole('heading', { name: 'Moje przepisy' })).toBeVisible();
        await expect(page.getByText(recipeName, { exact: true })).toBeVisible();

        await page.goto(`/recipes/${recipeId}`);
        await expect(page).toHaveURL(new RegExp(`/recipes/${recipeId}-`));
        await expect(page.getByRole('heading', { name: recipeName })).toBeVisible();

        await recipePage.openEdit();
        const editedName = `${recipeName} — edytowany`;
        await page.getByLabel('Nazwa przepisu').fill(editedName);
        await recipePage.saveEdit();
        await expect(page).toHaveURL(new RegExp(`/recipes/${recipeId}-`));
        await expect(page.getByRole('heading', { name: editedName })).toBeVisible();

        await recipePage.deleteAndConfirm();
        await expect(page).toHaveURL(/\/my-recipies$/);
        await expect(page.getByText(editedName, { exact: true })).toHaveCount(0);
    });
});
