import { expect, test } from '../../fixtures';
import { AdminUsersPage } from '../../pages/admin-users.page';
import { getCredentials } from '../../support/env';

test.describe('Użytkownicy w panelu administratora', () => {
    test('administrator widzi listę użytkowników @PRD-5', async ({
        adminPage: page,
        testData,
    }) => {
        const account = await testData.createUser('user');

        const usersPage = new AdminUsersPage(page);
        await usersPage.goto();

        await expect(usersPage.heading).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Login' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Username' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Rola' })).toBeVisible();
        await expect(usersPage.userRow(account.email)).toBeVisible();
    });

    test('administrator zmienia i przywraca rolę tymczasowego użytkownika @PRD-5', async ({
        adminPage: page,
        testData,
    }) => {
        const account = await testData.createUser('user');
        const usersPage = new AdminUsersPage(page);
        let roleRaised = false;

        try {
            await usersPage.goto();
            await expect(usersPage.userRow(account.email)).toBeVisible();

            await usersPage.openRoleEditor(account.email);
            await usersPage.chooseRole('Premium');
            await usersPage.saveRole();
            roleRaised = true;

            await expect(usersPage.roleCell(account.email, 'Premium')).toBeVisible();
        } finally {
            if (roleRaised) {
                await usersPage.openRoleEditor(account.email);
                await usersPage.chooseRole('Użytkownik');
                await usersPage.saveRole();
                await expect(usersPage.roleCell(account.email, 'User')).toBeVisible();
            }
        }
    });

    test('administrator nie może zmienić własnej roli @PRD-5', async ({
        adminPage: page,
    }) => {
        const admin = getCredentials('admin');
        test.skip(!admin, 'Brak konta administratora w .env.local');
        if (!admin) return;

        const usersPage = new AdminUsersPage(page);
        await usersPage.goto();
        await usersPage.showUserRow(admin.email);

        const ownRow = usersPage.userRow(admin.email);
        await expect(ownRow).toBeVisible();
        await expect(ownRow.getByRole('button', { name: /Zmień rolę użytkownika/ })).toBeDisabled();
    });

    test('rola user nie wchodzi na listę użytkowników @PRD-5', async ({ userPage: page }) => {
        await page.goto('/dashboard');
        await expect(page).toHaveURL(/\/dashboard/);

        await page.goto('/admin/users');
        await expect(page).toHaveURL(/\/forbidden/);
    });
});
