import 'zone.js';
import 'zone.js/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { ExploreRecipesService } from './explore-recipes.service';

describe('ExploreRecipesService.getExploreRecipeById', () => {
    const invoke = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        invoke.mockReset();
        invoke.mockResolvedValue({ data: { id: 7 }, error: null });
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [{ provide: SupabaseService, useValue: { functions: { invoke } } }],
        });
    });

    it('bez opcji woła endpoint bez query', async () => {
        const service = TestBed.inject(ExploreRecipesService);

        await firstValueFrom(service.getExploreRecipeById(7));

        expect(invoke).toHaveBeenCalledWith('explore/recipes/7', { method: 'GET' });
    });

    it('przekazuje variant', async () => {
        const service = TestBed.inject(ExploreRecipesService);

        await firstValueFrom(service.getExploreRecipeById(7, 9));

        expect(invoke).toHaveBeenCalledWith('explore/recipes/7?variant=9', { method: 'GET' });
    });

    it('dopisuje record_visit=false przy wyłączonym zapisie wejścia', async () => {
        const service = TestBed.inject(ExploreRecipesService);

        await firstValueFrom(service.getExploreRecipeById(7, undefined, { recordVisit: false }));

        expect(invoke).toHaveBeenCalledWith('explore/recipes/7?record_visit=false', {
            method: 'GET',
        });
    });

    it('łączy variant i record_visit=false', async () => {
        const service = TestBed.inject(ExploreRecipesService);

        await firstValueFrom(service.getExploreRecipeById(7, 9, { recordVisit: false }));

        expect(invoke).toHaveBeenCalledWith('explore/recipes/7?variant=9&record_visit=false', {
            method: 'GET',
        });
    });

    it('nie dodaje record_visit, gdy recordVisit nie jest false', async () => {
        const service = TestBed.inject(ExploreRecipesService);

        await firstValueFrom(service.getExploreRecipeById(7, undefined, { recordVisit: true }));
        await firstValueFrom(service.getExploreRecipeById(7, undefined, {}));

        expect(invoke).toHaveBeenNthCalledWith(1, 'explore/recipes/7', { method: 'GET' });
        expect(invoke).toHaveBeenNthCalledWith(2, 'explore/recipes/7', { method: 'GET' });
    });
});
