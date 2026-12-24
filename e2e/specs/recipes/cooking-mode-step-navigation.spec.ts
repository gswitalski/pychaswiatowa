import { expect, test } from '../../fixtures';
import { AppShell } from '../../pages/app-shell.page';
import { CookingModePage } from '../../pages/cooking-mode.page';
import { analyticsEvents, disableAnalytics } from '../../support/stubs';

test.describe('Gotuj — nawigacja kroków', () => {
    // GWT 1, 4–7; PS-172 GWT 1–3
    test('właściciel widzi jeden krok, sekcje, składniki i wskazówki bez powłoki aplikacji @PS-171 @PS-172 @smoke @mobile', async ({
        userPage: page, testData, isMobile,
    }) => {
        const recipe = await testData.createRecipe('user', {
            steps_raw: 'Umyj owoce.\n# Mus\nZmiksuj owoce.\n# Dekoracja\nPosyp miętą.',
            tips_raw: 'Schłódź owoce.',
            ingredients_raw: 'Dwie gruszki',
        });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(page).toHaveURL(mode.path(recipe, { cooking: true }));
        await expect(mode.step(1, 3)).toBeVisible();
        await expect(page.getByRole('heading', { name: recipe.name })).toBeVisible();
        await expect(page.getByText('Umyj owoce.', { exact: true })).toBeVisible();
        await expect(page.getByText('Mus', { exact: true })).toBeHidden();
        await expect(page.getByText('Zmiksuj owoce.')).toBeHidden();
        await expect(mode.back).toBeDisabled();
        await expect(mode.exit).toBeEnabled();
        await expect(new AppShell(page).userMenuButton).toBeHidden();
        await expect(page.getByRole('navigation')).toHaveCount(1);
        await expect(page.getByRole('contentinfo')).toHaveCount(0);
        await expect(page.getByRole('button', { name: /Mój plan|Dodaj notatkę|Ulubiony przepis|Edytuj przepis|Usuń przepis/i })).toHaveCount(0);
        await expect(page.getByLabel(/Panel Mój plan|Twoja ocena przepisu/)).toHaveCount(0);
        await expect(mode.cook).toBeHidden();
        await expect(mode.ingredients).toBeVisible();
        if (isMobile) await mode.ingredients.click();
        await expect(page.getByText('Dwie gruszki')).toBeVisible();

        const tip = page.getByText('Schłódź owoce.', { exact: true });
        await expect(tip).toBeHidden();
        await mode.tips.click();
        await expect(tip).toBeVisible();
        await mode.next.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await expect(page.getByText('Mus', { exact: true })).toBeVisible();
        await expect(page.getByText('Zmiksuj owoce.')).toBeVisible();
        await expect(page.getByText('Umyj owoce.')).toBeHidden();
        await mode.tips.click();
        await expect(tip).toBeVisible();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await expect(page.getByText('Dekoracja', { exact: true })).toBeVisible();
        await expect(page.getByText('Posyp miętą.')).toBeVisible();
        await expect(mode.tips).toBeVisible();
        await expect(mode.next).toBeDisabled();
        await expect(mode.exit).toBeEnabled();
    });

    // GWT 2, 7, 10
    test('gość gotuje publiczny przepis bez logowania i bez pomiaru GA @PS-171 @smoke @mobile', async ({ page, testData }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC' });
        const mode = new CookingModePage(page);
        await page.goto(mode.path(recipe, { explore: true }));
        await expect(mode.cook).toBeEnabled();
        await disableAnalytics(page);
        await mode.cook.click();
        await expect(page).toHaveURL(mode.path(recipe, { explore: true, cooking: true }));
        await expect(mode.step(1, 2)).toBeVisible();
        await expect(page.getByRole('banner')).toHaveCount(0);
        await expect(page.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(page.getByText('Piecz 20 minut.', { exact: true })).toBeVisible();
    });

    // GWT 3, 5–7
    test('na explore każda rola gotuje wybrany wariant z jednym krokiem bez porad @PS-171 @mobile', async ({
        userPage, premiumPage, adminPage, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC', steps_raw: 'Podaj na zimno.' });
        const variant = await testData.createRecipeVariant(recipe, 'Na lodzie');
        for (const page of [userPage, premiumPage, adminPage]) {
            const mode = new CookingModePage(page);
            await page.goto(mode.path(recipe, { explore: true, variant: variant.id }));
            await expect(page.getByRole('tab', { name: 'Na lodzie', selected: true })).toBeVisible();
            await mode.cook.click();
            await expect(mode.step(1, 1)).toBeVisible();
            await expect(page).toHaveURL(mode.path(variant, { explore: true, cooking: true, variant: variant.id }));
            await expect(page.getByText('Na lodzie', { exact: true })).toBeVisible();
            await expect(page.getByText('Podaj na zimno.')).toBeVisible();
            await expect(mode.back).toBeDisabled();
            await expect(mode.next).toBeDisabled();
            await expect(mode.tips).toHaveCount(0);
        }
    });

    // GWT 8, 12; PS-176 GWT 1–2, PS-177 GWT 1
    test('wyjście z timerem wraca do wybranego wariantu, a Gotuj wznawia krok @PS-171 @PS-176 @PS-177', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe();
        const variant = await testData.createRecipeVariant(recipe, 'Z malinami');
        const mode = new CookingModePage(page);
        await mode.start(recipe, { variant: variant.id });
        await expect(page).toHaveURL(mode.path(variant, { cooking: true, variant: variant.id }));
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await mode.addTimer('Maliny', 600);
        await expect(mode.timers.getByText('Maliny')).toBeVisible();
        await mode.exit.click();
        await expect(page).toHaveURL(mode.path(variant, { variant: variant.id }));
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page.getByRole('tab', { name: 'Z malinami', selected: true })).toBeVisible();
        await expect(mode.timerBar.getByText('Maliny')).toBeVisible();
        await mode.cook.click();
        await expect(mode.step(2, 2)).toBeVisible();
    });

    // GWT 9
    for (const visibility of ['PRIVATE', 'SHARED', 'PUBLIC']) {
        const kind = { PRIVATE: 'prywatnego', SHARED: 'współdzielonego', PUBLIC: 'usuniętego' }[visibility];
        test(`gość i obcy użytkownik nie mają dostępu do przepisu ${kind} @PS-171`, async ({ page, userPage, testData }) => {
            const recipe = await testData.createRecipe('premium', { visibility });
            if (visibility === 'PUBLIC') {
                const api = await testData.api('premium');
                expect((await api.request('DELETE', `recipes/${recipe.id}`)).status).toBe(204);
            }
            const guest = new CookingModePage(page);
            const user = new CookingModePage(userPage);
            const reads = user.observeRecipeReads(recipe);
            for (const cooking of [false, true]) {
                await page.goto(guest.path(recipe, { cooking, explore: true }));
                await expect(page.getByText(/Ten przepis nie został znaleziony lub jest prywatny/)).toBeVisible();
                await expect(page.getByRole('main').getByRole('button', { name: 'Zaloguj się', exact: true })).toBeVisible();
                await expect(guest.navigation).toHaveCount(0);
                await userPage.goto(user.path(recipe, { cooking }));
                await expect(userPage.getByRole('button', { name: cooking ? 'Wróć do przepisu' : 'Wróć do listy przepisów' })).toBeVisible();
                await expect(userPage.getByText(recipe.name)).toHaveCount(0);
                await expect(user.navigation).toHaveCount(0);
            }
            const status = visibility === 'PUBLIC' ? 404 : 403;
            expect(reads.map((read) => read.status)).toEqual([status, status]);
        });
    }

    // GWT 9: user na /recipes/:id-:slug i /cooking widzi techniczny błąd Edge Function zamiast odmowy dostępu.
    test.fixme('obcy użytkownik widzi zrozumiały komunikat odmowy na obu ekranach @PS-171', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe('premium');
        const mode = new CookingModePage(page);
        for (const cooking of [true, false]) {
            await page.goto(mode.path(recipe, { cooking }));
            await expect.soft(page.getByText('Nie masz dostępu do tego przepisu lub nie istnieje.')).toBeVisible();
        }
    });

    // GWT 10
    test('GA otrzymuje jedno zdarzenie po wejściu, odświeżeniu i otwarciu adresu @PS-171', async ({ page, testData }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC' });
        const mode = new CookingModePage(page);
        const events = () => analyticsEvents(page, 'recipe_cooking_mode_open');
        const expected = [{ recipe_id: recipe.id, variant_id: recipe.id }];
        await mode.start(recipe, { explore: true });
        await expect(mode.step(1, 2)).toBeVisible();
        expect(await events()).toEqual(expected);
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        expect(await events()).toEqual(expected);
        await mode.back.click();
        await expect(mode.step(1, 2)).toBeVisible();
        await page.reload();
        await expect(mode.step(1, 2)).toBeVisible();
        expect(await events()).toEqual(expected);
        await page.goto(mode.path(recipe, { explore: true, cooking: true }));
        await expect(mode.step(1, 2)).toBeVisible();
        expect(await events()).toEqual(expected);
    });

    // GWT 11 — wpisy w bazie sprawdzane ręcznie.
    test('tylko odczyty trybu pomijają rejestrację wizyty @PS-171', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const reads = mode.observeRecipeReads(recipe);
        await mode.start(recipe);
        await expect(mode.step(1, 2)).toBeVisible();
        await page.reload();
        await expect(mode.step(1, 2)).toBeVisible();
        await page.goto(mode.path(recipe, { cooking: true }));
        await expect(mode.step(1, 2)).toBeVisible();
        await mode.exit.click();
        await expect(mode.cook).toBeVisible();
        expect(reads.map((read) => read.recordVisit)).toEqual([null, 'false', 'false', 'false', null]);
    });

    // GWT 12–13; PS-176 GWT 1, 12
    test('odświeżenie przywraca krok, a Wstecz cofa do początku i do szczegółów @PS-171 @PS-176 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe();
        const mode = new CookingModePage(page);
        const path = mode.path(recipe, { cooking: true });
        await page.goto(path);
        await expect(mode.step(1, 2)).toBeVisible();
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(page).toHaveURL(path);
        await page.reload();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(page).toHaveURL(path);
        await page.goBack();
        await expect(mode.step(1, 2)).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(mode.cook).toBeVisible();
    });

    // GWT 13
    test('Wstecz i Dalej przeglądarki współpracują z przyciskami kroków @PS-171 @mobile', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: 'Obierz.\nPokrój.\nPodaj.' });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.next.click();
        await mode.next.click();
        await expect(mode.step(3, 3)).toBeVisible();
        await page.goBack();
        await expect(mode.step(2, 3)).toBeVisible();
        await page.goForward();
        await expect(mode.step(3, 3)).toBeVisible();
        await mode.back.click();
        await expect(mode.step(2, 3)).toBeVisible();
        await mode.back.click();
        await expect(mode.step(1, 3)).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(mode.cook).toBeVisible();
    });

    // GWT 14
    test('gość otwiera adres trybu i wraca do explore przez Wstecz lub wyjście @PS-171 @mobile', async ({ page, testData }) => {
        const recipe = await testData.createRecipe('user', { visibility: 'PUBLIC' });
        const mode = new CookingModePage(page);
        await page.goto(mode.path(recipe, { explore: true, cooking: true }));
        await expect(mode.step(1, 2)).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(mode.path(recipe, { explore: true }));
        await expect(mode.cook).toBeVisible();
        await page.goto(mode.path(recipe, { explore: true, cooking: true }));
        await mode.exit.click();
        await expect(page).toHaveURL(mode.path(recipe, { explore: true }));
        await expect(mode.cook).toBeVisible();
    });

    // GWT 15
    test('same nagłówki blokują Gotuj i przekierowują z trybu na szczegóły @PS-171 @mobile', async ({ userPage: page, testData }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: '# Ciasto\n# Krem' });
        const mode = new CookingModePage(page);
        const message = page.getByText('Brak kroków do gotowania.', { exact: true });
        await page.goto(mode.path(recipe));
        await expect(mode.cook).toBeDisabled();
        await expect(message).toBeVisible();
        await page.goto(mode.path(recipe, { cooking: true }));
        await expect(page).toHaveURL(mode.path(recipe));
        await expect(mode.cook).toBeDisabled();
        await expect(message).toBeVisible();
        await expect(mode.navigation).toHaveCount(0);
    });
});
