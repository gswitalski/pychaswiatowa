import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { render } from '@testing-library/angular';
import { RecipeDetailViewComponent } from './recipe-detail-view.component';
import type { RecipeDetailDto } from '../../../../../shared/contracts/types';
import { RecipeNoteService } from '../../../core/services/recipe-note.service';
import { UnsavedChangesService } from '../../../core/services/unsaved-changes.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';

function recipe(overrides: Partial<RecipeDetailDto> = {}): RecipeDetailDto {
    return {
        id: 1,
        user_id: 'user-1',
        name: 'Zupa',
        description: null,
        image_path: null,
        visibility: 'PUBLIC',
        category_id: null,
        category_name: null,
        ingredients: [],
        steps: [],
        tips: [],
        tags: [],
        servings: 4,
        is_termorobot: false,
        prep_time_minutes: 10,
        total_time_minutes: 20,
        diet_type: null,
        cuisine: null,
        difficulty: null,
        is_grill: false,
        in_my_plan: false,
        collection_ids: [],
        normalized_ingredients_status: 'PENDING',
        normalized_ingredients_updated_at: null,
        average_rating: null,
        ratings_count: 0,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        author: { id: 'user-1', username: 'autor' },
        variant_name: 'Klasyczna',
        active_variant_count: 1,
        ...overrides,
    } as RecipeDetailDto;
}

async function setup(
    current: RecipeDetailDto,
    isAuthenticated = false,
    showPageHeader = false,
) {
    const rendered = await render(RecipeDetailViewComponent, {
        imports: [NoopAnimationsModule],
        providers: [
            { provide: RecipeNoteService, useValue: { setNote: vi.fn() } },
            { provide: UnsavedChangesService, useValue: { setDirty: vi.fn(), clear: vi.fn() } },
            { provide: MatDialog, useValue: { open: vi.fn() } },
            { provide: MatSnackBar, useValue: { open: vi.fn() } },
        ],
        componentInputs: {
            recipe: current,
            isLoading: false,
            error: null,
            isAuthenticated,
            isOwner: false,
            headerMode: 'guest',
            pageTitle: current.name ?? 'Zupa',
            showPageHeader,
        },
    });
    return rendered;
}

describe('RecipeDetailViewComponent — przełącznik wariantów', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    it('ukrywa przełącznik dla jednego wariantu', async () => {
        const { container } = await setup(recipe());

        expect(container.querySelector('.variant-switcher')).toBeNull();
    });

    it('renderuje zakładki dla 2–3 wariantów i wyróżnia aktywny', async () => {
        const { container } = await setup(recipe({
            active_variant_count: 2,
            variants: [
                { recipe_id: 1, variant_name: 'Klasyczna', is_default: true, sort_order: 0, image_path: null, chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null } },
                { recipe_id: 2, variant_name: 'Wegańska', is_default: false, sort_order: 1, image_path: null, chips: { diet_type: 'VEGAN', is_termorobot: false, is_grill: false, difficulty: null, servings: null } },
            ],
        }));

        expect(container.querySelectorAll('[role="tab"]').length).toBe(2);
        expect(container.querySelector('[role="tab"][aria-selected="true"]')).toBeTruthy();
    });

    it('pokazuje etykietę AI i oba ostrzeżenia przy składnikach aktywnego wariantu', async () => {
        const { container } = await setup(recipe({
            active_variant_count: 2,
            variants: [
                {
                    recipe_id: 1,
                    variant_name: 'Bez laktozy',
                    text_origin: 'ai',
                    diet_warning: true,
                    is_default: true,
                    sort_order: 0,
                    image_path: null,
                    chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null },
                },
                {
                    recipe_id: 2,
                    variant_name: 'Klasyczna',
                    text_origin: 'human',
                    diet_warning: false,
                    is_default: false,
                    sort_order: 1,
                    image_path: null,
                    chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null },
                },
            ],
        }));

        const aiButton = container.querySelector('[role="tab"][aria-label="Bez laktozy"]');
        expect(aiButton?.textContent).toContain('Bez laktozy');
        expect(aiButton?.textContent).not.toContain('Wariant przygotowany przez AI');
        expect(aiButton?.getAttribute('aria-description')).toBe('Wariant przygotowany przez AI');
        const humanButton = container.querySelector('[role="tab"][aria-label="Klasyczna"]');
        expect(humanButton?.getAttribute('aria-description')).toBeNull();
        const note = container.querySelector('.variant-switcher pych-recipe-text-ai-label');
        expect(note?.textContent).toContain('Wariant przygotowany przez AI');
        expect(note?.textContent).toContain('Skład, proporcje i parametry mogą być nietrafione.');
        expect(container.textContent).toContain('Sprawdź skład produktu.');
        expect(container.querySelector('pych-recipe-text-ai-label mat-icon')).toBeNull();
    });

    it('ukrywa metadane, gdy wariant nie jest zwrócony przez API', async () => {
        const rendered = await setup(recipe({
            text_origin: 'ai',
            diet_warning: true,
            variants: [],
        }));
        const { container } = rendered;

        expect(container.querySelector('.variant-switcher')).toBeNull();
        expect(container.querySelector('pych-recipe-text-ai-label')).toBeTruthy();
        expect(container.textContent).toContain('Sprawdź skład produktu.');

        rendered.fixture.componentRef.setInput('recipe', recipe({
            text_origin: null,
            diet_warning: false,
            variants: undefined,
        }));
        rendered.fixture.detectChanges();
        expect(container.querySelector('pych-recipe-text-ai-label')?.textContent).toBe('');
        expect(container.textContent).not.toContain('Sprawdź skład produktu.');
    });

    it('pokazuje tylko dozwolone stany wariantów i nie tworzy pustego spanu', async () => {
        const { container } = await setup(recipe({
            active_variant_count: 2,
            variants: [
                {
                    recipe_id: 1,
                    variant_name: 'Klasyczna',
                    is_default: true,
                    sort_order: 0,
                    image_path: null,
                    user_action_state: {
                        is_favorite: true,
                        wants_to_try: false,
                        in_plan: true,
                        in_collection: false,
                        has_note: false,
                        my_rating: 5,
                    },
                    chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null },
                },
                {
                    recipe_id: 2,
                    variant_name: 'Wegańska',
                    is_default: false,
                    sort_order: 1,
                    image_path: null,
                    user_action_state: {
                        is_favorite: false,
                        wants_to_try: false,
                        in_plan: true,
                        in_collection: false,
                        has_note: false,
                        my_rating: 4,
                    },
                    chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null },
                },
            ],
        }), true);

        expect(container.querySelectorAll('.variant-state').length).toBe(1);
        expect(container.textContent).toContain('ulubiony');
        expect(container.textContent).not.toContain('w planie');
        expect(container.textContent).not.toContain('ocena 5');
    });

    it('renderuje listę rozwijaną dla co najmniej 4 wariantów', async () => {
        const { container } = await setup(recipe({
            active_variant_count: 4,
            variants: Array.from({ length: 4 }, (_, index) => ({
                recipe_id: index + 1,
                variant_name: `Wariant ${index + 1}`,
                is_default: index === 0,
                sort_order: index,
                image_path: null,
                chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null },
            })),
        }));

        expect(container.querySelector('mat-select')).toBeTruthy();
        expect(container.querySelectorAll('mat-option').length).toBe(0);
        expect(container.querySelector('mat-select[aria-label="Wariant przepisu"]')).toBeTruthy();
    });

    it('dla listy rozwijanej nie renderuje stanu zawierającego tylko plan i ocenę', async () => {
        const { container } = await setup(recipe({
            active_variant_count: 4,
            variants: Array.from({ length: 4 }, (_, index) => ({
                recipe_id: index + 1,
                variant_name: `Wariant ${index + 1}`,
                is_default: index === 0,
                sort_order: index,
                image_path: null,
                user_action_state: index === 0
                    ? {
                        is_favorite: false,
                        wants_to_try: false,
                        in_plan: true,
                        in_collection: false,
                        has_note: false,
                        my_rating: 3,
                    }
                    : {
                        is_favorite: false,
                        wants_to_try: false,
                        in_plan: false,
                        in_collection: true,
                        has_note: false,
                        my_rating: null,
                    },
                chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null },
            })),
        }));

        expect(container.querySelector('.variant-state')).toBeNull();
        expect(container.textContent).not.toContain('ocena 3');
    });

    it('pokazuje baner ratunku z powodem odpowiedzi API', async () => {
        const { container } = await setup(recipe({
            active_variant_count: 2,
            variant_resolution: {
                reason: 'VARIANT_DELETED',
                message: 'Ten wariant został usunięty',
            },
            variants: [
                { recipe_id: 1, variant_name: 'Klasyczna', is_default: true, sort_order: 0, image_path: null, chips: { diet_type: null, is_termorobot: false, is_grill: false, difficulty: null, servings: null } },
                { recipe_id: 2, variant_name: 'Wegańska', is_default: false, sort_order: 1, image_path: null, chips: { diet_type: 'VEGAN', is_termorobot: false, is_grill: false, difficulty: null, servings: null } },
            ],
        }));

        expect(container.querySelector('.variant-resolution')?.textContent).toContain('usunięty');
    });

    it('nie dubluje tytułu przepisu w pasku akcji', async () => {
        const current = recipe();
        const { container } = await setup(current, true, true);

        expect(container.querySelector('.page-header__title')).toBeNull();
        expect(container.querySelector('.recipe-title')?.textContent).toContain(current.name);
        expect(container.querySelector('pych-page-header')).toBeTruthy();
    });

    it('pokazuje aktywny przycisk Gotuj dla przepisu z krokami', async () => {
        const { container } = await setup(recipe({
            steps: [{ type: 'item', content: 'Wymieszaj' }],
        }));
        const button = Array.from(container.querySelectorAll('button')).find(
            (element) => element.textContent?.includes('Gotuj'),
        );

        expect(button).toBeTruthy();
        expect(button?.hasAttribute('disabled')).toBe(false);
    });

    it('pokazuje komunikat i wyłącza Gotuj bez kroków item', async () => {
        const { container } = await setup(recipe({
            steps: [{ type: 'header', content: 'Sekcja' }],
        }));
        const button = Array.from(container.querySelectorAll('button')).find(
            (element) => element.textContent?.includes('Gotuj'),
        );

        expect(button?.hasAttribute('disabled')).toBe(true);
        expect(container.textContent).toContain('Brak kroków do gotowania');
    });

    it('umieszcza Gotuj w nagłówku, nie nad Składnikami, i wyłącza bez kroków item', async () => {
        const { container } = await setup(recipe({
            steps: [{ type: 'header', content: 'Sekcja' }],
            ingredients: [{ type: 'item', content: 'Ziemniaki' }],
        }));
        const button = Array.from(container.querySelectorAll('button')).find(
            (element) => element.textContent?.includes('Gotuj'),
        );
        const header = container.querySelector('.recipe-header-section');
        const detailsColumn = container.querySelector('.recipe-details__column');

        expect(button).toBeTruthy();
        expect(header?.contains(button!)).toBe(true);
        expect(detailsColumn?.contains(button!)).toBe(false);
        expect(detailsColumn?.textContent).toContain('Składniki');
        expect(button?.hasAttribute('disabled')).toBe(true);
    });
});
