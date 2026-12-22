import { expect, test } from '../../fixtures';
import { AiFeatureGatingPage } from '../../pages/ai-feature-gating.page';
import { stubFunction } from '../../support/stubs';

const draftResponse = {
    draft: {
        name: 'Zupa pomidorowa E2E',
        description: 'Prosty przepis testowy.',
        ingredients_raw: '500 g pomidorów\n1 cebula',
        steps_raw: 'Pokrój składniki.\nGotuj do miękkości.',
        tips_raw: '',
        category_name: null,
        tags: [],
        servings: 2,
        prep_time_minutes: 10,
        total_time_minutes: 30,
        diet_type: null,
        cuisine: null,
        difficulty: null,
        is_termorobot: false,
        is_grill: false,
        is_air_fryer: false,
    },
    meta: {
        confidence: 0.99,
        warnings: [],
    },
};

test.describe('Feature gating AI', () => {
    test('user wykorzystuje asystę draftu w limicie próbnych kredytów @PRD-6 @smoke', async ({
        userPage: page,
    }) => {
        const aiPage = new AiFeatureGatingPage(page);
        const draftStub = await stubFunction(page, 'ai/recipes/draft', {
            method: 'POST',
            json: draftResponse,
        });

        await aiPage.openAssist();
        await aiPage.generateDraftFromText('Zupa pomidorowa z pomidorów i cebuli.');

        await expect(page).toHaveURL(/\/recipes\/new$/);
        await expect(page.getByLabel('Nazwa przepisu')).toHaveValue('Zupa pomidorowa E2E');
        await expect(page.getByText('500 g pomidorów', { exact: true })).toBeVisible();
        await expect(page.getByText('Pokrój składniki.', { exact: true })).toBeVisible();
        expect(draftStub.requests).toHaveLength(1);
        expect(draftStub.requests[0]?.body).toMatchObject({
            source: 'text',
            text: 'Zupa pomidorowa z pomidorów i cebuli.',
        });
    });

    test('user nie generuje zdjęcia AI — API wymaga Premium @PRD-6', async ({ userPage: page }) => {
        const aiPage = new AiFeatureGatingPage(page);
        await stubFunction(page, 'ai/credits', {
            method: 'GET',
            json: {
                limit_type: 'lifetime',
                draft: { total: 3, used: 0, remaining: 3 },
                image: { total: 3, used: 0, remaining: 3 },
                next_reset_at: null,
            },
        });
        const imageStub = await stubFunction(page, 'ai/recipes/image', {
            method: 'POST',
            status: 403,
            json: {
                message: 'Generowanie zdjęć AI jest dostępne tylko dla użytkowników Premium.',
            },
        });

        await page.goto('/recipes/new');
        await aiPage.aiImageButton.waitFor();
        await expect(aiPage.aiImageButton).toBeVisible();
        await aiPage.fillRecipeForImage('Zupa pomidorowa — obraz E2E');
        await aiPage.openImageGenerator();
        await aiPage.requestImageGeneration();

        await expect(
            page.getByText('Generowanie zdjęć AI jest dostępne tylko dla użytkowników Premium.', {
                exact: true,
            }),
        ).toBeVisible();
        await expect(page.getByAltText('Wygenerowane zdjęcie przepisu')).toHaveCount(0);
        expect(imageStub.requests).toHaveLength(1);
    });
});
