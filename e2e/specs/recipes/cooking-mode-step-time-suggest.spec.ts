import { expect, test } from '../../fixtures';
import { CookingModePage } from '../../pages/cooking-mode.page';

function remainingSeconds(label: string): number {
    const [minutes, seconds] = label.trim().split(':').map(Number);
    return minutes * 60 + seconds;
}

async function readRemaining(mode: CookingModePage, name: string): Promise<number> {
    return remainingSeconds(await mode.remaining(name).innerText());
}

test.describe('Gotuj — propozycja czasu z kroku', () => {
    // GWT 1–3
    test('karta 10 minut nie startuje sama, a zmiana czasu nie rusza ręcznego pola @PS-175 @smoke @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: 'Gotuj 10 minut.\nPodaj na talerzu.' });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.step(1, 2)).toBeVisible();
        await expect(mode.suggestionsTitle).toBeVisible();
        await expect(mode.suggestionItem('10 minut', '10:00')).toBeVisible();
        await expect(mode.suggestionForm('10 minut', '10:00').getByLabel('Czas propozycji (s)')).toHaveValue('600');
        await expect(mode.timers).toHaveCount(0);

        await mode.startSuggestion('10 minut');
        await expect(mode.timerItem('10 minut').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(mode, '10 minut')).toBeLessThan(600);
        await expect(mode.suggestionItem('10 minut', '10:00')).toBeVisible();
        await mode.stopTimer('10 minut');

        await mode.fillTimer('Ręczny', '43');
        await mode.fillSuggestion('10 minut', '10:00', 'Sos', '75');
        await mode.startSuggestion('Sos');
        await expect(mode.timerItem('Sos').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(mode, 'Sos')).toBeLessThan(75);
        await expect(mode.timerForm.getByLabel('Nazwa timera')).toHaveValue('Ręczny');
        await expect(mode.timerForm.getByLabel('Czas w sekundach')).toHaveValue('43');
    });

    // GWT 4–5
    test('zakres minut i godzin daje jedną propozycję dłuższego końca @PS-175 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', {
            steps_raw: 'Piecz 25–30 minut.\nGotuj od 25 do 30 minut.\nMarynuj 1–2 godziny.\nPodaj.',
        });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.suggestions.getByRole('listitem')).toHaveCount(1);
        await expect(mode.suggestionItem('25–30 minut', '30:00')).toBeVisible();
        await expect(mode.suggestionForm('25–30 minut', '30:00').getByLabel('Czas propozycji (s)')).toHaveValue('1800');
        await expect(mode.timers).toHaveCount(0);

        await mode.next.click();
        await expect(mode.step(2, 4)).toBeVisible();
        await expect(mode.suggestions.getByRole('listitem')).toHaveCount(1);
        await expect(mode.suggestionItem('od 25 do 30 minut', '30:00')).toBeVisible();
        await expect(mode.timers).toHaveCount(0);

        await mode.next.click();
        await expect(mode.step(3, 4)).toBeVisible();
        await expect(mode.suggestions.getByRole('listitem')).toHaveCount(1);
        await expect(mode.suggestionItem('1–2 godziny', '120:00')).toBeVisible();
        await expect(mode.suggestionForm('1–2 godziny', '120:00').getByLabel('Czas propozycji (s)')).toHaveValue('7200');
        await expect(mode.timers).toHaveCount(0);
    });

    // GWT 6, 9–10
    test('osobne czasy, minutę, godzinę i zapis po X dają karty bez auto-startu @PS-175 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', {
            steps_raw: 'Gotuj 10 minut, potem 5 minut.\nSmaż minutę.\nOdstaw na godzinę.\nPo 15 minutach dodaj wodę.',
        });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.suggestions.getByRole('listitem')).toHaveCount(2);
        await expect(mode.suggestionItem('10 minut', '10:00')).toBeVisible();
        await expect(mode.suggestionItem('5 minut', '05:00')).toBeVisible();
        await expect(mode.timers).toHaveCount(0);
        await mode.startSuggestion('5 minut');
        await expect(mode.timerItem('5 minut').getByText('Działa', { exact: true })).toBeVisible();
        await expect(mode.suggestionItem('10 minut', '10:00')).toBeVisible();
        await mode.startSuggestion('10 minut');
        await expect(mode.timerItem('10 minut')).toBeVisible();

        await mode.next.click();
        await expect(mode.step(2, 4)).toBeVisible();
        await expect(mode.suggestions.getByRole('listitem')).toHaveCount(1);
        await expect(mode.suggestionItem('minutę', '01:00')).toBeVisible();
        await expect(mode.timerItem('5 minut')).toBeVisible();

        await mode.next.click();
        await expect(mode.step(3, 4)).toBeVisible();
        await expect(mode.suggestionItem('godzinę', '60:00')).toBeVisible();

        await mode.next.click();
        await expect(mode.step(4, 4)).toBeVisible();
        await expect(mode.suggestions.getByRole('listitem')).toHaveCount(1);
        await expect(mode.suggestionItem('Po 15 minutach', '15:00')).toBeVisible();
        await expect(mode.suggestionForm('Po 15 minutach', '15:00').getByLabel('Czas propozycji (s)')).toHaveValue('900');
    });

    // GWT 7
    test('temperatura i kilka sekund nie dają karty, a ręczny timer w sekundach działa @PS-175 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', {
            steps_raw: 'Piecz w 180°C kilka sekund.\nPodaj.',
            tips_raw: 'Odczekaj 10 minut.',
            ingredients_raw: 'Ryż gotowany 2 minuty',
        });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.step(1, 2)).toBeVisible();
        await expect(mode.suggestionsTitle).toHaveCount(0);
        await expect(mode.suggestions).toHaveCount(0);
        await mode.addTimer('Ręczny', 45);
        await expect(mode.timerItem('Ręczny').getByText('Działa', { exact: true })).toBeVisible();
        await expect.poll(() => readRemaining(mode, 'Ręczny')).toBeLessThan(45);
    });

    // GWT 8
    test('przy pięciu timerach zatwierdzenie propozycji nie tworzy szóstego i karta zostaje @PS-175 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', { steps_raw: 'Smaż minutę.\nPodaj.' });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await expect(mode.suggestionItem('minutę', '01:00')).toBeVisible();
        for (const name of ['A', 'B', 'C', 'D', 'E']) await mode.addTimer(name, 90);
        await expect(mode.timers.getByRole('listitem')).toHaveCount(5);
        await expect(mode.timerLimit).toBeVisible();
        await mode.startSuggestion('minutę');
        await expect(mode.timerItem('minutę')).toHaveCount(0);
        await expect(mode.timers.getByRole('listitem')).toHaveCount(5);
        await expect(mode.suggestionItem('minutę', '01:00')).toBeVisible();
        await mode.stopTimer('A');
        await expect(mode.timerLimit).toHaveCount(0);
        await mode.startSuggestion('minutę');
        await expect(mode.timerItem('minutę').getByText('Działa', { exact: true })).toBeVisible();
    });

    // GWT 11
    test('powrót na krok pokazuje kartę ponownie i pozwala uruchomić drugi taki sam timer @PS-175 @mobile', async ({
        userPage: page, testData,
    }) => {
        const recipe = await testData.createRecipe('user', {
            steps_raw: 'Po 15 minutach dodaj wodę.\nWymieszaj.',
        });
        const mode = new CookingModePage(page);
        await mode.start(recipe);
        await mode.startSuggestion('Po 15 minutach');
        await expect(mode.timers.getByRole('listitem')).toHaveCount(1);
        await mode.fillSuggestion('Po 15 minutach', '15:00', 'Zmiana', '45');
        await mode.next.click();
        await expect(mode.step(2, 2)).toBeVisible();
        await expect(mode.suggestions).toHaveCount(0);
        await expect(mode.timerItem('Po 15 minutach')).toBeVisible();
        await mode.back.click();
        await expect(mode.step(1, 2)).toBeVisible();
        await expect(mode.suggestionItem('Po 15 minutach', '15:00')).toBeVisible();
        await expect(mode.suggestionForm('Po 15 minutach', '15:00').getByLabel('Nazwa propozycji')).toHaveValue('Po 15 minutach');
        await expect(mode.suggestionForm('Po 15 minutach', '15:00').getByLabel('Czas propozycji (s)')).toHaveValue('900');
        await mode.startSuggestion('Po 15 minutach');
        await expect(mode.timers.getByRole('listitem')).toHaveCount(2);
        await expect(mode.timerItem('Po 15 minutach')).toHaveCount(2);
    });

    // GWT 12
    test('gość i każda rola mają te same propozycje na publicznym przepisie @PS-175', async ({
        page, userPage, premiumPage, adminPage, testData,
    }) => {
        const recipe = await testData.createRecipe('user', {
            visibility: 'PUBLIC',
            steps_raw: 'Gotuj 10 minut.\nPodaj.',
        });
        for (const viewer of [page, userPage, premiumPage, adminPage]) {
            const mode = new CookingModePage(viewer);
            await mode.start(recipe, { explore: true });
            await expect(mode.step(1, 2)).toBeVisible();
            await expect(viewer.getByText(/Zaloguj się|Zarejestruj się/)).toHaveCount(0);
            await expect(mode.suggestionItem('10 minut', '10:00')).toBeVisible();
            await expect(mode.timers).toHaveCount(0);
            await mode.startSuggestion('10 minut');
            await expect(mode.timerItem('10 minut').getByText('Działa', { exact: true })).toBeVisible();
            await mode.stopTimer('10 minut');
        }
        const owner = new CookingModePage(userPage);
        await owner.start(recipe);
        await expect(userPage).toHaveURL(owner.path(recipe, { cooking: true }));
        await expect(owner.suggestionItem('10 minut', '10:00')).toBeVisible();
    });
});
