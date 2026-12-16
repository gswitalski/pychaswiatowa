import { Injectable, inject } from '@angular/core';
import { from, map, Observable } from 'rxjs';
import { SupabaseService } from './supabase.service';
import {
    AdminSummaryDto,
    AppRole,
    AdminRecipeIngredientsNormalizationResponseDto,
    CreateAdminCookbookCommand,
    CreateAdminCookbookResponseDto,
    GetAdminCookbookDetailsResponseDto,
    GetAdminCookbooksResponseDto,
    GetAdminRecipeIngredientsResponseDto,
    GetAdminRecipesQueryDto,
    GetAdminRecipesResponseDto,
    GetAdminRecipeDetailVisitsResponseDto,
    GetAdminUsersQueryDto,
    GetAdminUsersResponseDto,
    SearchAdminCookbookRecipesResponseDto,
    AddAdminCookbookRecipesCommand,
    AddAdminCookbookRecipesResponseDto,
    AddAdminRecipeToCookbooksCommand,
    AddAdminRecipeToCookbooksResponseDto,
    GetAdminCookbookRecipeTargetsResponseDto,
    ReorderAdminCookbookRecipesCommand,
    SetAdminCookbookCoverCommand,
    SetAdminCookbookCoverResponseDto,
    GenerateAdminCookbookAiCoverResponseDto,
    SetAdminCookbookAiCoverCommand,
    SetAdminCookbookAiCoverResponseDto,
    GenerateAdminCookbookTextResponseDto,
    UpdateAdminCookbookTextsCommand,
    UpdateAdminCookbookTextsResponseDto,
    UpdateAdminUserAiCreditsCommand,
    UpdateAdminUserAiCreditsResponseDto,
    UpdateAdminUserRoleResponseDto,
    UpdateAdminCookbookFlagCommand,
    UpdateAdminCookbookFlagResponseDto,
    UpdateAdminCookbookFieldCommand,
    UpdateAdminCookbookFieldResponseDto,
    UpdateAdminCookbookColorCommand,
    UpdateAdminCookbookColorResponseDto,
    AdminRecipeImageOriginCommand,
    AdminRecipeImageOriginResponseDto,
} from '../../../../shared/contracts/types';

@Injectable({
    providedIn: 'root',
})
export class AdminApiService {
    private readonly supabase = inject(SupabaseService);

    getUsers(query: GetAdminUsersQueryDto): Observable<GetAdminUsersResponseDto> {
        const queryParams = new URLSearchParams();

        if (query.page !== undefined) {
            queryParams.append('page', query.page.toString());
        }
        if (query.page_size !== undefined) {
            queryParams.append('page_size', query.page_size.toString());
        }
        if (query.sort_by) {
            queryParams.append('sort_by', query.sort_by);
        }
        if (query.sort_dir) {
            queryParams.append('sort_dir', query.sort_dir);
        }

        const queryString = queryParams.toString();
        const endpoint = queryString ? `admin/users?${queryString}` : 'admin/users';

        return from(
            this.supabase.functions.invoke<GetAdminUsersResponseDto>(endpoint, {
                method: 'GET',
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd pobierania listy użytkowników'
                    ) as Error & {
                        status?: number;
                    };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się pobrać listy użytkowników');
                }

                return response.data;
            })
        );
    }

    getRecipes(query: GetAdminRecipesQueryDto): Observable<GetAdminRecipesResponseDto> {
        const queryParams = new URLSearchParams();

        if (query.page !== undefined) queryParams.append('page', query.page.toString());
        if (query.page_size !== undefined) queryParams.append('page_size', query.page_size.toString());
        if (query.sort_by) queryParams.append('sort_by', query.sort_by);
        if (query.sort_dir) queryParams.append('sort_dir', query.sort_dir);
        if (query.id !== undefined) queryParams.append('id', query.id.toString());
        if (query.name?.trim()) queryParams.append('name', query.name.trim());
        if (query.author?.trim()) queryParams.append('author', query.author.trim());
        for (const categoryId of query.category_id ?? []) {
            queryParams.append('category_id', categoryId.toString());
        }
        if (query.uncategorized) queryParams.append('uncategorized', 'true');
        if (query.created_from) queryParams.append('created_from', query.created_from);
        if (query.created_to) queryParams.append('created_to', query.created_to);
        if (query.rating_min !== undefined) queryParams.append('rating_min', query.rating_min.toString());
        if (query.rating_max !== undefined) queryParams.append('rating_max', query.rating_max.toString());
        if (query.ratings_count_min !== undefined) {
            queryParams.append('ratings_count_min', query.ratings_count_min.toString());
        }
        if (query.ratings_count_max !== undefined) {
            queryParams.append('ratings_count_max', query.ratings_count_max.toString());
        }
        if (query.is_grill) queryParams.append('is_grill', 'true');
        if (query.is_termorobot) queryParams.append('is_termorobot', 'true');

        const queryString = queryParams.toString();
        const endpoint = queryString ? `admin/recipes?${queryString}` : 'admin/recipes';

        return from(
            this.supabase.functions.invoke<GetAdminRecipesResponseDto>(endpoint, {
                method: 'GET',
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd pobierania listy przepisów publicznych'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się pobrać listy przepisów publicznych');
                }

                return response.data;
            })
        );
    }

    setRecipeImageOrigin(
        recipeId: number,
        origin: AdminRecipeImageOriginCommand['image_origin'],
    ): Observable<AdminRecipeImageOriginResponseDto> {
        return this.invokeAdmin<AdminRecipeImageOriginResponseDto>(
            `admin/recipes/${recipeId}/image-origin`,
            { method: 'PATCH', body: { image_origin: origin } },
            'Nie udało się zmienić klasyfikacji zdjęcia.',
        );
    }

    getRecipeIngredients(id: number): Observable<GetAdminRecipeIngredientsResponseDto> {
        return from(
            this.supabase.functions.invoke<GetAdminRecipeIngredientsResponseDto>(
                `admin/recipes/${id}/ingredients`,
                { method: 'GET' }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd pobierania składników przepisu'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się pobrać składników przepisu');
                }

                return response.data;
            })
        );
    }

    getRecipeVisits(
        recipeId: number,
        query: { page?: number; page_size?: number } = {}
    ): Observable<GetAdminRecipeDetailVisitsResponseDto> {
        const params = new URLSearchParams();
        if (query.page !== undefined) params.append('page', query.page.toString());
        if (query.page_size !== undefined) params.append('page_size', query.page_size.toString());
        const queryString = params.toString();
        const endpoint = `admin/recipes/${recipeId}/visits${queryString ? `?${queryString}` : ''}`;

        return this.invokeAdmin<GetAdminRecipeDetailVisitsResponseDto>(
            endpoint,
            { method: 'GET' },
            'Nie udało się pobrać wejść.'
        );
    }

    normalizeRecipeIngredients(
        id: number
    ): Observable<AdminRecipeIngredientsNormalizationResponseDto> {
        return from(
            this.supabase.functions.invoke<AdminRecipeIngredientsNormalizationResponseDto>(
                `admin/recipes/${id}/ingredients/normalize`,
                { method: 'POST' }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd uruchamiania normalizacji składników'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się uruchomić normalizacji składników');
                }

                return response.data;
            })
        );
    }

    getSummary(): Observable<AdminSummaryDto> {
        return from(
            this.supabase.functions.invoke<AdminSummaryDto>('admin/summary', {
                method: 'GET',
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(response.error.message || 'Błąd pobierania danych admina') as Error & {
                        status?: number;
                    };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się pobrać podsumowania panelu administracyjnego');
                }

                return response.data;
            })
        );
    }

    getCookbooks(): Observable<GetAdminCookbooksResponseDto> {
        return from(
            this.supabase.functions.invoke<GetAdminCookbooksResponseDto>('admin/cookbooks', {
                method: 'GET',
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd pobierania książek kucharskich'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się pobrać książek kucharskich');
                }

                return response.data;
            })
        );
    }

    getRecipeCookbookTargets(recipeId: number): Observable<GetAdminCookbookRecipeTargetsResponseDto> {
        return this.invokeAdmin<GetAdminCookbookRecipeTargetsResponseDto>(
            `admin/recipes/${recipeId}/cookbooks`,
            { method: 'GET' },
            'Nie udało się wczytać książek.'
        );
    }

    addRecipeToCookbooks(
        recipeId: number,
        command: Omit<AddAdminRecipeToCookbooksCommand, 'recipe_id'>
    ): Observable<AddAdminRecipeToCookbooksResponseDto> {
        return this.invokeAdmin<AddAdminRecipeToCookbooksResponseDto>(
            `admin/recipes/${recipeId}/cookbooks`,
            { method: 'POST', body: { recipe_id: recipeId, ...command } },
            'Nie udało się dodać przepisu.'
        );
    }

    createCookbook(
        command: CreateAdminCookbookCommand
    ): Observable<CreateAdminCookbookResponseDto> {
        return from(
            this.supabase.functions.invoke<CreateAdminCookbookResponseDto>('admin/cookbooks', {
                method: 'POST',
                body: command,
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd zapisywania książki kucharskiej'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się zapisać książki kucharskiej');
                }

                return response.data;
            })
        );
    }

    updateCookbookField(
        id: number,
        command: UpdateAdminCookbookFieldCommand
    ): Observable<UpdateAdminCookbookFieldResponseDto> {
        return this.invokeAdmin<UpdateAdminCookbookFieldResponseDto>(
            `admin/cookbooks/${id}/field`,
            { method: 'PATCH', body: command },
            'Nie udało się zapisać książki.'
        );
    }

    updateCookbookTitleColor(
        id: number,
        command: UpdateAdminCookbookColorCommand
    ): Observable<UpdateAdminCookbookColorResponseDto> {
        return this.invokeAdmin<UpdateAdminCookbookColorResponseDto>(
            `admin/cookbooks/${id}/title-color`,
            { method: 'PATCH', body: command },
            'Nie udało się zapisać koloru.'
        );
    }

    deleteCookbook(id: number): Observable<void> {
        return this.invokeAdmin<void>(
            `admin/cookbooks/${id}`,
            { method: 'DELETE' },
            'Nie udało się usunąć książki.',
            false
        );
    }

    updateCookbookFlag(
        id: number,
        command: UpdateAdminCookbookFlagCommand
    ): Observable<UpdateAdminCookbookFlagResponseDto> {
        return this.invokeAdmin<UpdateAdminCookbookFlagResponseDto>(
            `admin/cookbooks/${id}/flags`,
            { method: 'PATCH', body: command },
            'Nie udało się zmienić flagi.'
        );
    }

    getCookbookDetails(id: number): Observable<GetAdminCookbookDetailsResponseDto> {
        return this.invokeAdmin<GetAdminCookbookDetailsResponseDto>(
            `admin/cookbooks/${id}`,
            { method: 'GET' },
            'Nie udało się pobrać książki kucharskiej'
        );
    }

    searchCookbookRecipes(
        id: number,
        title: string
    ): Observable<SearchAdminCookbookRecipesResponseDto> {
        const query = new URLSearchParams({ title: title.trim() }).toString();
        return this.invokeAdmin<SearchAdminCookbookRecipesResponseDto>(
            `admin/cookbooks/${id}/recipes?${query}`,
            { method: 'GET' },
            'Nie udało się wyszukać przepisów'
        );
    }

    addCookbookRecipes(
        id: number,
        command: AddAdminCookbookRecipesCommand
    ): Observable<AddAdminCookbookRecipesResponseDto> {
        return this.invokeAdmin<AddAdminCookbookRecipesResponseDto>(
            `admin/cookbooks/${id}/recipes`,
            { method: 'POST', body: command },
            'Nie udało się dodać przepisów'
        );
    }

    removeCookbookRecipe(id: number, recipeId: number): Observable<void> {
        return this.invokeAdmin<void>(
            `admin/cookbooks/${id}/recipes/${recipeId}`,
            { method: 'DELETE' },
            'Nie udało się usunąć przepisu z książki',
            false
        );
    }

    reorderCookbookRecipes(
        id: number,
        command: ReorderAdminCookbookRecipesCommand
    ): Observable<void> {
        return this.invokeAdmin<void>(
            `admin/cookbooks/${id}/recipes/order`,
            { method: 'PUT', body: command },
            'Nie udało się zapisać kolejności',
            false
        );
    }

    setCookbookCover(
        id: number,
        command: SetAdminCookbookCoverCommand
    ): Observable<SetAdminCookbookCoverResponseDto> {
        return this.invokeAdmin<SetAdminCookbookCoverResponseDto>(
            `admin/cookbooks/${id}/cover`,
            { method: 'POST', body: command },
            'Nie udało się zapisać okładki.'
        );
    }

    generateAiCookbookCover(id: number): Observable<GenerateAdminCookbookAiCoverResponseDto> {
        return this.invokeAdmin<GenerateAdminCookbookAiCoverResponseDto>(
            `admin/cookbooks/${id}/ai-cover/generate`,
            { method: 'POST', body: {} },
            'Nie udało się wygenerować okładki.'
        );
    }

    saveAiCookbookCover(
        id: number,
        command: SetAdminCookbookAiCoverCommand
    ): Observable<SetAdminCookbookAiCoverResponseDto> {
        return this.invokeAdmin<SetAdminCookbookAiCoverResponseDto>(
            `admin/cookbooks/${id}/ai-cover`,
            { method: 'POST', body: command },
            'Nie udało się zapisać okładki.'
        );
    }

    generateCookbookAiText(id: number): Observable<GenerateAdminCookbookTextResponseDto> {
        return this.invokeAdmin<GenerateAdminCookbookTextResponseDto>(
            `admin/cookbooks/${id}/ai-text/generate`,
            { method: 'POST', body: {} },
            'Nie udało się wygenerować podtytułu i opisu.'
        );
    }

    saveCookbookAiText(
        id: number,
        command: UpdateAdminCookbookTextsCommand
    ): Observable<UpdateAdminCookbookTextsResponseDto> {
        return this.invokeAdmin<UpdateAdminCookbookTextsResponseDto>(
            `admin/cookbooks/${id}/ai-text`,
            { method: 'POST', body: command },
            'Nie udało się zapisać podtytułu i opisu.'
        );
    }

    updateUserRole(userId: string, appRole: AppRole): Observable<UpdateAdminUserRoleResponseDto> {
        return from(
            this.supabase.functions.invoke<UpdateAdminUserRoleResponseDto>(
                `admin/users/${userId}/role`,
                {
                    method: 'PATCH',
                    body: { app_role: appRole },
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd aktualizacji roli użytkownika'
                    ) as Error & {
                        status?: number;
                    };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się zaktualizować roli użytkownika');
                }

                return response.data;
            })
        );
    }

    updateUserAiCredits(
        userId: string,
        command: UpdateAdminUserAiCreditsCommand
    ): Observable<UpdateAdminUserAiCreditsResponseDto> {
        return from(
            this.supabase.functions.invoke<UpdateAdminUserAiCreditsResponseDto>(
                `admin/users/${userId}/ai-credits`,
                {
                    method: 'PATCH',
                    body: command,
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd aktualizacji kredytów AI'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się zaktualizować kredytów AI');
                }

                return response.data;
            })
        );
    }

    getUserAiCredits(
        userId: string
    ): Observable<UpdateAdminUserAiCreditsResponseDto> {
        return from(
            this.supabase.functions.invoke<UpdateAdminUserAiCreditsResponseDto>(
                `admin/users/${userId}/ai-credits`,
                { method: 'GET' }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(
                        response.error.message || 'Błąd pobierania kredytów AI'
                    ) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }

                if (!response.data) {
                    throw new Error('Nie udało się pobrać kredytów AI');
                }

                return response.data;
            })
        );
    }

    private extractStatusFromError(error: {
        message?: string;
        status?: number;
        context?: { status?: number };
    }): number | null {
        if (error.status) return error.status;
        if (error.context?.status) return error.context.status;
        return null;
    }

    private invokeAdmin<T>(
        endpoint: string,
        options: {
            method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
            body?: unknown;
        },
        fallbackMessage: string,
        requireData = true
    ): Observable<T> {
        return from(
            this.supabase.functions.invoke<T>(endpoint, {
                ...options,
                body: options.body as Record<string, unknown> | undefined,
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(response.error.message || fallbackMessage) as Error & {
                        status?: number;
                    };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }
                if (requireData && !response.data) {
                    throw new Error(fallbackMessage);
                }
                return response.data as T;
            })
        );
    }
}
