import { expect, test } from '../../fixtures';
import { stubFunction } from '../../support/stubs';

/**
 * Testy samej infrastruktury E2E (fabryka danych, strażnik usług zewnętrznych).
 * Nie pokrywają funkcji produktu — chronią narzędzia, na których stoją pozostałe testy.
 */

test.describe('Infrastruktura E2E', () => {
    test('fabryka tworzy przepis przez API i widać go w aplikacji @smoke', async ({
        userPage: page,
        testData,
    }) => {
        const recipe = await testData.createRecipe('user');

        await page.goto(`/recipes/${recipe.id}`);

        await expect(page.getByRole('heading', { name: recipe.name })).toBeVisible();
    });

    test('stub funkcji zwraca zadaną odpowiedź zamiast wywołania usługi', async ({ page }) => {
        const stub = await stubFunction(page, 'ai/recipes/draft', {
            method: 'POST',
            status: 402,
            json: { error: 'insufficient_credits' },
        });
        await page.goto('/login');

        const status = await page.evaluate(async () => {
            const response = await fetch('http://127.0.0.1:54331/functions/v1/ai/recipes/draft', {
                method: 'POST',
                body: '{}',
            });
            return response.status;
        });

        expect(status).toBe(402);
        expect(stub.requests).toHaveLength(1);
    });
});
