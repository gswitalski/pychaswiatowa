import 'zone.js';
import 'zone.js/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { RecipesService } from '../services/recipes.service';
import { RecipeUrlNormalizationPageComponent } from './recipe-url-normalization-page.component';

describe('RecipeUrlNormalizationPageComponent — zapis wejścia (PS-152)', () => {
    const getExploreRecipeById = vi.fn();
    const getRecipeById = vi.fn();
    const navigateByUrl = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        getExploreRecipeById.mockReset().mockReturnValue(of({ id: 7, name: 'Zupa' }));
        getRecipeById.mockReset().mockReturnValue(of({ id: 7, name: 'Zupa' }));
        navigateByUrl.mockReset().mockResolvedValue(true);
        TestBed.resetTestingModule();
    });

    async function run(context: 'public' | 'private'): Promise<void> {
        TestBed.configureTestingModule({
            imports: [RecipeUrlNormalizationPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: { get: () => '7' },
                            data: { context },
                            queryParams: {},
                        },
                    },
                },
                {
                    provide: Router,
                    useValue: {
                        createUrlTree: vi.fn((commands: string[]) => commands.join('')),
                        navigateByUrl,
                    },
                },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById } },
                { provide: RecipesService, useValue: { getRecipeById } },
            ],
        });
        const fixture = TestBed.createComponent(RecipeUrlNormalizationPageComponent);
        fixture.detectChanges();
        await fixture.whenStable();
    }

    it('kontekst prywatny: pobiera przepis z recordVisit=false i przekierowuje', async () => {
        await run('private');

        expect(getRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
        expect(getExploreRecipeById).not.toHaveBeenCalled();
        expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa', { replaceUrl: true });
    });

    it('kontekst publiczny: pobiera przepis z recordVisit=false i przekierowuje', async () => {
        await run('public');

        expect(getExploreRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
        expect(getRecipeById).not.toHaveBeenCalled();
        expect(navigateByUrl).toHaveBeenCalledWith('/explore/recipes/7-zupa', { replaceUrl: true });
    });
});
