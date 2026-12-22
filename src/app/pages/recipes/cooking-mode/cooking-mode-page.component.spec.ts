import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookingModePageComponent } from './cooking-mode-page.component';
import { RecipesService } from '../services/recipes.service';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { SlugService } from '../../../shared/services/slug.service';

const dto = {
    id: 7,
    name: 'Zupa',
    variant_name: 'Klasyczna',
    active_variant_count: 2,
    steps: [
        { type: 'header' as const, content: 'Przygotowanie' },
        { type: 'item' as const, content: 'Pokrój warzywa' },
        { type: 'item' as const, content: 'Gotuj przez 20 minut' },
    ],
    tips: [{ type: 'item' as const, content: 'Nie mieszaj zbyt często' }],
} as never;

describe('CookingModePageComponent', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        history.replaceState(null, '', window.location.href);
    });

    it('ładuje prywatny przepis bez zapisywania wizyty i nawiguje krokami', () => {
        const getRecipeById = vi.fn(() => of(dto));
        const router = { navigateByUrl: vi.fn() };
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'private' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: router },
                { provide: RecipesService, useValue: { getRecipeById } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });

        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const component = fixture.componentInstance;

        expect(getRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
        expect(component.currentItem()).toBe('Pokrój warzywa');
        expect(component.currentSection()).toBe('Przygotowanie');
        component.goNext();
        expect(component.currentNumber()).toBe(2);
        component.goNext();
        expect(component.isLast()).toBe(true);
        component.exit();
        expect(router.navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
    });

    it('wybiera endpoint explore i pokazuje stan bez kroków', () => {
        const request = new Subject<typeof dto>();
        const getExploreRecipeById = vi.fn(() => request.asObservable());
        const navigateByUrl = vi.fn();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'explore' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => '9' },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        request.next({ ...dto, steps: [] });
        fixture.detectChanges();

        expect(getExploreRecipeById).toHaveBeenCalledWith(7, 9, { recordVisit: false });
        expect(navigateByUrl).toHaveBeenCalledWith('/explore/recipes/7-zupa?variant=9');
    });

    it('wysyła GA tylko po udanym pokazaniu trybu', () => {
        const request = new Subject<typeof dto>();
        const gtag = vi.fn();
        vi.stubGlobal('gtag', gtag);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'explore' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        expect(gtag).not.toHaveBeenCalled();
        request.next(dto);

        expect(gtag).toHaveBeenCalledWith('event', 'recipe_cooking_mode_open', {
            recipe_id: 7,
            variant_id: 7,
        });
        vi.unstubAllGlobals();
    });

    it('działa po sukcesie bez dostępnego gtag', () => {
        const request = new Subject<typeof dto>();
        vi.stubGlobal('gtag', undefined);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'explore' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        request.next(dto);

        expect(fixture.componentInstance.recipe()?.id).toBe(7);
        vi.unstubAllGlobals();
    });

    it('pokazuje CTA logowania gościa przy błędzie 404 explore', () => {
        const request = new Subject<typeof dto>();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'explore' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl: vi.fn(), navigate: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        request.error({ status: 404, message: 'not found' });
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Zaloguj się');
        expect(fixture.nativeElement.textContent).toContain('Zarejestruj się');
    });

    it('normalizuje zły slug, pozostając w trybie gotowania', () => {
        const navigateByUrl = vi.fn();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'explore' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'błędny-slug') },
                            queryParamMap: { get: (key: string) => (key === 'variant' ? '9' : null) },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn() } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn(() => of(dto)) } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();

        expect(navigateByUrl).toHaveBeenCalledWith(
            '/explore/recipes/7-zupa/cooking?variant=9',
            { replaceUrl: true },
        );
    });

    it('cofa przyciskiem przez historię i odtwarza krok po przeglądarkowym Dalej', () => {
        const request = new Subject<typeof dto>();
        const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'private' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        request.next(dto);
        const component = fixture.componentInstance;
        component.goNext();
        component.goBack();

        expect(back).toHaveBeenCalled();
        window.dispatchEvent(new PopStateEvent('popstate', {
            state: { cookingSession: (component as unknown as { sessionId: string }).sessionId, cookingIndex: 0 },
        }));
        expect(component.currentNumber()).toBe(1);
        window.dispatchEvent(new PopStateEvent('popstate', {
            state: { cookingSession: (component as unknown as { sessionId: string }).sessionId, cookingIndex: 1 },
        }));
        expect(component.currentNumber()).toBe(2);
        back.mockRestore();
    });

    it('wychodzi do szczegółów po jednym Wstecz z pierwszego kroku', async () => {
        const request = new Subject<typeof dto>();
        const navigateByUrl = vi.fn();
        const replaceState = vi.spyOn(history, 'replaceState');
        const pushState = vi.spyOn(history, 'pushState');
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'private' },
                            paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl } },
                { provide: RecipesService, useValue: { getRecipeById: vi.fn(() => request.asObservable()) } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        request.next(dto);
        await new Promise((resolve) => window.setTimeout(resolve, 0));

        expect(replaceState).toHaveBeenCalledWith(
            expect.objectContaining({ cookingIndex: -1, cookingSentinel: true }),
            '',
            window.location.href,
        );
        expect(pushState).toHaveBeenCalledWith(
            expect.objectContaining({ cookingIndex: 0, cookingSentinel: false }),
            '',
            window.location.href,
        );
        expect(history.state.cookingIndex).toBe(0);
        window.dispatchEvent(new PopStateEvent('popstate', {
            state: {
                cookingSession: (fixture.componentInstance as unknown as { sessionId: string }).sessionId,
                cookingIndex: -1,
                cookingSentinel: true,
            },
        }));
        await new Promise((resolve) => window.setTimeout(resolve, 0));

        expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
        replaceState.mockRestore();
        pushState.mockRestore();
    });

    it('odrzuca spóźnioną odpowiedź starszego żądania', () => {
        const requests = new Map<number, Subject<typeof dto>>();
        const getRecipeById = vi.fn((id: number) => {
            const request = new Subject<typeof dto>();
            requests.set(id, request);
            return request.asObservable();
        });
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { cookingContext: 'private' },
                            paramMap: { get: (key: string) => (key === 'id' ? '1' : 'zupa') },
                            queryParamMap: { get: () => null },
                        },
                    },
                },
                { provide: Router, useValue: { navigateByUrl: vi.fn() } },
                { provide: RecipesService, useValue: { getRecipeById } },
                { provide: ExploreRecipesService, useValue: { getExploreRecipeById: vi.fn() } },
                { provide: SupabaseService, useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } } },
                { provide: SlugService, useValue: { slugify: () => 'zupa' } },
            ],
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const component = fixture.componentInstance as unknown as {
            loadRecipe(id: number, isExplore: boolean, slug: string | null): void;
            recipe(): typeof dto | null;
        };
        component.loadRecipe(1, false, 'zupa');
        component.loadRecipe(2, false, 'zupa');
        requests.get(2)!.next({ ...dto, id: 2 });
        requests.get(1)!.next({ ...dto, id: 1 });

        expect(component.recipe()?.id).toBe(2);
    });
});
