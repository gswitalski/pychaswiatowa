import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { Subject } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { RecipeDetailPageComponent } from './recipe-detail-page.component';
import { RecipesService } from '../services/recipes.service';
import { AiRecipeDraftService } from '../services/ai-recipe-draft.service';
import { RecipeDraftStateService } from '../services/recipe-draft-state.service';
import { AiCreditsService } from '../../../core/services/ai-credits.service';
import { AiCreditsExhaustedApiError } from '../../../core/models/ai-credits.model';
import { SupabaseService } from '../../../core/services/supabase.service';
import { MyPlanService } from '../../../core/services/my-plan.service';
import { SlugService } from '../../../shared/services/slug.service';
import { BrowserTabTitleService, BRAND_TITLE } from '../../../core/services/browser-tab-title.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import type { RecipeDetailDto } from '../../../../../shared/contracts/types';

function recipe(id: number): RecipeDetailDto {
    return {
        id,
        user_id: 'user-1',
        name: 'Zupa',
        description: null,
        image_path: null,
        visibility: 'PRIVATE',
        category_id: null,
        category_name: null,
        ingredients: [],
        steps: [],
        tips: [],
        tags: [],
        servings: null,
        is_termorobot: false,
        prep_time_minutes: null,
        total_time_minutes: null,
        diet_type: null,
        cuisine: null,
        difficulty: null,
        is_grill: false,
        in_my_plan: false,
        collection_ids: [],
        normalized_ingredients_status: 'PENDING',
        normalized_ingredients_updated_at: null,
        average_rating: null,
        ratings_count: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        author: { id: 'user-1', username: 'autor' },
        variant_name: null,
        active_variant_count: 1,
    } as RecipeDetailDto;
}

describe('RecipeDetailPageComponent — ochrona przed spóźnioną odpowiedzią', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    it('ignoruje odpowiedź starszego żądania po odpowiedzi nowszego', () => {
        const requests = new Map<number, Subject<RecipeDetailDto>>();
        const getRecipeById = vi.fn((id: number) => {
            const request = new Subject<RecipeDetailDto>();
            requests.set(id, request);
            return request.asObservable();
        });

        TestBed.configureTestingModule({
            imports: [RecipeDetailPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { queryParams: {}, paramMap: { get: () => null } },
                        paramMap: new Subject(),
                        queryParamMap: new Subject(),
                    },
                },
                { provide: Router, useValue: { createUrlTree: vi.fn(), navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        });
        const fixture = TestBed.createComponent(RecipeDetailPageComponent);
        const component = fixture.componentInstance as unknown as {
            loadRecipe(id: number, slug?: string): void;
            recipe(): RecipeDetailDto | null;
        };

        component.loadRecipe(1, 'zupa');
        component.loadRecipe(2, 'zupa');
        requests.get(2)!.next(recipe(2));
        requests.get(1)!.next(recipe(1));

        expect(component.recipe()?.id).toBe(2);
    });

    it('ustawia tytuł z przyciętej nazwy po udanej odpowiedzi', () => {
        const request = new Subject<RecipeDetailDto>();
        const setRecipeTitle = vi.fn();

        TestBed.configureTestingModule({
            imports: [RecipeDetailPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { queryParams: {}, paramMap: { get: () => null } },
                        paramMap: new Subject(),
                        queryParamMap: new Subject(),
                    },
                },
                { provide: Router, useValue: { createUrlTree: vi.fn(), navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        });
        const component = TestBed.createComponent(RecipeDetailPageComponent).componentInstance as unknown as {
            loadRecipe(id: number, slug?: string): void;
        };

        component.loadRecipe(1, 'zupa');
        request.next({ ...recipe(1), name: '  Żurek  ' });

        expect(setRecipeTitle).toHaveBeenCalledWith('  Żurek  ');
    });

    it('wraca do marki po błędzie ładowania', () => {
        const request = new Subject<RecipeDetailDto>();
        const setBrandTitle = vi.fn();

        TestBed.configureTestingModule({
            imports: [RecipeDetailPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { queryParams: {}, paramMap: { get: () => null } },
                        paramMap: new Subject(),
                        queryParamMap: new Subject(),
                    },
                },
                { provide: Router, useValue: { createUrlTree: vi.fn(), navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle, setRecipeTitle: vi.fn() } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        });
        const component = TestBed.createComponent(RecipeDetailPageComponent).componentInstance as unknown as {
            loadRecipe(id: number, slug?: string): void;
        };

        component.loadRecipe(1, 'zupa');
        request.error({ message: 'not found', status: 404 });

        expect(setBrandTitle).toHaveBeenCalled();
        expect(BRAND_TITLE).toBe('PychaŚwiatowa');
    });

    it('onCook przechodzi do trybu z bieżącym wariantem', () => {
        const navigateByUrl = vi.fn();
        TestBed.configureTestingModule({
            imports: [RecipeDetailPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            queryParams: { variant: '9' },
                            queryParamMap: { get: () => '9' },
                            paramMap: { get: () => null },
                        },
                        paramMap: new Subject(),
                        queryParamMap: new Subject(),
                    },
                },
                { provide: Router, useValue: { createUrlTree: vi.fn(), navigateByUrl } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        });
        const component = TestBed.createComponent(RecipeDetailPageComponent).componentInstance;
        component.state.set({
            recipe: { ...recipe(1), steps: [{ type: 'item', content: 'Wymieszaj' }] },
            isLoading: false,
            error: null,
        });

        component.onCook();

        expect(navigateByUrl).toHaveBeenCalledWith('/recipes/1-zupa/cooking?variant=9', {
            state: { cookingOrigin: true },
        });
    });
});

describe('RecipeDetailPageComponent — PS-185 korekta edytorska', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    const draftResponse = {
        draft: {
            name: 'Inna nazwa',
            description: 'Poprawiony opis',
            ingredients_raw: 'woda',
            steps_raw: 'Gotuj',
            category_name: null,
            tags: [],
            servings: 2,
            prep_time_minutes: null,
            total_time_minutes: null,
            diet_type: null,
            cuisine: null,
            difficulty: null,
            is_termorobot: true,
            is_grill: false,
            is_air_fryer: false,
        },
        meta: { confidence: 1, warnings: [], changes_summary: ['Poprawiono opis'] },
    };

    function setup(options: {
        remaining?: number | null;
        limitType?: 'lifetime' | 'monthly' | 'unlimited';
        loading?: boolean;
        correctRecipe?: ReturnType<typeof vi.fn>;
        recipeId?: number;
    } = {}) {
        const navigate = vi.fn().mockResolvedValue(true);
        const setDraft = vi.fn();
        const refreshCredits = vi.fn();
        const dialogOpen = vi.fn();
        const snackOpen = vi.fn();
        const correctRecipe = options.correctRecipe ?? vi.fn().mockResolvedValue(draftResponse);
        const recipeId = options.recipeId ?? 11;

        TestBed.configureTestingModule({
            imports: [RecipeDetailPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { queryParams: {}, paramMap: { get: () => null } },
                        paramMap: new Subject(),
                        queryParamMap: new Subject(),
                    },
                },
                { provide: Router, useValue: { createUrlTree: vi.fn(), navigateByUrl: vi.fn(), navigate } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: AiRecipeDraftService, useValue: { correctRecipe } },
                { provide: RecipeDraftStateService, useValue: { setDraft } },
                {
                    provide: AiCreditsService,
                    useValue: {
                        credits: () => ({
                            limitType: options.limitType ?? 'lifetime',
                            draft: { total: 3, used: 0, remaining: options.remaining ?? 2 },
                            image: { total: 1, used: 0, remaining: 1 },
                            nextResetAt: null,
                            loading: options.loading ?? false,
                            error: false,
                        }),
                        refreshCredits,
                    },
                },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
                { provide: MatSnackBar, useValue: { open: snackOpen } },
                { provide: MatDialog, useValue: { open: dialogOpen } },
            ],
        });

        const component = TestBed.createComponent(RecipeDetailPageComponent).componentInstance;
        component.currentUserId.set('user-1');
        component.state.set({
            recipe: { ...recipe(recipeId), id: recipeId },
            isLoading: false,
            error: null,
        });
        return { component, navigate, setDraft, refreshCredits, dialogOpen, snackOpen, correctRecipe };
    }

    it('GWT 2: sukces woła API raz, setDraft bez variantContext i nawiguje do edycji', async () => {
        const { component, navigate, setDraft, refreshCredits, correctRecipe } = setup({ recipeId: 11 });

        await component.onEditorialCorrect();

        expect(correctRecipe).toHaveBeenCalledTimes(1);
        expect(correctRecipe).toHaveBeenCalledWith(11);
        expect(refreshCredits).toHaveBeenCalledTimes(1);
        expect(setDraft).toHaveBeenCalledWith(
            draftResponse.draft,
            draftResponse.meta,
            null,
            null,
            { recipeId: 11 },
        );
        expect(navigate).toHaveBeenCalledWith(['/recipes', 11, 'edit']);
    });

    it('GWT 2: drugi klik przy loadingu nie woła API', async () => {
        let resolveCorrect: (value: typeof draftResponse) => void = () => undefined;
        const correctRecipe = vi.fn().mockImplementation(
            () => new Promise((resolve) => {
                resolveCorrect = resolve;
            }),
        );
        const { component } = setup({ correctRecipe });

        const first = component.onEditorialCorrect();
        const second = component.onEditorialCorrect();
        expect(correctRecipe).toHaveBeenCalledTimes(1);

        resolveCorrect(draftResponse);
        await Promise.all([first, second]);
        expect(correctRecipe).toHaveBeenCalledTimes(1);
    });

    it('GWT 8: remaining === 0 otwiera dialog i nie woła API, także przy loading kredytów', async () => {
        const { component, dialogOpen, correctRecipe } = setup({ remaining: 0, loading: true });

        await component.onEditorialCorrect();

        expect(correctRecipe).not.toHaveBeenCalled();
        expect(dialogOpen).toHaveBeenCalledTimes(1);
    });

    it('GWT 8: 402 z API otwiera dialog i zostaje na szczegółach', async () => {
        const correctRecipe = vi.fn().mockRejectedValue(new AiCreditsExhaustedApiError({
            error: 'AI_CREDITS_EXHAUSTED',
            message: 'Wyczerpano pulę kredytów AI.',
            details: {
                credit_type: 'draft',
                credits_used: 3,
                credits_total: 3,
                limit_type: 'lifetime',
                next_reset_at: null,
                upgrade_url: '/pricing',
            },
        }));
        const { component, dialogOpen, navigate } = setup({ correctRecipe, remaining: 1 });

        await component.onEditorialCorrect();

        expect(dialogOpen).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('GWT 8: admin unlimited idzie od razu do API mimo remaining 0', async () => {
        const { component, correctRecipe, dialogOpen } = setup({
            remaining: 0,
            limitType: 'unlimited',
        });

        await component.onEditorialCorrect();

        expect(dialogOpen).not.toHaveBeenCalled();
        expect(correctRecipe).toHaveBeenCalledTimes(1);
    });

    it('GWT 9: błąd API zostawia szczegóły i pokazuje komunikat', async () => {
        const correctRecipe = vi.fn().mockRejectedValue(new Error('Błąd modelu'));
        const { component, snackOpen, navigate, setDraft } = setup({ correctRecipe });

        await component.onEditorialCorrect();

        expect(snackOpen).toHaveBeenCalledWith('Błąd modelu', 'OK', { duration: 5000 });
        expect(navigate).not.toHaveBeenCalled();
        expect(setDraft).not.toHaveBeenCalled();
        expect(component.recipe()?.id).toBe(11);
    });

    it('GWT 11: korekta używa id otwartego wariantu', async () => {
        const { component, correctRecipe, setDraft } = setup({ recipeId: 29 });

        await component.onEditorialCorrect();

        expect(correctRecipe).toHaveBeenCalledWith(29);
        expect(setDraft).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            null,
            null,
            { recipeId: 29 },
        );
    });
});
