import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { Subject } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { RecipeDetailPageComponent } from './recipe-detail-page.component';
import { RecipesService } from '../services/recipes.service';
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
