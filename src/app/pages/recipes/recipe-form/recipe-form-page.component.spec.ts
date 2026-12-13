import '@angular/compiler';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiCreditsService } from '../../../core/services/ai-credits.service';
import { AuthService } from '../../../core/services/auth.service';
import { CategoriesService } from '../../../core/services/categories.service';
import { MeApiService } from '../../../core/services/me-api.service';
import { ImageCompressionService } from '../../../shared/services/image-compression.service';
import { SlugService } from '../../../shared/services/slug.service';
import { AiRecipeImageService } from '../services/ai-recipe-image.service';
import { RecipeDraftStateService } from '../services/recipe-draft-state.service';
import { RecipesService } from '../services/recipes.service';
import { mapLinesToAiRecipeImageContentItems, RecipeFormPageComponent } from './recipe-form-page.component';

describe('mapLinesToAiRecipeImageContentItems', () => {
    it('powinien mapować wiersze nagłówków i elementów na content items', () => {
        const result = mapLinesToAiRecipeImageContentItems([
            '# Sekcja',
            '  #  Druga sekcja  ',
            ' jajka ',
            'mleko',
        ]);

        expect(result).toEqual([
            { type: 'header', content: 'Sekcja' },
            { type: 'header', content: 'Druga sekcja' },
            { type: 'item', content: 'jajka' },
            { type: 'item', content: 'mleko' },
        ]);
    });
});

describe('RecipeFormPageComponent — pobranie przepisu do edycji (PS-152)', () => {
    it('pobiera przepis z recordVisit=false, by edycja nie zapisywała wejścia', () => {
        const request = new Subject<never>();
        const getRecipeById = vi.fn().mockReturnValue(request);
        const injector = Injector.create({
            providers: [
                { provide: FormBuilder, useValue: new FormBuilder() },
                { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '7' })) } },
                { provide: Router, useValue: {} },
                { provide: MatDialog, useValue: {} },
                { provide: MatSnackBar, useValue: {} },
                {
                    provide: CategoriesService,
                    useValue: {
                        categories: signal([]),
                        loadCategories: () => of([]),
                    },
                },
                {
                    provide: AuthService,
                    useValue: { isAuthenticated: () => true, appRole: () => 'user' },
                },
                { provide: RecipesService, useValue: { getRecipeById } },
                {
                    provide: MeApiService,
                    useValue: {
                        getMe: () => of({ features: { recipe_variants: { enabled: false } } }),
                    },
                },
                {
                    provide: RecipeDraftStateService,
                    useValue: { hasDraft: () => false, consumeDraft: () => null, clearDraft: vi.fn() },
                },
                { provide: AiRecipeImageService, useValue: {} },
                {
                    provide: AiCreditsService,
                    useValue: { isExhausted: () => false, refreshCredits: vi.fn() },
                },
                { provide: SlugService, useValue: { slugify: (value: string) => value } },
                { provide: ImageCompressionService, useValue: {} },
            ],
        });

        runInInjectionContext(injector, () => {
            const component = new RecipeFormPageComponent();
            component.ngOnInit();
        });

        expect(getRecipeById).toHaveBeenCalledTimes(1);
        expect(getRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
    });
});