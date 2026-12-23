import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
    ingredients: [
        { type: 'header' as const, content: 'Warzywa' },
        { type: 'item' as const, content: '2 marchewki' },
        { type: 'item' as const, content: '1 cebula' },
    ],
} as never;

interface MatchMediaController {
    setMobile: (matches: boolean) => void;
    removeListener: ReturnType<typeof vi.fn>;
}

function installMatchMedia(initialMobile: boolean): MatchMediaController {
    let matches = initialMobile;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const removeListener = vi.fn((_event: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener);
    });
    const mediaQuery = {
        get matches() {
            return matches;
        },
        media: '(max-width: 768px)',
        addEventListener: vi.fn((event: string, listener: (event: MediaQueryListEvent) => void) => {
            if (event === 'change') listeners.add(listener);
        }),
        removeEventListener: removeListener,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
        onchange: null,
    };
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn(() => mediaQuery),
    });
    return {
        setMobile: (next: boolean) => {
            matches = next;
            const event = { matches: next, media: mediaQuery.media } as MediaQueryListEvent;
            for (const listener of listeners) listener(event);
        },
        removeListener,
    };
}

function cookingProviders(options: {
    context?: 'private' | 'explore';
    variant?: string | null;
    getRecipeById?: ReturnType<typeof vi.fn>;
    getExploreRecipeById?: ReturnType<typeof vi.fn>;
    navigateByUrl?: ReturnType<typeof vi.fn>;
}) {
    return [
        {
            provide: ActivatedRoute,
            useValue: {
                snapshot: {
                    data: { cookingContext: options.context ?? 'private' },
                    paramMap: { get: (key: string) => (key === 'id' ? '7' : 'zupa') },
                    queryParamMap: { get: (key: string) => (key === 'variant' ? options.variant ?? null : null) },
                },
            },
        },
        { provide: Router, useValue: { navigateByUrl: options.navigateByUrl ?? vi.fn() } },
        { provide: RecipesService, useValue: { getRecipeById: options.getRecipeById ?? vi.fn(() => of(dto)) } },
        {
            provide: ExploreRecipesService,
            useValue: { getExploreRecipeById: options.getExploreRecipeById ?? vi.fn(() => of(dto)) },
        },
        {
            provide: SupabaseService,
            useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } },
        },
        { provide: SlugService, useValue: { slugify: () => 'zupa' } },
    ];
}

describe('CookingModePageComponent', () => {
    let matchMedia: MatchMediaController;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        history.replaceState(null, '', window.location.href);
        matchMedia = installMatchMedia(false);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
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

    it('pokazuje pełną listę składników wariantu z nagłówkami obok kroku od 769 px', () => {
        const getRecipeById = vi.fn(() => of(dto));
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById, variant: '9' }),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const root = fixture.nativeElement as HTMLElement;
        const panel = root.querySelector('aside.ingredients-panel');
        const step = root.querySelector('.step');

        expect(getRecipeById).toHaveBeenCalledWith(7, 9, { recordVisit: false });
        expect(root.querySelector('details.ingredients-panel')).toBeNull();
        expect(panel).toBeTruthy();
        expect(panel?.textContent).toContain('Składniki');
        expect(panel?.querySelector('h3')?.textContent).toBe('Warzywa');
        expect(panel?.textContent).toContain('2 marchewki');
        expect(panel?.textContent).toContain('1 cebula');
        expect(step?.compareDocumentPosition(panel!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(root.querySelector('.cooking-content')?.contains(panel!)).toBe(true);
        expect(root.querySelector('.cooking-content')?.contains(step!)).toBe(true);
    });

    it('na telefonie zwija składniki pod krokiem i nad wskazówkami, a rozwinięcie nie rusza wskazówek', () => {
        matchMedia.setMobile(true);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const root = fixture.nativeElement as HTMLElement;
        const content = root.querySelector('.cooking-content')!;
        const step = content.querySelector('.step')!;
        const ingredients = content.querySelector('details.ingredients-panel') as HTMLDetailsElement;
        const tips = root.querySelector('details.tips') as HTMLDetailsElement;

        expect(root.querySelector('aside.ingredients-panel')).toBeNull();
        expect(ingredients).toBeTruthy();
        expect(ingredients.open).toBe(false);
        expect(ingredients.querySelector('summary')?.textContent).toBe('Składniki');
        expect(step.compareDocumentPosition(ingredients) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(ingredients.compareDocumentPosition(tips) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        ingredients.open = true;
        ingredients.dispatchEvent(new Event('toggle'));
        fixture.detectChanges();

        expect(fixture.componentInstance.ingredientsExpanded()).toBe(true);
        expect(ingredients.textContent).toContain('Warzywa');
        expect(ingredients.textContent).toContain('2 marchewki');
        expect(tips.open).toBe(false);

        tips.open = true;
        tips.dispatchEvent(new Event('toggle'));
        fixture.detectChanges();

        expect(fixture.componentInstance.tipsExpanded()).toBe(true);
        expect(fixture.componentInstance.ingredientsExpanded()).toBe(true);
    });

    it('pokazuje „Brak elementów” dla pustej tablicy także w sekcji mobilnej', () => {
        const emptyDto = { ...dto, ingredients: [] };
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById: vi.fn(() => of(emptyDto)) }),
        });
        const desktop = TestBed.createComponent(CookingModePageComponent);
        desktop.detectChanges();
        expect(desktop.nativeElement.querySelector('aside.ingredients-panel')?.textContent).toContain(
            'Brak elementów',
        );
        desktop.destroy();

        matchMedia.setMobile(true);
        const mobile = TestBed.createComponent(CookingModePageComponent);
        mobile.detectChanges();
        const details = mobile.nativeElement.querySelector('details.ingredients-panel') as HTMLDetailsElement;
        expect(details).toBeTruthy();
        details.open = true;
        details.dispatchEvent(new Event('toggle'));
        mobile.detectChanges();
        expect(details.textContent).toContain('Brak elementów');
    });

    it('zostawia rozwinięte składniki przy Wstecz, Dalej i popstate, a wskazówki zwija', () => {
        matchMedia.setMobile(true);
        const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const component = fixture.componentInstance;
        const ingredients = fixture.nativeElement.querySelector(
            'details.ingredients-panel',
        ) as HTMLDetailsElement;
        const tips = fixture.nativeElement.querySelector('details.tips') as HTMLDetailsElement;

        ingredients.open = true;
        ingredients.dispatchEvent(new Event('toggle'));
        tips.open = true;
        tips.dispatchEvent(new Event('toggle'));
        fixture.detectChanges();
        component.goNext();
        fixture.detectChanges();

        expect(component.currentNumber()).toBe(2);
        expect(component.ingredientsExpanded()).toBe(true);
        expect(component.tipsExpanded()).toBe(false);
        expect(
            (fixture.nativeElement.querySelector('details.ingredients-panel') as HTMLDetailsElement).open,
        ).toBe(true);

        component.goBack();
        window.dispatchEvent(
            new PopStateEvent('popstate', {
                state: {
                    cookingSession: (component as unknown as { sessionId: string }).sessionId,
                    cookingIndex: 0,
                },
            }),
        );
        fixture.detectChanges();

        expect(component.currentNumber()).toBe(1);
        expect(component.ingredientsExpanded()).toBe(true);
        expect(component.tipsExpanded()).toBe(false);
        back.mockRestore();
    });

    it('resetuje rozwinięcie po ponownym utworzeniu i zachowuje stan przy zmianie szerokości bez nowego GET', () => {
        matchMedia.setMobile(true);
        const getRecipeById = vi.fn(() => of(dto));
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById }),
        });
        const first = TestBed.createComponent(CookingModePageComponent);
        first.detectChanges();
        const details = first.nativeElement.querySelector('details.ingredients-panel') as HTMLDetailsElement;
        details.open = true;
        details.dispatchEvent(new Event('toggle'));
        first.detectChanges();
        expect(first.componentInstance.ingredientsExpanded()).toBe(true);

        matchMedia.setMobile(false);
        first.detectChanges();
        expect(first.nativeElement.querySelector('details.ingredients-panel')).toBeNull();
        expect(first.nativeElement.querySelector('aside.ingredients-panel')?.textContent).toContain('2 marchewki');
        expect(first.componentInstance.ingredientsExpanded()).toBe(true);
        expect(getRecipeById).toHaveBeenCalledTimes(1);

        matchMedia.setMobile(true);
        first.detectChanges();
        expect(
            (first.nativeElement.querySelector('details.ingredients-panel') as HTMLDetailsElement).open,
        ).toBe(true);
        expect(getRecipeById).toHaveBeenCalledTimes(1);

        first.destroy();
        expect(matchMedia.removeListener).toHaveBeenCalled();

        const second = TestBed.createComponent(CookingModePageComponent);
        second.detectChanges();
        expect(second.componentInstance.ingredientsExpanded()).toBe(false);
        expect(
            (second.nativeElement.querySelector('details.ingredients-panel') as HTMLDetailsElement).open,
        ).toBe(false);
        expect(getRecipeById).toHaveBeenCalledTimes(2);
    });
});
