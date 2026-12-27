import '@angular/compiler';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { FormBuilder, FormControl } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, of, throwError } from 'rxjs';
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

describe('RecipeFormPageComponent — PS-157 pochodzenie obrazu', () => {
    function createComponent() {
        const injector = Injector.create({
            providers: [
                { provide: FormBuilder, useValue: new FormBuilder() },
                { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({})) } },
                { provide: Router, useValue: { navigate: vi.fn() } },
                { provide: MatDialog, useValue: {} },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: CategoriesService, useValue: { categories: signal([]), loadCategories: () => of([]) } },
                { provide: AuthService, useValue: { isAuthenticated: () => true, appRole: () => 'premium' } },
                {
                    provide: RecipesService,
                    useValue: {
                        getRecipeById: vi.fn(),
                        uploadRecipeImage: vi.fn(),
                        updateRecipe: vi.fn(),
                        createAiRecipeVariant: vi.fn(),
                    },
                },
                { provide: MeApiService, useValue: { getMe: () => of({ features: { recipe_variants: { enabled: false } } }) } },
                { provide: RecipeDraftStateService, useValue: { hasDraft: () => false, consumeDraft: () => null, clearDraft: vi.fn() } },
                { provide: AiRecipeImageService, useValue: {} },
                { provide: AiCreditsService, useValue: { isExhausted: () => false, refreshCredits: vi.fn() } },
                { provide: SlugService, useValue: { slugify: (value: string) => value } },
                { provide: ImageCompressionService, useValue: {} },
            ],
        });
        return runInInjectionContext(injector, () => new RecipeFormPageComponent());
    }

    it('scen. 1/5: przechowuje pending file i wybrany origin w stanie formularza', () => {
        const component = createComponent();
        const file = new File(['x'], 'manual.webp', { type: 'image/webp' });
        component.onImageEvent({ type: 'pendingFileChanged', file, origin: 'photography', source: 'manual' });
        expect(component.pendingImageFile()).toBe(file);
        expect(component.pendingImageOrigin()).toBe('photography');
        expect(component.pendingImageSource()).toBe('manual');
    });

    it('scen. 3/4/10: generator ustawia blokadę, a zapis pochodzenia nie zmienia kredytów', () => {
        const component = createComponent();
        component.onImageEvent({
            type: 'uploaded',
            imagePath: 'images/generated.webp',
            imageOrigin: 'full_visualization',
            imageOriginLocked: true,
        });
        expect(component.currentImageOrigin()).toBe('full_visualization');
        expect(component.currentImageOriginLocked()).toBe(true);
        expect(component.pendingImageFile()).toBeNull();
    });

    it('scen. 1–2: pokazuje zapowiedź AI i przelicza ostrzeżenie po zmianie nazwy', () => {
        const component = createComponent();
        component.ngOnInit();
        const context = {
            sourceRecipeId: 7,
            familyName: 'Zupa',
            visibility: 'PRIVATE',
            source: 'variant_instruction',
            instruction: 'wersja klasyczna',
        } as const;
        (component as unknown as { variantDraftContext: { set(value: unknown): void } })
            .variantDraftContext.set(context);
        component.form.controls.variantName.setValue('Klasyczna');

        expect(component.variantReviewHasAiText()).toBe(true);
        expect(component.variantReviewDietWarning()).toBe(false);
        component.form.controls.variantName.setValue('Cukrzycowy wariant');
        expect(component.variantReviewDietWarning()).toBe(true);
    });

    it('scen. 1–2: przekazuje instrukcję przy zapisie i nie zapisuje przy wyjściu bez zmian', () => {
        const component = createComponent();
        component.ngOnInit();
        const recipes = (component as unknown as { recipesService: { createAiRecipeVariant: ReturnType<typeof vi.fn> } }).recipesService;
        const router = (component as unknown as { router: { navigate: ReturnType<typeof vi.fn> } }).router;
        const clearDraft = (component as unknown as { draftStateService: { clearDraft: ReturnType<typeof vi.fn> } }).draftStateService.clearDraft;
        (component as unknown as { variantDraftContext: { set(value: unknown): void } }).variantDraftContext.set({
            sourceRecipeId: 7,
            familyName: 'Zupa',
            visibility: 'PRIVATE',
            source: 'variant_instruction',
            instruction: 'bez laktozy',
        });
        component.recipeId.set(7);
        component.form.patchValue({ name: 'Zupa', variantName: 'Bez laktozy' });
        component.ingredientsArray.push(new FormControl('mleko'));
        component.stepsArray.push(new FormControl('Gotuj'));
        recipes.createAiRecipeVariant.mockReturnValue(of({
            recipe_id: 8,
            recipe: { id: 8, name: 'Zupa' },
        }));

        component.onSubmit();

        expect(recipes.createAiRecipeVariant).toHaveBeenCalledWith(
            7,
            expect.objectContaining({ instruction: 'bez laktozy' }),
        );
        expect(clearDraft).toHaveBeenCalledTimes(1);

        component.form.markAsPristine();
        component.onCancel();
        expect(clearDraft).toHaveBeenCalledTimes(2);
        expect(router.navigate).toHaveBeenCalledWith(['/recipes', 7, 'edit']);
        expect(recipes.createAiRecipeVariant).toHaveBeenCalledTimes(1);
    });

    it('scen. 9: błąd zapisu zachowuje formularz i nie ustawia lokalnych metadanych', () => {
        const component = createComponent();
        component.ngOnInit();
        const recipes = (component as unknown as { recipesService: { createAiRecipeVariant: ReturnType<typeof vi.fn> } }).recipesService;
        (component as unknown as { variantDraftContext: { set(value: unknown): void } }).variantDraftContext.set({
            sourceRecipeId: 7,
            familyName: 'Zupa',
            visibility: 'PRIVATE',
            source: 'variant_instruction',
            instruction: 'diabetyk',
        });
        component.recipeId.set(7);
        component.form.patchValue({ name: 'Zupa', variantName: 'Diabetyk' });
        component.ingredientsArray.push(new FormControl('mąka'));
        component.stepsArray.push(new FormControl('Gotuj'));
        recipes.createAiRecipeVariant.mockReturnValue(
            throwError(() => new Error('Błąd zapisu')),
        );

        component.onSubmit();

        expect(component.error()).toBe('Błąd zapisu');
        expect(component.form.controls.variantName.value).toBe('Diabetyk');
        expect((component as unknown as { textOrigin?: unknown }).textOrigin).toBeUndefined();
        expect((component as unknown as { dietWarning?: unknown }).dietWarning).toBeUndefined();
    });
});

describe('RecipeFormPageComponent — PS-164 pochodzenie zdjęcia przy tworzeniu', () => {
    it('submit z pending file bez origin nie woła createRecipe; po origin woła raz', () => {
        const createRecipe = vi.fn().mockReturnValue(of({ id: 42, name: 'Zupa' }));
        const uploadRecipeImage = vi.fn().mockReturnValue(of({
            image_origin: 'photography',
            image_origin_locked: false,
        }));
        const injector = Injector.create({
            providers: [
                { provide: FormBuilder, useValue: new FormBuilder() },
                { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({})) } },
                { provide: Router, useValue: { navigate: vi.fn() } },
                { provide: MatDialog, useValue: {} },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                { provide: CategoriesService, useValue: { categories: signal([]), loadCategories: () => of([]) } },
                { provide: AuthService, useValue: { isAuthenticated: () => true, appRole: () => 'user' } },
                {
                    provide: RecipesService,
                    useValue: {
                        getRecipeById: vi.fn(),
                        createRecipe,
                        uploadRecipeImage,
                        updateRecipe: vi.fn(),
                        createAiRecipeVariant: vi.fn(),
                    },
                },
                { provide: MeApiService, useValue: { getMe: () => of({ features: { recipe_variants: { enabled: false } } }) } },
                { provide: RecipeDraftStateService, useValue: { hasDraft: () => false, consumeDraft: () => null, clearDraft: vi.fn() } },
                { provide: AiRecipeImageService, useValue: {} },
                { provide: AiCreditsService, useValue: { isExhausted: () => false, refreshCredits: vi.fn() } },
                { provide: SlugService, useValue: { slugify: (value: string) => value } },
                { provide: ImageCompressionService, useValue: {} },
            ],
        });
        const component = runInInjectionContext(injector, () => new RecipeFormPageComponent());
        component.ngOnInit();
        component.form.patchValue({ name: 'Zupa' });
        component.ingredientsArray.push(new FormControl('mleko'));
        component.stepsArray.push(new FormControl('Gotuj'));

        const file = new File(['x'], 'manual.webp', { type: 'image/webp' });
        component.onImageEvent({ type: 'pendingFileChanged', file });

        component.onSubmit();

        expect(createRecipe).not.toHaveBeenCalled();
        expect(component.error()).toBe('Wybierz pochodzenie zdjęcia przed zapisaniem.');
        expect(component.saving()).toBe(false);

        component.onImageEvent({ type: 'pendingFileChanged', file, origin: 'photography', source: 'manual' });
        component.onSubmit();

        expect(createRecipe).toHaveBeenCalledTimes(1);
        expect(uploadRecipeImage).toHaveBeenCalledTimes(1);
    });
});

describe('RecipeFormPageComponent — PS-185 korekta edytorska', () => {
    const recipe = {
        id: 7,
        user_id: 'user-1',
        name: 'Zupa rodzinna',
        variant_name: 'Klasyczna',
        description: 'Stary opis',
        image_path: 'images/zupa.webp',
        image_origin: 'photography',
        visibility: 'PUBLIC',
        category_id: 3,
        category_name: 'Zupy',
        ingredients: [{ type: 'item', content: 'woda' }],
        steps: [{ type: 'item', content: 'Gotuj' }],
        tips: [{ type: 'item', content: 'Podawaj ciepło' }],
        tags: [{ name: 'obiad' }],
        servings: 4,
        is_termorobot: true,
        is_grill: false,
        is_air_fryer: true,
        prep_time_minutes: 15,
        total_time_minutes: 40,
        diet_type: 'VEGETARIAN',
        cuisine: 'POLISH',
        difficulty: 'EASY',
        in_my_plan: false,
        collection_ids: [],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        author: { id: 'user-1', username: 'autor' },
        active_variant_count: 2,
    };

    const correctionDraft = {
        name: 'Nowa nazwa AI',
        description: 'Poprawiony opis',
        ingredients_raw: '1 l wody',
        steps_raw: 'Gotuj 20 minut',
        tips_raw: 'Podawaj od razu',
        category_name: 'Desery',
        tags: ['nowy'],
        servings: 8,
        prep_time_minutes: 5,
        total_time_minutes: 10,
        diet_type: 'VEGAN',
        cuisine: 'ITALIAN',
        difficulty: 'HARD',
        is_termorobot: false,
        is_grill: true,
        is_air_fryer: false,
    };

    function createEditComponent(options: {
        consumeDraft?: () => unknown;
        hasDraft?: boolean;
        recipeOverrides?: Record<string, unknown>;
        categories?: { id: number; name: string }[];
    } = {}) {
        const updateRecipe = vi.fn().mockReturnValue(of(undefined));
        const getRecipeById = vi.fn().mockReturnValue(of({ ...recipe, ...options.recipeOverrides }));
        const navigate = vi.fn();
        const consumeDraft = vi.fn(options.consumeDraft ?? (() => null));
        const injector = Injector.create({
            providers: [
                { provide: FormBuilder, useValue: new FormBuilder() },
                { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '7' })) } },
                { provide: Router, useValue: { navigate } },
                { provide: MatDialog, useValue: {} },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
                {
                    provide: CategoriesService,
                    useValue: {
                        categories: signal(options.categories ?? [{ id: 3, name: 'Zupy' }, { id: 9, name: 'Desery' }]),
                        loadCategories: () => of([]),
                    },
                },
                { provide: AuthService, useValue: { isAuthenticated: () => true, appRole: () => 'user' } },
                {
                    provide: RecipesService,
                    useValue: {
                        getRecipeById,
                        updateRecipe,
                        renameRecipeVariant: vi.fn(),
                    },
                },
                { provide: MeApiService, useValue: { getMe: () => of({ features: { recipe_variants: { enabled: true } } }) } },
                {
                    provide: RecipeDraftStateService,
                    useValue: {
                        hasDraft: () => options.hasDraft ?? false,
                        consumeDraft,
                        clearDraft: vi.fn(),
                    },
                },
                { provide: AiRecipeImageService, useValue: {} },
                { provide: AiCreditsService, useValue: { isExhausted: () => false, refreshCredits: vi.fn() } },
                { provide: SlugService, useValue: { slugify: (value: string) => value } },
                { provide: ImageCompressionService, useValue: {} },
            ],
        });
        const component = runInInjectionContext(injector, () => new RecipeFormPageComponent());
        component.ngOnInit();
        return { component, updateRecipe, navigate, consumeDraft, getRecipeById };
    }

    it('GWT 5 i 3–4: nakłada treść AI, zachowuje pola poza AI i wypełnione metadane', () => {
        const { component } = createEditComponent({
            hasDraft: true,
            consumeDraft: () => ({
                draft: correctionDraft,
                meta: { confidence: 1, warnings: [], changes_summary: ['Poprawiono opis', 'Poprawiono składniki'] },
                variantContext: null,
                webSearchContext: null,
                correctionContext: { recipeId: 7 },
            }),
        });

        expect(component.isEditMode()).toBe(true);
        expect(component.isVariantReview()).toBe(false);
        expect(component.form.controls.name.value).toBe('Zupa rodzinna');
        expect(component.form.controls.variantName.value).toBe('Klasyczna');
        expect(component.form.controls.visibility.value).toBe('PUBLIC');
        expect(component.currentImageUrl()).toBe('images/zupa.webp');
        expect(component.form.controls.isTermorobot.value).toBe(true);
        expect(component.form.controls.isGrill.value).toBe(false);
        expect(component.form.controls.isAirFryer.value).toBe(true);
        expect(component.form.controls.description.value).toBe('Poprawiony opis');
        expect(component.ingredientsArray.at(0).value).toBe('1 l wody');
        expect(component.stepsArray.at(0).value).toBe('Gotuj 20 minut');
        expect(component.tipsArray.at(0).value).toBe('Podawaj od razu');
        expect(component.form.controls.servings.value).toBe(4);
        expect(component.form.controls.prepTimeMinutes.value).toBe(15);
        expect(component.form.controls.dietType.value).toBe('VEGETARIAN');
        expect(component.form.controls.categoryId.value).toBe(3);
        expect(component.tagsArray.at(0).value).toBe('obiad');
        expect(component.visibleDraftChangesSummary()).toEqual(['Poprawiono opis', 'Poprawiono składniki']);
    });

    it('GWT 3–4: uzupełnia tylko puste metadane z draftu', () => {
        const { component } = createEditComponent({
            hasDraft: true,
            recipeOverrides: {
                servings: null,
                prep_time_minutes: null,
                total_time_minutes: null,
                diet_type: null,
                cuisine: null,
                difficulty: null,
                category_id: null,
                tags: [],
            },
            consumeDraft: () => ({
                draft: correctionDraft,
                meta: { confidence: 1, warnings: [], changes_summary: [] },
                variantContext: null,
                webSearchContext: null,
                correctionContext: { recipeId: 7 },
            }),
        });

        expect(component.form.controls.servings.value).toBe(8);
        expect(component.form.controls.prepTimeMinutes.value).toBe(5);
        expect(component.form.controls.dietType.value).toBe('VEGAN');
        expect(component.form.controls.categoryId.value).toBe(9);
        expect(component.tagsArray.at(0).value).toBe('nowy');
        expect(component.visibleDraftChangesSummary()).toEqual([]);
        expect(component.form.controls.name.value).toBe('Zupa rodzinna');
    });

    it('GWT 7: Anuluj wraca do szczegółów bez updateRecipe', () => {
        const { component, updateRecipe, navigate } = createEditComponent({
            hasDraft: true,
            consumeDraft: () => ({
                draft: correctionDraft,
                meta: { confidence: 1, warnings: [], changes_summary: ['Zmiana'] },
                variantContext: null,
                webSearchContext: null,
                correctionContext: { recipeId: 7 },
            }),
        });

        component.onCancel();

        expect(updateRecipe).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith(['/recipes', '7-Zupa rodzinna']);
    });

    it('GWT 6: Zapisz zmiany woła PUT istniejącej edycji', () => {
        const { component, updateRecipe } = createEditComponent({
            hasDraft: true,
            consumeDraft: () => ({
                draft: correctionDraft,
                meta: { confidence: 1, warnings: [], changes_summary: ['Zmiana'] },
                variantContext: null,
                webSearchContext: null,
                correctionContext: { recipeId: 7 },
            }),
        });

        component.onSubmit();

        expect(updateRecipe).toHaveBeenCalledTimes(1);
        expect(updateRecipe).toHaveBeenCalledWith(
            7,
            expect.objectContaining({
                name: 'Zupa rodzinna',
                description: 'Poprawiony opis',
                ingredients_raw: '1 l wody',
            }),
            null,
        );
    });

    it('odświeżenie edycji bez stanu korekty zostawia treść z GET', () => {
        const { component, getRecipeById } = createEditComponent({ hasDraft: false });

        expect(getRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
        expect(component.form.controls.description.value).toBe('Stary opis');
        expect(component.ingredientsArray.at(0).value).toBe('woda');
        expect(component.visibleDraftChangesSummary()).toEqual([]);
    });
});

