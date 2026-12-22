import { Routes } from '@angular/router';
import { PublicLayoutComponent } from './layout/public-layout/public-layout.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { authenticatedMatchGuard } from './core/guards/authenticated-match.guard';
import { adminRoleMatchGuard } from './core/guards/admin-role-match.guard';
import { guestOnlyMatchGuard } from './core/guards/guest-only-match.guard';
import { oauthCompleteProfileGuard } from './core/guards/oauth-complete-profile.guard';
import { usernameCompleteMatchGuard } from './core/guards/username-complete-match.guard';
import { checkoutAccessGuard } from './core/guards/checkout-access.guard';
import { unsavedChangesGuard } from './core/guards/unsaved-changes.guard';
import { sanitizeNextUrl } from './core/utils/post-auth-redirect.util';
import {
    exploreRecipeIdSlugMatcher,
    exploreRecipeIdOnlyMatcher,
    exploreRecipeCookingMatcher,
    recipeCookingMatcher,
} from './core/routing/recipe-url.matchers';

const cookingComponent = () =>
    import('./pages/recipes/cooking-mode/cooking-mode-page.component').then(
        (m) => m.CookingModePageComponent,
    );

function checkoutLoginRedirect(queryParams: Record<string, unknown>): string {
    const checkoutQuery = new URLSearchParams();
    const plan = queryParams['plan'];
    const method = queryParams['method'];

    if (typeof plan === 'string') {
        checkoutQuery.set('plan', plan);
    }
    if (typeof method === 'string') {
        checkoutQuery.set('method', method);
    }

    const query = checkoutQuery.toString();
    const requestedNext = query ? `/checkout?${query}` : '/checkout';
    const safeNext = sanitizeNextUrl(requestedNext) ?? '/checkout';

    return `/login?next=${encodeURIComponent(safeNext)}`;
}

export const routes: Routes = [
    {
        matcher: recipeCookingMatcher,
        canMatch: [authenticatedMatchGuard],
        loadComponent: cookingComponent,
        data: { cookingContext: 'private' },
    },
    {
        matcher: recipeCookingMatcher,
        canMatch: [guestOnlyMatchGuard],
        loadComponent: () =>
            import('./pages/recipes/cooking-mode/cooking-guest-redirect-page.component').then(
                (m) => m.CookingGuestRedirectPageComponent,
            ),
    },
    {
        matcher: exploreRecipeCookingMatcher,
        loadComponent: cookingComponent,
        data: { cookingContext: 'explore' },
    },
    // Grupa tras dla zalogowanych użytkowników - publiczne widoki w MainLayout (App Shell)
    {
        path: '',
        component: MainLayoutComponent,
        canMatch: [authenticatedMatchGuard],
        children: [
            {
                path: '',
                loadComponent: () =>
                    import('./pages/landing/landing-page.component').then(
                        (m) => m.LandingPageComponent,
                    ),
            },
            {
                path: 'cookbooks',
                loadComponent: () =>
                    import('./pages/cookbooks/published-cookbooks-page.component').then(
                        (m) => m.PublishedCookbooksPageComponent,
                    ),
            },
            {
                path: 'cookbooks/:id',
                loadComponent: () =>
                    import('./pages/cookbooks/public-cookbook-detail-page.component').then(
                        (m) => m.PublicCookbookDetailPageComponent,
                    ),
            },
            {
                path: 'explore',
                loadComponent: () =>
                    import('./pages/explore/explore-page.component').then(
                        (m) => m.ExplorePageComponent,
                    ),
            },
            {
                path: 'pricing',
                loadComponent: () =>
                    import('./pages/pricing/pricing-page').then((m) => m.PricingPageComponent),
            },
            {
                path: 'checkout/success',
                loadComponent: () =>
                    import('./pages/checkout/checkout-success/checkout-success-page').then(
                        (m) => m.CheckoutSuccessPageComponent,
                    ),
            },
            {
                path: 'checkout/cancel',
                loadComponent: () =>
                    import('./pages/checkout/checkout-cancel/checkout-cancel-page').then(
                        (m) => m.CheckoutCancelPageComponent,
                    ),
            },
            {
                path: 'checkout',
                loadComponent: () =>
                    import('./pages/checkout/checkout-page').then((m) => m.CheckoutPageComponent),
                canActivate: [checkoutAccessGuard],
            },
            {
                path: 'legal/subscription',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'subscription',
                    title: 'Regulamin subskrypcji',
                },
            },
            {
                path: 'legal/terms',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'terms',
                    title: 'Regulamin Serwisu',
                },
            },
            {
                path: 'legal/privacy',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'privacy',
                    title: 'Polityka prywatności',
                },
            },
            {
                path: 'legal/publisher',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'publisher',
                    title: 'Wydawca serwisu',
                },
            },
            // Kanoniczny URL z slugiem - explore/recipes/:id-:slug
            {
                matcher: exploreRecipeIdSlugMatcher,
                loadComponent: () =>
                    import('./pages/explore/explore-recipe-detail/explore-recipe-detail-page.component').then(
                        (m) => m.ExploreRecipeDetailPageComponent,
                    ),
                canDeactivate: [unsavedChangesGuard],
                data: { urlPrefix: 'explore/recipes' },
            },
            // Legacy URL - explore/recipes/:id (normalizacja do formatu kanonicznego)
            {
                matcher: exploreRecipeIdOnlyMatcher,
                loadComponent: () =>
                    import('./pages/recipes/recipe-url-normalization/recipe-url-normalization-page.component').then(
                        (m) => m.RecipeUrlNormalizationPageComponent,
                    ),
                data: { context: 'public', urlPrefix: 'explore/recipes' },
            },
            {
                path: 'dashboard',
                loadComponent: () =>
                    import('./pages/dashboard/dashboard-page.component').then(
                        (m) => m.DashboardPageComponent,
                    ),
                canMatch: [usernameCompleteMatchGuard],
                data: { breadcrumb: 'Dashboard' },
            },
            {
                path: 'my-recipies',
                loadComponent: () =>
                    import('./pages/recipes/recipes-list/recipes-list-page.component').then(
                        (m) => m.RecipesListPageComponent,
                    ),
                canMatch: [usernameCompleteMatchGuard],
                data: { breadcrumb: 'Moje przepisy' },
            },
            {
                path: 'my-recipes',
                pathMatch: 'full',
                redirectTo: 'my-recipies',
            },
            {
                path: 'recipes',
                pathMatch: 'full',
                redirectTo: 'my-recipies',
            },
            {
                path: 'recipes',
                loadChildren: () =>
                    import('./pages/recipes/recipes.routes').then((m) => m.recipesRoutes),
                canMatch: [usernameCompleteMatchGuard],
                data: { breadcrumb: 'Moje przepisy' },
            },
            {
                path: 'collections',
                loadChildren: () =>
                    import('./pages/collections/collections.routes').then(
                        (m) => m.collectionsRoutes,
                    ),
                canMatch: [usernameCompleteMatchGuard],
                data: { breadcrumb: 'Kolekcje' },
            },
            {
                path: 'shopping',
                loadComponent: () =>
                    import('./pages/shopping/shopping-page.component').then(
                        (m) => m.ShoppingPageComponent,
                    ),
                canMatch: [usernameCompleteMatchGuard],
                data: { breadcrumb: 'Zakupy' },
            },
            {
                path: 'admin',
                loadChildren: () => import('./pages/admin/admin.routes').then((m) => m.adminRoutes),
                canMatch: [usernameCompleteMatchGuard, adminRoleMatchGuard],
                data: { breadcrumb: 'Panel administracyjny' },
            },
            {
                path: 'settings',
                loadComponent: () =>
                    import('./pages/settings/profile-settings-page.component').then(
                        (m) => m.ProfileSettingsPageComponent,
                    ),
                canMatch: [usernameCompleteMatchGuard],
                data: { breadcrumb: 'Ustawienia' },
            },
            // Auth routes - dostępne również dla zalogowanych (sesja może istnieć przy niezweryfikowanym e-mailu)
            {
                path: 'register',
                loadComponent: () =>
                    import('./pages/register/register-page.component').then(
                        (m) => m.RegisterPageComponent,
                    ),
            },
            {
                path: 'register/verify-sent',
                loadComponent: () =>
                    import('./pages/auth/register-verify-sent/register-verify-sent-page.component').then(
                        (m) => m.RegisterVerifySentPageComponent,
                    ),
            },
            {
                path: 'login',
                loadComponent: () =>
                    import('./pages/login/login-page.component').then((m) => m.LoginPageComponent),
            },
            {
                path: 'auth/callback',
                loadComponent: () =>
                    import('./pages/auth/auth-callback/auth-callback-page.component').then(
                        (m) => m.AuthCallbackPageComponent,
                    ),
            },
            {
                path: 'auth/complete-profile',
                loadComponent: () =>
                    import('./pages/auth/complete-profile/complete-profile-page.component').then(
                        (m) => m.CompleteProfilePageComponent,
                    ),
                canActivate: [oauthCompleteProfileGuard],
            },
            {
                path: 'email-confirmed',
                loadComponent: () =>
                    import('./pages/auth/email-confirmed/email-confirmed-page.component').then(
                        (m) => m.EmailConfirmedPageComponent,
                    ),
            },
            {
                path: 'email-confirmation-invalid',
                loadComponent: () =>
                    import('./pages/auth/email-confirmation-invalid/email-confirmation-invalid-page.component').then(
                        (m) => m.EmailConfirmationInvalidPageComponent,
                    ),
            },
            // Technical error page - no guard required
            {
                path: 'forbidden',
                loadComponent: () =>
                    import('./pages/forbidden/forbidden-page.component').then(
                        (m) => m.ForbiddenPageComponent,
                    ),
            },
        ],
    },
    // Grupa tras dla gości - publiczne widoki w PublicLayout
    {
        path: '',
        component: PublicLayoutComponent,
        canMatch: [guestOnlyMatchGuard],
        children: [
            {
                path: '',
                loadComponent: () =>
                    import('./pages/landing/landing-page.component').then(
                        (m) => m.LandingPageComponent,
                    ),
            },
            {
                path: 'cookbooks',
                loadComponent: () =>
                    import('./pages/cookbooks/published-cookbooks-page.component').then(
                        (m) => m.PublishedCookbooksPageComponent,
                    ),
            },
            {
                path: 'cookbooks/:id',
                loadComponent: () =>
                    import('./pages/cookbooks/public-cookbook-detail-page.component').then(
                        (m) => m.PublicCookbookDetailPageComponent,
                    ),
            },
            {
                path: 'explore',
                loadComponent: () =>
                    import('./pages/explore/explore-page.component').then(
                        (m) => m.ExplorePageComponent,
                    ),
            },
            {
                path: 'pricing',
                loadComponent: () =>
                    import('./pages/pricing/pricing-page').then((m) => m.PricingPageComponent),
            },
            {
                path: 'checkout',
                redirectTo: (route) => checkoutLoginRedirect(route.queryParams),
                pathMatch: 'full',
            },
            {
                path: 'settings',
                redirectTo: () => '/login?next=%2Fsettings',
                pathMatch: 'full',
            },
            {
                path: 'checkout/success',
                redirectTo: () => '/login?next=%2Fcheckout',
                pathMatch: 'full',
            },
            {
                path: 'checkout/cancel',
                redirectTo: () => '/login?next=%2Fcheckout',
                pathMatch: 'full',
            },
            {
                path: 'legal/subscription',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'subscription',
                    title: 'Regulamin subskrypcji',
                },
            },
            {
                path: 'legal/terms',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'terms',
                    title: 'Regulamin Serwisu',
                },
            },
            {
                path: 'legal/privacy',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'privacy',
                    title: 'Polityka prywatności',
                },
            },
            {
                path: 'legal/publisher',
                loadComponent: () =>
                    import('./pages/legal/legal-page.component').then((m) => m.LegalPageComponent),
                data: {
                    page: 'publisher',
                    title: 'Wydawca serwisu',
                },
            },
            // Kanoniczny URL z slugiem - explore/recipes/:id-:slug
            {
                matcher: exploreRecipeIdSlugMatcher,
                loadComponent: () =>
                    import('./pages/explore/explore-recipe-detail/explore-recipe-detail-page.component').then(
                        (m) => m.ExploreRecipeDetailPageComponent,
                    ),
                data: { urlPrefix: 'explore/recipes' },
            },
            // Legacy URL - explore/recipes/:id (normalizacja do formatu kanonicznego)
            {
                matcher: exploreRecipeIdOnlyMatcher,
                loadComponent: () =>
                    import('./pages/recipes/recipe-url-normalization/recipe-url-normalization-page.component').then(
                        (m) => m.RecipeUrlNormalizationPageComponent,
                    ),
                data: { context: 'public', urlPrefix: 'explore/recipes' },
            },
            {
                path: 'dashboard',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fdashboard';
                },
                pathMatch: 'full',
            },
            {
                path: 'shopping',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fshopping';
                },
                pathMatch: 'full',
            },
            {
                path: 'admin',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fadmin';
                },
                pathMatch: 'full',
            },
            {
                path: 'admin/dashboard',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fadmin%2Fdashboard';
                },
                pathMatch: 'full',
            },
            {
                path: 'admin/users',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fadmin%2Fusers';
                },
                pathMatch: 'full',
            },
            {
                path: 'admin/recipes',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fadmin%2Frecipes';
                },
                pathMatch: 'full',
            },
            {
                path: 'admin/cookbooks',
                redirectTo: () => {
                    // Redirect guests to login with return URL
                    return '/login?returnUrl=%2Fadmin%2Fcookbooks';
                },
                pathMatch: 'full',
            },
            {
                path: 'recipes/:id',
                redirectTo: (route) => {
                    // Przekierowanie ze starej ścieżki /recipes/:id na /explore/recipes/:id dla gości
                    const id = route.params['id'] as string;
                    const query = new URLSearchParams(route.queryParams as Record<string, string>).toString();
                    return `/explore/recipes/${id}${query ? `?${query}` : ''}`;
                },
                pathMatch: 'full',
            },
            {
                path: 'register',
                loadComponent: () =>
                    import('./pages/register/register-page.component').then(
                        (m) => m.RegisterPageComponent,
                    ),
            },
            {
                path: 'register/verify-sent',
                loadComponent: () =>
                    import('./pages/auth/register-verify-sent/register-verify-sent-page.component').then(
                        (m) => m.RegisterVerifySentPageComponent,
                    ),
            },
            {
                path: 'login',
                loadComponent: () =>
                    import('./pages/login/login-page.component').then((m) => m.LoginPageComponent),
            },
            // Email verification routes - dostępne również dla gości
            {
                path: 'auth/callback',
                loadComponent: () =>
                    import('./pages/auth/auth-callback/auth-callback-page.component').then(
                        (m) => m.AuthCallbackPageComponent,
                    ),
            },
            {
                path: 'auth/complete-profile',
                redirectTo: '/login',
                pathMatch: 'full',
            },
            {
                path: 'email-confirmed',
                loadComponent: () =>
                    import('./pages/auth/email-confirmed/email-confirmed-page.component').then(
                        (m) => m.EmailConfirmedPageComponent,
                    ),
            },
            {
                path: 'email-confirmation-invalid',
                loadComponent: () =>
                    import('./pages/auth/email-confirmation-invalid/email-confirmation-invalid-page.component').then(
                        (m) => m.EmailConfirmationInvalidPageComponent,
                    ),
            },
            // Technical error page - no guard required
            {
                path: 'forbidden',
                loadComponent: () =>
                    import('./pages/forbidden/forbidden-page.component').then(
                        (m) => m.ForbiddenPageComponent,
                    ),
            },
        ],
    },
];
