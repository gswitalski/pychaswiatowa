import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
    {
        path: '',
        loadComponent: () =>
            import('./admin-layout/admin-layout.component').then(
                (m) => m.AdminLayoutComponent
            ),
        children: [
            {
                path: '',
                pathMatch: 'full',
                redirectTo: 'dashboard',
            },
            {
                path: 'dashboard',
                loadComponent: () =>
                    import('./admin-dashboard/admin-dashboard-page.component').then(
                        (m) => m.AdminDashboardPageComponent
                    ),
            },
            {
                path: 'users',
                loadComponent: () =>
                    import('./admin-users/admin-users-page.component').then(
                        (m) => m.AdminUsersPageComponent
                    ),
            },
            {
                path: 'recipes',
                loadComponent: () =>
                    import('./admin-recipes/admin-recipes-page.component').then(
                        (m) => m.AdminRecipesPageComponent
                    ),
            },
            {
                path: 'cookbooks/:id',
                loadComponent: () =>
                    import('./admin-cookbooks/admin-cookbook-detail-page.component').then(
                        (m) => m.AdminCookbookDetailPageComponent
                    ),
            },
            {
                path: 'cookbooks',
                loadComponent: () =>
                    import('./admin-cookbooks/admin-cookbooks-page.component').then(
                        (m) => m.AdminCookbooksPageComponent
                    ),
            },
        ],
    },
];
