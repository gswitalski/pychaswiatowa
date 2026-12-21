import { expect, test } from '../../fixtures';

/**
 * PS-95: osobiste flagi przepisu (ulubiony, chcę wypróbować).
 * Przepis tworzy sam test (przez API) i usuwa go po teście, więc seedy zostają nietknięte.
 */

test.describe('Osobiste flagi przepisu', () => {
    test('zapisuje flagi, zachowuje je po odświeżeniu i pokazuje serce na kafelku @PS-95', async ({
        userPage: page,
        testData,
    }) => {
        const recipe = await testData.createRecipe('user');

        await page.goto(`/recipes/${recipe.id}`);
        // Adres jest normalizowany do postaci z sluggiem (`/recipes/{id}-{slug}`).
        await expect(page).toHaveURL(new RegExp(`/recipes/${recipe.id}-`));
        const detailPath = new URL(page.url()).pathname;

        const favoriteButton = page.getByRole('button', { name: 'Ulubiony przepis' });
        const wantToTryButton = page.getByRole('button', { name: 'Chcę wypróbować ten przepis' });
        await expect(favoriteButton).toHaveAttribute('aria-pressed', 'false');
        await expect(wantToTryButton).toHaveAttribute('aria-pressed', 'false');

        await favoriteButton.click();
        await expect(favoriteButton).toHaveAttribute('aria-pressed', 'true');
        await wantToTryButton.click();
        await expect(wantToTryButton).toHaveAttribute('aria-pressed', 'true');

        await page.reload();
        await expect(favoriteButton).toHaveAttribute('aria-pressed', 'true');
        await expect(wantToTryButton).toHaveAttribute('aria-pressed', 'true');

        await page.goto('/my-recipies');
        const cardLink = page.locator(`pych-recipe-card a[href="${detailPath}"]`);
        await expect(cardLink).toBeVisible();
        await expect(cardLink.getByRole('img', { name: 'Ulubiony przepis' })).toBeVisible();
    });
});

test.describe('Flagi przepisu dla gościa', () => {
    test('nie pokazuje przełączników na publicznych szczegółach @PS-95', async ({ page }) => {
        await page.goto('/explore');
        const firstCard = page.locator('pych-recipe-card a').first();
        await expect(firstCard).toBeVisible();
        await firstCard.click();
        await expect(page).toHaveURL(/\/explore\/recipes\//);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        await expect(page.getByRole('button', { name: 'Ulubiony przepis' })).toHaveCount(0);
        await expect(
            page.getByRole('button', { name: 'Chcę wypróbować ten przepis' }),
        ).toHaveCount(0);
    });
});
