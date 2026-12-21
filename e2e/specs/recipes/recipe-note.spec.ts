import { expect, test } from '../../fixtures';

/** PS-31: prywatna notatka użytkownika przy przepisie. */

test.describe('Osobista notatka przepisu', () => {
    test('pokazuje sekcję notatki na szczegółach własnego przepisu @PS-31', async ({
        userPage: page,
        testData,
    }) => {
        const recipe = await testData.createRecipe('user');

        await page.goto(`/recipes/${recipe.id}`);

        await expect(page.getByTestId('recipe-note')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Dodaj notatkę' })).toBeVisible();
    });
});
