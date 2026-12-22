import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ExploreRecipeDetailPageComponent } from './explore-recipe-detail-page.component';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { RecipesService } from '../../recipes/services/recipes.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { MyPlanService } from '../../../core/services/my-plan.service';
import { SlugService } from '../../../shared/services/slug.service';
import { BrowserTabTitleService } from '../../../core/services/browser-tab-title.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import type { RecipeDetailDto } from '../../../../../shared/contracts/types';

function recipe(name: string | null): RecipeDetailDto {
    return {
        id: 1,
        user_id: 'user-1',
        name,
        description: null,
        image_path: null,
        visibility: 'PUBLIC',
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
        variant_name: 'Wegańska',
        active_variant_count: 2,
    } as RecipeDetailDto;
}

describe('ExploreRecipeDetailPageComponent — tytuł karty', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    function setup(request: Subject<RecipeDetailDto>) {
        const setBrandTitle = vi.fn();
        const setRecipeTitle = vi.fn();
        TestBed.configureTestingModule({
            imports: [ExploreRecipeDetailPageComponent],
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
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: RecipesService, useValue: { deleteRecipe: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zurek' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle, setRecipeTitle } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        });
        const component = TestBed.createComponent(ExploreRecipeDetailPageComponent).componentInstance as unknown as {
            loadRecipe(id: number, slug?: string): void;
            pageTitle(): string;
        };
        return { component, setBrandTitle, setRecipeTitle };
    }

    it('ustawia nazwę bez wariantu i zachowuje pageTitle z wariantem', () => {
        const request = new Subject<RecipeDetailDto>();
        const { component, setRecipeTitle } = setup(request);

        component.loadRecipe(1, 'zurek');
        request.next(recipe('  Żurek  '));

        expect(setRecipeTitle).toHaveBeenCalledWith('  Żurek  ');
        expect(component.pageTitle()).toBe('  Żurek   · Wegańska');
    });

    it('ustawia markę dla pustej nazwy i błędu', () => {
        const request = new Subject<RecipeDetailDto>();
        const test = setup(request);
        test.component.loadRecipe(1, 'zurek');
        request.next(recipe('   '));
        request.error({ message: 'forbidden', status: 403 });

        expect(test.setRecipeTitle).toHaveBeenCalledWith('   ');
        expect(test.setBrandTitle).toHaveBeenCalled();
    });

    it('onCook przechodzi do trybu explore z bieżącym wariantem', () => {
        const navigateByUrl = vi.fn();
        TestBed.configureTestingModule({
            imports: [ExploreRecipeDetailPageComponent],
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
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn() } },
                { provide: RecipesService, useValue: { deleteRecipe: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn() } } },
                { provide: MyPlanService, useValue: { planChanges: new Subject() } },
                { provide: SlugService, useValue: { slugify: () => 'zurek' } },
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        });
        const component = TestBed.createComponent(ExploreRecipeDetailPageComponent).componentInstance;
        component.state.set({
            recipe: { ...recipe('Żurek'), steps: [{ type: 'item', content: 'Wymieszaj' }] },
            isLoading: false,
            error: null,
        });

        component.onCook();

        expect(navigateByUrl).toHaveBeenCalledWith('/explore/recipes/1-zurek/cooking?variant=9', {
            state: { cookingOrigin: true },
        });
    });
});
