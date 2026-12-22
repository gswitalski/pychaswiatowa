import { expect, test } from '../../fixtures';
import { CollectionsPlanShoppingPage } from '../../pages/collections-plan-shopping.page';

test.describe('Kolekcje, plan i lista zakupów', () => {
    test('tworzy kolekcję, dodaje własny przepis i usuwa kolekcję bez usuwania przepisu @PRD-4', async ({
        userPage: page,
        testData,
    }) => {
        const flowsPage = new CollectionsPlanShoppingPage(page);
        const recipe = await testData.createRecipe('user');
        const collectionName = `E2E kolekcja ${Date.now()}`;

        await flowsPage.openCollections();
        await flowsPage.createCollection(collectionName);
        await testData.trackCollectionByName(collectionName);

        await flowsPage.openRecipe(recipe.id);
        await expect(page.getByRole('heading', { name: recipe.name })).toBeVisible();
        await flowsPage.addRecipeToCollection(collectionName);

        await flowsPage.openCollections();
        await flowsPage.openCollection(collectionName);
        await expect(page.getByText(recipe.name, { exact: true })).toBeVisible();

        await flowsPage.deleteCollection(collectionName);
        await page.goto('/my-recipies');
        await expect(page.getByText(recipe.name, { exact: true })).toBeVisible();
    });

    test('dodaje przepis do Mojego planu, pokazuje go w drawerze i usuwa @PRD-4', async ({
        premiumPage: page,
        testData,
    }) => {
        const flowsPage = new CollectionsPlanShoppingPage(page);
        const recipe = await testData.createRecipe('premium');

        await flowsPage.openRecipe(recipe.id);
        await testData.trackRecipeInPlan(recipe.id, 'premium');
        await flowsPage.addRecipeToPlan();
        await flowsPage.openPlan();

        const planDrawer = page.getByRole('region', { name: 'Panel Mój plan' });
        await expect(planDrawer.getByText(recipe.name, { exact: true })).toBeVisible();
        await flowsPage.removeRecipeFromPlan(recipe.name);
        await expect(planDrawer.getByText(recipe.name, { exact: true })).toHaveCount(0);
    });

    test('dodaje ręczną pozycję zakupową, oznacza ją jako posiadaną i usuwa @PRD-4', async ({
        userPage: page,
        testData,
    }) => {
        const flowsPage = new CollectionsPlanShoppingPage(page);
        const itemText = `E2E pozycja ${Date.now()}`;

        await flowsPage.openShopping();
        await flowsPage.addManualShoppingItem(itemText);
        await testData.trackManualShoppingItemByText(itemText);
        await flowsPage.markShoppingItemOwned(itemText);
        await flowsPage.deleteManualShoppingItem(itemText);

        await expect(page.getByText(itemText, { exact: true })).toHaveCount(0);
    });
});
