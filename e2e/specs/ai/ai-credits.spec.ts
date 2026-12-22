import { expect, test } from '../../fixtures';
import { AiCreditsPage } from '../../pages/ai-credits.page';
import { stubFunction } from '../../support/stubs';

const freeCredits = {
    limit_type: 'lifetime',
    draft: { total: 3, used: 3, remaining: 0 },
    image: { total: 0, used: 0, remaining: 0 },
    next_reset_at: null,
};

const premiumCredits = {
    limit_type: 'monthly',
    draft: { total: 20, used: 7, remaining: 13 },
    image: { total: 5, used: 2, remaining: 3 },
    next_reset_at: '2099-12-31T12:00:00.000Z',
};

const adminCredits = {
    limit_type: 'unlimited',
    draft: { total: null, used: null, remaining: null },
    image: { total: null, used: null, remaining: null },
    next_reset_at: null,
};

const adminUsersResponse = {
    data: [
        {
            id: '00000000-0000-0000-0000-000000000007',
            login: 'credits-target@example.test',
            username: 'credits-target',
            role: 'user',
            created_at: '2026-01-01T12:00:00.000Z',
            last_sign_in_at: '2026-01-02T12:00:00.000Z',
            recipes_count: 0,
            variants_count: 0,
        },
    ],
    pagination: {
        currentPage: 1,
        pageSize: 25,
        totalPages: 1,
        totalItems: 1,
    },
    sorting: {
        sort_by: 'created_at',
        sort_dir: 'desc',
    },
};

const targetCredits = {
    user_id: '00000000-0000-0000-0000-000000000007',
    draft: { total: 3, used: 2, remaining: 1 },
    image: { total: 0, used: 0, remaining: 0 },
    limit_type: 'lifetime',
    next_reset_at: null,
    updated_at: '2026-01-02T12:00:00.000Z',
};

test.describe('Kredyty AI', () => {
    test('user widzi wskaźnik puli i szczegóły kredytów w ustawieniach @PRD-7', async ({
        userPage: page,
    }) => {
        await stubFunction(page, 'ai/credits', { method: 'GET', json: freeCredits });

        const creditsPage = new AiCreditsPage(page);
        await creditsPage.openSettings();

        await expect(creditsPage.creditsHeading).toBeVisible();
        await expect(page.getByText('Użyto 3 z 3 kredytów', { exact: true })).toBeVisible();
        await expect(page.getByText('Limit dożywotni wyczerpany', { exact: true })).toHaveCount(2);
        await expect(creditsPage.upgradeLink).toBeVisible();
    });

    test('user po odpowiedzi 402 widzi dialog wyczerpania kredytów @PRD-7 @smoke', async ({
        userPage: page,
    }) => {
        await stubFunction(page, 'ai/credits', {
            method: 'GET',
            json: {
                ...freeCredits,
                draft: { total: 3, used: 2, remaining: 1 },
            },
        });
        const draftStub = await stubFunction(page, 'ai/recipes/draft', {
            method: 'POST',
            status: 402,
            json: {
                error: 'AI_CREDITS_EXHAUSTED',
                message: 'Wyczerpano pulę kredytów AI.',
                details: {
                    credit_type: 'draft',
                    credits_used: 3,
                    credits_total: 3,
                    limit_type: 'lifetime',
                    upgrade_url: '/pricing',
                },
            },
        });

        const creditsPage = new AiCreditsPage(page);
        await creditsPage.openAssist();
        await creditsPage.submitDraft('Zupa testowa po wyczerpaniu puli.');

        await expect(page.getByRole('heading', { name: 'Wyczerpano kredyty AI' })).toBeVisible();
        await expect(page.getByText('Wykorzystano wszystkie bezpłatne kredyty AI.')).toBeVisible();
        await expect(page.getByRole('button', { name: /Przejdź na Premium/ })).toBeVisible();
        expect(draftStub.requests).toHaveLength(1);
    });

    test('admin widzi funkcje AI bez sekcji limitów kredytów @PRD-7', async ({
        adminPage: page,
    }) => {
        await stubFunction(page, 'ai/credits', { method: 'GET', json: adminCredits });

        const creditsPage = new AiCreditsPage(page);
        await creditsPage.openSettings();

        await expect(creditsPage.creditsHeading).toHaveCount(0);
        await expect(page.getByText('Bezpieczeństwo', { exact: true })).toBeVisible();
    });

    test('admin resetuje pulę kredytów użytkownika w dialogu edycji @PRD-7', async ({
        adminPage: page,
    }) => {
        await stubFunction(page, 'admin/users', { method: 'GET', json: adminUsersResponse });
        await stubFunction(page, 'admin/users/00000000-0000-0000-0000-000000000007/ai-credits', {
            method: 'GET',
            json: targetCredits,
        });
        const updateStub = await stubFunction(
            page,
            'admin/users/00000000-0000-0000-0000-000000000007/ai-credits',
            {
                method: 'PATCH',
                json: {
                    ...targetCredits,
                    draft: { total: 3, used: 0, remaining: 3 },
                },
            },
        );

        const creditsPage = new AiCreditsPage(page);
        await creditsPage.openAdminUserEditor('credits-target@example.test');
        await expect(page.getByText('Kredyty AI', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Resetuj kredyty' }).click();
        await page.getByRole('button', { name: 'Zapisz zmiany' }).click();

        await expect(page.getByRole('heading', { name: 'Edytuj użytkownika' })).toHaveCount(0);
        expect(updateStub.requests).toHaveLength(1);
        expect(updateStub.requests[0]?.body).toMatchObject({
            draft_credits_used: 0,
            image_credits_used: 0,
        });
    });
});
