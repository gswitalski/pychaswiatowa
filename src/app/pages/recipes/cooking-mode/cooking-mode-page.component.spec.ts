import 'zone.js';
import 'zone.js/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookingModePageComponent } from './cooking-mode-page.component';
import { BrowserTabTitleService } from '../../../core/services/browser-tab-title.service';
import { COOKING_PROGRESS_KEY, CookingProgressService } from '../../../core/services/cooking-progress.service';
import { RecipesService } from '../services/recipes.service';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { SlugService } from '../../../shared/services/slug.service';

const INGREDIENTS_HIDDEN_STORAGE_KEY = 'pycha:cooking-mode:ingredients-hidden';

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
};

interface MatchMediaController {
    setMobile: (matches: boolean) => void;
    setReducedMotion: (matches: boolean) => void;
    removeListener: ReturnType<typeof vi.fn>;
}

function installMatchMedia(initialMobile: boolean, initialReducedMotion = false): MatchMediaController {
    let matches = initialMobile;
    let reducedMotion = initialReducedMotion;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const reducedListeners = new Set<(event: MediaQueryListEvent) => void>();
    const removeListener = vi.fn((_event: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener);
        reducedListeners.delete(listener);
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
    const reducedMotionQuery = {
        get matches() {
            return reducedMotion;
        },
        media: '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn((event: string, listener: (event: MediaQueryListEvent) => void) => {
            if (event === 'change') reducedListeners.add(listener);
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
        value: vi.fn((query: string) =>
            query.includes('prefers-reduced-motion') ? reducedMotionQuery : mediaQuery,
        ),
    });
    return {
        setMobile: (next: boolean) => {
            matches = next;
            const event = { matches: next, media: mediaQuery.media } as MediaQueryListEvent;
            for (const listener of listeners) listener(event);
        },
        setReducedMotion: (next: boolean) => {
            reducedMotion = next;
            const event = { matches: next, media: reducedMotionQuery.media } as MediaQueryListEvent;
            for (const listener of reducedListeners) listener(event);
        },
        removeListener,
    };
}

interface WakeLockSentinelMock {
    released: boolean;
    type: WakeLockType;
    onrelease: ((this: WakeLockSentinel, ev: Event) => unknown) | null;
    release: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    dispatchRelease: () => void;
}

interface WakeLockController {
    request: ReturnType<typeof vi.fn>;
    sentinel: WakeLockSentinelMock;
    setVisibility: (state: DocumentVisibilityState) => void;
    restore: () => void;
}

function createWakeLockSentinel(): WakeLockSentinelMock {
    const listeners = new Set<EventListener>();
    const sentinel: WakeLockSentinelMock = {
        released: false,
        type: 'screen',
        onrelease: null,
        release: vi.fn(async () => {
            sentinel.dispatchRelease();
        }),
        addEventListener: vi.fn((type: string, listener: EventListener) => {
            if (type === 'release') listeners.add(listener);
        }),
        removeEventListener: vi.fn((type: string, listener: EventListener) => {
            listeners.delete(listener);
        }),
        dispatchRelease: () => {
            if (sentinel.released) return;
            sentinel.released = true;
            const event = new Event('release');
            for (const listener of listeners) listener.call(sentinel as unknown as WakeLockSentinel, event);
            sentinel.onrelease?.call(sentinel as unknown as WakeLockSentinel, event);
        },
    };
    return sentinel;
}

function installWakeLock(options?: {
    request?: ReturnType<typeof vi.fn>;
    missing?: boolean;
}): WakeLockController {
    const sentinel = createWakeLockSentinel();
    const request = options?.request ?? vi.fn(async () => sentinel);
    const originalWakeLock = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');
    const originalVisibility = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    let visibility: DocumentVisibilityState = 'visible';

    Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => visibility,
    });

    if (options?.missing) {
        Object.defineProperty(navigator, 'wakeLock', {
            configurable: true,
            value: undefined,
        });
    } else {
        Object.defineProperty(navigator, 'wakeLock', {
            configurable: true,
            value: { request },
        });
    }

    return {
        request,
        sentinel,
        setVisibility: (state: DocumentVisibilityState) => {
            visibility = state;
            document.dispatchEvent(new Event('visibilitychange'));
        },
        restore: () => {
            if (originalWakeLock) {
                Object.defineProperty(navigator, 'wakeLock', originalWakeLock);
            } else {
                Reflect.deleteProperty(navigator, 'wakeLock');
            }
            if (originalVisibility) {
                Object.defineProperty(document, 'visibilityState', originalVisibility);
            }
        },
    };
}

async function flushWakeLock(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
}

function cookingProviders(options: {
    context?: 'private' | 'explore';
    role?: 'user' | 'premium' | 'admin' | 'guest';
    variant?: string | null;
    getRecipeById?: ReturnType<typeof vi.fn>;
    getExploreRecipeById?: ReturnType<typeof vi.fn>;
    navigateByUrl?: ReturnType<typeof vi.fn>;
}) {
    const session = options.role && options.role !== 'guest' ? { user: { role: options.role } } : null;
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
            useValue: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session } }) } },
        },
        { provide: SlugService, useValue: { slugify: () => 'zupa' } },
        { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
    ];
}

describe('CookingModePageComponent', () => {
    let matchMedia: MatchMediaController;
    let wakeLock: WakeLockController;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        history.replaceState(null, '', window.location.href);
        localStorage.removeItem(COOKING_PROGRESS_KEY);
        localStorage.removeItem(INGREDIENTS_HIDDEN_STORAGE_KEY);
        matchMedia = installMatchMedia(false);
        wakeLock = installWakeLock();
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        localStorage.removeItem(COOKING_PROGRESS_KEY);
        localStorage.removeItem(INGREDIENTS_HIDDEN_STORAGE_KEY);
        wakeLock.restore();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it.each([1280, 375])('oddziela pasek od krótkiej i długiej treści przy szerokości %i px', (width) => {
        matchMedia.setMobile(width <= 768);
        const steps = [
            { type: 'item', content: 'Wymieszaj.' },
            { type: 'item', content: 'Gotuj przez 20 minut. ' + 'Mieszaj. '.repeat(200) },
        ];
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById: vi.fn(() => of({ ...dto, steps })) }),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;
        const area = root.querySelector<HTMLElement>('main > .cooking-scroll')!;
        const nav = root.querySelector<HTMLElement>('main > nav[aria-label="Nawigacja kroków"]')!;
        const buttons = nav.querySelectorAll('button');
        expect(buttons).toHaveLength(2);
        expect(buttons[0].textContent).toContain('Wstecz');
        expect(buttons[1].textContent).toContain('Dalej');
        expect(area.querySelector('.step-text')?.textContent).toBe(steps[0].content);
        expect(area.querySelector('.ingredients-panel')?.tagName).toBe(width <= 768 ? 'DETAILS' : 'ASIDE');
        buttons[1].click();
        fixture.detectChanges();
        expect(area.querySelector('.step-text')?.textContent).toContain(steps[1].content.trim());
        expect(area.querySelector('.cooking-header')).toBeTruthy();
        expect(area.querySelector('.timer-dock')).toBeTruthy();
        expect(area.querySelector('.timers-panel')).toBeTruthy();
        expect(area.querySelector('.tips')).toBeTruthy();
        expect(root.querySelector('main > .step-actions')).toBe(nav);
    });

    it('rezerwuje miejsce na pasek z dolnym safe-area poza przewijaną treścią', () => {
        // Vitest nie wstrzykuje SCSS komponentu do jsdom; położenie sprawdzamy w przeglądarce.
        const scss = readFileSync(join(import.meta.dirname, 'cooking-mode-page.component.scss'), 'utf8');
        expect(scss).toMatch(/\.cooking-mode\s*\{[^}]*overflow:\s*hidden/);
        expect(scss).toMatch(/\.cooking-scroll\s*\{[^}]*overflow:\s*auto/);
        expect(scss).toMatch(/\.step-actions\s*\{[^}]*flex:\s*0 0 auto/);
        expect(scss).toMatch(/\.step-actions\s*\{[^}]*padding-block:[^;]*env\(safe-area-inset-bottom\)/);
    });

    it('nie przewija po kliknięciu nieaktywnych przycisków na krańcach', () => {
        const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;
        const area = root.querySelector<HTMLElement>('.cooking-scroll')!;
        const [previous, next] = Array.from(root.querySelectorAll<HTMLButtonElement>('.step-actions button'));
        area.scrollTop = 150;
        expect(previous.disabled).toBe(true);
        previous.click();
        fixture.detectChanges();
        expect(back).not.toHaveBeenCalled();
        expect(area.scrollTop).toBe(150);
        next.click();
        fixture.detectChanges();
        area.scrollTop = 240;
        expect(next.disabled).toBe(true);
        next.click();
        fixture.detectChanges();
        expect(area.scrollTop).toBe(240);
        expect(fixture.componentInstance.currentNumber()).toBe(2);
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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
                { provide: BrowserTabTitleService, useValue: { setBrandTitle: vi.fn(), setRecipeTitle: vi.fn() } },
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

    describe('ukrywanie składników', () => {
        function setupCooking(options?: {
            context?: 'private' | 'explore';
            variant?: string | null;
            getRecipeById?: ReturnType<typeof vi.fn>;
            getExploreRecipeById?: ReturnType<typeof vi.fn>;
        }) {
            TestBed.configureTestingModule({
                imports: [CookingModePageComponent, NoopAnimationsModule],
                providers: cookingProviders({
                    context: options?.context,
                    variant: options?.variant,
                    getRecipeById: options?.getRecipeById,
                    getExploreRecipeById: options?.getExploreRecipeById,
                }),
            });
            const fixture = TestBed.createComponent(CookingModePageComponent);
            fixture.detectChanges();
            return fixture;
        }

        function toggleButton(root: HTMLElement, label: 'Ukryj składniki' | 'Pokaż składniki') {
            return Array.from(root.querySelectorAll('button')).find(
                (button) => button.getAttribute('aria-label') === label,
            ) as HTMLButtonElement | undefined;
        }

        function expectToggle(root: HTMLElement, hidden: boolean) {
            const label = hidden ? 'Pokaż składniki' : 'Ukryj składniki';
            const glyph = hidden ? 'left_panel_open' : 'left_panel_close';
            const button = toggleButton(root, label)!;
            expect(root.querySelectorAll('button.ingredients-button')).toHaveLength(1);
            expect(root.querySelector('button[aria-label="Dodaj timer"]')).toBeTruthy();
            expect(button.textContent?.trim()).toBe(glyph);
            expect(button.querySelector('mat-icon.material-symbols-outlined')?.textContent?.trim()).toBe(glyph);
            expect(root.querySelector('.ingredients-toggle')).toBeNull();
            expect(root.querySelector(hidden ? '.step > button' : 'aside header h2 + button')).toBe(button);
        }

        function expectIngredientsConcealed(root: HTMLElement) {
            const slot = root.querySelector('.ingredients-slot');
            const panel = root.querySelector('aside.ingredients-panel');
            expect(slot).toBeTruthy();
            expect(slot?.classList.contains('ingredients-slot-hidden')).toBe(true);
            expect(slot?.hasAttribute('inert')).toBe(true);
            expect(slot?.getAttribute('aria-hidden')).toBe('true');
            expect(panel).toBeTruthy();
            expect(root.querySelector('.cooking-content')?.classList.contains('ingredients-hidden')).toBe(true);
        }

        function expectMobileIngredientsBar(root: HTMLElement) {
            const details = root.querySelector('details.ingredients-panel') as HTMLDetailsElement;
            const slot = root.querySelector('.ingredients-slot');
            expect(toggleButton(root, 'Ukryj składniki')).toBeUndefined();
            expect(toggleButton(root, 'Pokaż składniki')).toBeUndefined();
            expect(root.querySelector('.ingredients-toggle')).toBeNull();
            expect(root.querySelector('aside.ingredients-panel')).toBeNull();
            expect(details).toBeTruthy();
            expect(slot).toBeTruthy();
            expect(slot?.classList.contains('ingredients-slot-hidden')).toBe(false);
            expect(slot?.hasAttribute('inert')).toBe(false);
            expect(slot?.getAttribute('aria-hidden')).toBeNull();
            expect(root.querySelector('.cooking-content')?.classList.contains('ingredients-hidden')).toBe(false);
        }

        it('bez zapisu pokazuje ikonę przy nagłówku na desktopie i pasek na telefonie', () => {
            const desktop = setupCooking();
            const desktopRoot = desktop.nativeElement as HTMLElement;
            expect(desktop.componentInstance.ingredientsHidden()).toBe(false);
            expect(desktopRoot.querySelector('aside.ingredients-panel')).toBeTruthy();
            expect(desktopRoot.querySelector('details.ingredients-panel')).toBeNull();
            expectToggle(desktopRoot, false);
            expect(desktopRoot.querySelector('.cooking-content')?.classList.contains('ingredients-hidden')).toBe(
                false,
            );
            desktop.destroy();

            matchMedia.setMobile(true);
            TestBed.resetTestingModule();
            const mobile = setupCooking();
            const mobileRoot = mobile.nativeElement as HTMLElement;
            const details = mobileRoot.querySelector('details.ingredients-panel') as HTMLDetailsElement;
            expect(mobile.componentInstance.ingredientsHidden()).toBe(false);
            expectMobileIngredientsBar(mobileRoot);
            expect(details.open).toBe(false);
        });

        it('zmienia podpowiedź i nazwę dostępną, zachowuje fokus i klasyczne ikony nawigacji', () => {
            const fixture = setupCooking();
            const root = fixture.nativeElement as HTMLElement;
            const tooltip = () => fixture.debugElement.query(By.directive(MatTooltip)).injector.get(MatTooltip);
            const close = toggleButton(root, 'Ukryj składniki')!;
            close.focus();
            expect(tooltip().message).toBe('Ukryj składniki');
            close.click();
            fixture.detectChanges();
            TestBed.tick();

            const open = toggleButton(root, 'Pokaż składniki')!;
            expect(document.activeElement).toBe(open);
            expect(tooltip().message).toBe('Pokaż składniki');
            open.click();
            fixture.detectChanges();
            TestBed.tick();
            expect(document.activeElement).toBe(toggleButton(root, 'Ukryj składniki'));
            expect(root.querySelectorAll('.step-actions mat-icon.material-icons')).toHaveLength(2);
            expect(root.querySelectorAll('mat-icon.material-symbols-outlined')).toHaveLength(1);
        });

        it('dołącza tylko jeden arkusz obu symboli i działa mimo błędu ładowania', () => {
            const selector = 'link[rel="stylesheet"][href*="icon_names=left_panel_close,left_panel_open"]';
            document.head.querySelectorAll(selector).forEach(link => link.remove());
            const first = setupCooking();
            document.head.querySelector(selector)!.dispatchEvent(new Event('error'));
            toggleButton(first.nativeElement, 'Ukryj składniki')!.click();
            first.detectChanges();
            expectToggle(first.nativeElement, true);
            first.destroy();
            const second = TestBed.createComponent(CookingModePageComponent);
            second.detectChanges();
            expect(document.head.querySelectorAll(selector)).toHaveLength(1);
        });

        it.each([false, true])('przy zmianie szerokości nie kasuje flagi i chowa ikonę na telefonie (ukryte: %s)', hidden => {
            if (hidden) localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'true');
            const getRecipeById = vi.fn(() => of(dto));
            const fixture = setupCooking({ getRecipeById });
            const root = fixture.nativeElement as HTMLElement;
            expectToggle(root, hidden);
            for (const mobile of [true, false]) {
                matchMedia.setMobile(mobile);
                fixture.detectChanges();
                if (mobile) {
                    expectMobileIngredientsBar(root);
                } else if (hidden) {
                    expectIngredientsConcealed(root);
                    expectToggle(root, true);
                } else {
                    expectToggle(root, false);
                }
                expect(fixture.componentInstance.ingredientsHidden()).toBe(hidden);
                expect(localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY)).toBe(hidden ? 'true' : null);
                expect(getRecipeById).toHaveBeenCalledTimes(1);
            }
        });

        it('na szerokim ekranie chowa kolumnę, oddaje miejsce krokowi i zostawia sterowanie', () => {
            const getRecipeById = vi.fn(() => of(dto));
            const fixture = setupCooking({ getRecipeById });
            const root = fixture.nativeElement as HTMLElement;
            toggleButton(root, 'Ukryj składniki')!.click();
            fixture.detectChanges();

            expect(fixture.componentInstance.ingredientsHidden()).toBe(true);
            expectIngredientsConcealed(root);
            expect(root.querySelector('.cooking-content')?.classList.contains('ingredients-hidden')).toBe(true);
            expect(root.querySelector('.step-text')?.textContent).toContain('Pokrój warzywa');
            expectToggle(root, true);
            expect(toggleButton(root, 'Ukryj składniki')).toBeUndefined();
            expect(localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY)).toBe('true');
            expect(getRecipeById).toHaveBeenCalledTimes(1);
            expect(getRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });

            toggleButton(root, 'Pokaż składniki')!.click();
            fixture.detectChanges();
            expect(fixture.componentInstance.ingredientsHidden()).toBe(false);
            expect(root.querySelector('aside.ingredients-panel h3')?.textContent).toBe('Warzywa');
            expect(root.querySelector('aside.ingredients-panel')?.textContent).toContain('2 marchewki');
            expect(root.querySelector('aside.ingredients-panel')?.textContent).toContain('1 cebula');
            expect(root.querySelector('.cooking-content')?.classList.contains('ingredients-hidden')).toBe(false);
            expectToggle(root, false);
            expect(localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY)).toBeNull();
            expect(getRecipeById).toHaveBeenCalledTimes(1);
        });

        it('na telefonie nie pokazuje przycisku i zostawia pasek Składniki przy zapisanej fladze schowania', () => {
            localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'true');
            matchMedia.setMobile(true);
            const fixture = setupCooking();
            const root = fixture.nativeElement as HTMLElement;
            const details = root.querySelector('details.ingredients-panel') as HTMLDetailsElement;

            expect(fixture.componentInstance.ingredientsHidden()).toBe(true);
            expectMobileIngredientsBar(root);
            expect(details.open).toBe(false);
            expect(localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY)).toBe('true');
        });

        it('zachowuje flagę po nowej instancji, innym przepisie, trasie i zmianie szerokości', () => {
            const firstRecipe = vi.fn(() => of(dto));
            const first = setupCooking({ getRecipeById: firstRecipe });
            toggleButton(first.nativeElement as HTMLElement, 'Ukryj składniki')!.click();
            first.detectChanges();
            first.destroy();

            const otherDto = { ...dto, id: 11, name: 'Barszcz' };
            const secondRecipe = vi.fn(() => of(otherDto));
            TestBed.resetTestingModule();
            const second = setupCooking({ getRecipeById: secondRecipe });
            expect(second.componentInstance.ingredientsHidden()).toBe(true);
            expectIngredientsConcealed(second.nativeElement as HTMLElement);
            expect(toggleButton(second.nativeElement as HTMLElement, 'Pokaż składniki')).toBeTruthy();
            expect(secondRecipe).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
            second.destroy();

            const explore = vi.fn(() => of(dto));
            TestBed.resetTestingModule();
            matchMedia.setMobile(true);
            const third = setupCooking({ context: 'explore', getExploreRecipeById: explore });
            expect(third.componentInstance.ingredientsHidden()).toBe(true);
            expectMobileIngredientsBar(third.nativeElement as HTMLElement);
            expect(explore).toHaveBeenCalledWith(7, undefined, { recordVisit: false });

            matchMedia.setMobile(false);
            third.detectChanges();
            expect(third.componentInstance.ingredientsHidden()).toBe(true);
            expectIngredientsConcealed(third.nativeElement as HTMLElement);
            expect(third.nativeElement.querySelector('.cooking-content')?.classList.contains('ingredients-hidden')).toBe(
                true,
            );
            expect(explore).toHaveBeenCalledTimes(1);
        });

        it('nie zmienia flagi przy wariancie, kroku, wskazówkach i kontekście explore', () => {
            const getExploreRecipeById = vi.fn(() => of(dto));
            localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'true');
            matchMedia.setMobile(true);
            const fixture = setupCooking({
                context: 'explore',
                variant: '9',
                getExploreRecipeById,
            });
            const root = fixture.nativeElement as HTMLElement;
            const tips = root.querySelector('details.tips') as HTMLDetailsElement;
            tips.open = true;
            tips.dispatchEvent(new Event('toggle'));
            fixture.detectChanges();
            expect(fixture.componentInstance.tipsExpanded()).toBe(true);
            expect((root.querySelector('details.tips') as HTMLDetailsElement).open).toBe(true);

            fixture.componentInstance.goNext();
            fixture.detectChanges();
            expect(fixture.componentInstance.currentNumber()).toBe(2);
            expect(fixture.componentInstance.ingredientsHidden()).toBe(true);
            expect(fixture.componentInstance.tipsExpanded()).toBe(false);
            expectMobileIngredientsBar(root);
            expect(localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY)).toBe('true');
            expect(getExploreRecipeById).toHaveBeenCalledWith(7, 9, { recordVisit: false });
            expect(getExploreRecipeById).toHaveBeenCalledTimes(1);
        });

        it('ukrywa i pokazuje pusty stan oraz ignoruje uszkodzony albo niedostępny zapis', () => {
            const emptyDto = { ...dto, ingredients: [] };
            const fixture = setupCooking({ getRecipeById: vi.fn(() => of(emptyDto)) });
            const root = fixture.nativeElement as HTMLElement;
            expect(root.querySelector('aside.ingredients-panel')?.textContent).toContain('Brak elementów');
            expectToggle(root, false);
            toggleButton(root, 'Ukryj składniki')!.click();
            fixture.detectChanges();
            expectIngredientsConcealed(root);
            expectToggle(root, true);
            toggleButton(root, 'Pokaż składniki')!.click();
            fixture.detectChanges();
            expectToggle(root, false);
            expect(root.querySelector('aside.ingredients-panel')?.textContent).toContain('Brak elementów');
            fixture.destroy();

            localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'TRUE');
            TestBed.resetTestingModule();
            const invalid = setupCooking();
            expect(invalid.componentInstance.ingredientsHidden()).toBe(false);
            expect(invalid.nativeElement.querySelector('aside.ingredients-panel')).toBeTruthy();
            invalid.destroy();

            vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
                throw new Error('storage blocked');
            });
            TestBed.resetTestingModule();
            const blockedRead = setupCooking();
            expect(blockedRead.componentInstance.ingredientsHidden()).toBe(false);
            expect(blockedRead.nativeElement.querySelector('aside.ingredients-panel')).toBeTruthy();
            expect(blockedRead.componentInstance.recipe()?.id).toBe(7);
            blockedRead.destroy();
            vi.restoreAllMocks();

            vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new Error('quota');
            });
            TestBed.resetTestingModule();
            const blockedWrite = setupCooking();
            toggleButton(blockedWrite.nativeElement as HTMLElement, 'Ukryj składniki')!.click();
            blockedWrite.detectChanges();
            expect(blockedWrite.componentInstance.ingredientsHidden()).toBe(true);
            expectIngredientsConcealed(blockedWrite.nativeElement as HTMLElement);
            expect(toggleButton(blockedWrite.nativeElement as HTMLElement, 'Pokaż składniki')).toBeTruthy();
        });

        it('synchronizuje zdarzenie storage i nie zapisuje rozwinięcia paska', () => {
            matchMedia.setMobile(true);
            const fixture = setupCooking();
            const root = fixture.nativeElement as HTMLElement;
            const details = root.querySelector('details.ingredients-panel') as HTMLDetailsElement;
            details.open = true;
            details.dispatchEvent(new Event('toggle'));
            fixture.detectChanges();
            expect(localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY)).toBeNull();

            localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'true');
            window.dispatchEvent(
                new StorageEvent('storage', {
                    key: INGREDIENTS_HIDDEN_STORAGE_KEY,
                    newValue: 'true',
                    storageArea: localStorage,
                }),
            );
            fixture.detectChanges();
            expect(fixture.componentInstance.ingredientsHidden()).toBe(true);
            expectMobileIngredientsBar(root);
            expect((root.querySelector('details.ingredients-panel') as HTMLDetailsElement).open).toBe(true);

            localStorage.removeItem(INGREDIENTS_HIDDEN_STORAGE_KEY);
            window.dispatchEvent(
                new StorageEvent('storage', {
                    key: INGREDIENTS_HIDDEN_STORAGE_KEY,
                    newValue: null,
                    storageArea: localStorage,
                }),
            );
            fixture.detectChanges();
            expect(fixture.componentInstance.ingredientsHidden()).toBe(false);
            expect((root.querySelector('details.ingredients-panel') as HTMLDetailsElement).open).toBe(false);

            fixture.destroy();
            localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'true');
            window.dispatchEvent(
                new StorageEvent('storage', {
                    key: INGREDIENTS_HIDDEN_STORAGE_KEY,
                    newValue: 'true',
                    storageArea: localStorage,
                }),
            );
            expect(fixture.componentInstance.ingredientsHidden()).toBe(false);
        });

        it('przy ruchu zostawia panel na czas chowania, a przy reduced-motion usuwa go od razu', () => {
            const fixture = setupCooking();
            const root = fixture.nativeElement as HTMLElement;
            toggleButton(root, 'Ukryj składniki')!.click();
            fixture.detectChanges();

            expect(root.querySelector('aside.ingredients-panel')).toBeTruthy();
            expectIngredientsConcealed(root);
            expect(root.querySelector('.ingredients-slot')?.classList.contains('ingredients-slot-hidden')).toBe(true);

            matchMedia.setReducedMotion(true);
            fixture.detectChanges();
            expect(root.querySelector('aside.ingredients-panel')).toBeNull();
            expect(root.querySelector('.ingredients-slot')).toBeNull();
            expect(toggleButton(root, 'Pokaż składniki')).toBeTruthy();
        });
    });

    it('żąda utrzymania ekranu po pokazaniu kroków i nie pokazuje komunikatu', async () => {
        const getRecipeById = vi.fn(() => of(dto));
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById }),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        await flushWakeLock();
        fixture.detectChanges();

        expect(wakeLock.request).toHaveBeenCalledWith('screen');
        expect(fixture.componentInstance.wakeLockUnavailable()).toBe(false);
        expect(fixture.nativeElement.textContent).not.toContain('Ekran może zgasnąć podczas gotowania.');
        expect(getRecipeById).toHaveBeenCalledTimes(1);
        expect(getRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
    });

    it('nie pokazuje nawigacji ani nie żąda utrzymania podczas ładowania, po błędzie i przy pustych krokach', async () => {
        const loading = new Subject<typeof dto>();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById: vi.fn(() => loading.asObservable()) }),
        });
        const loadingFixture = TestBed.createComponent(CookingModePageComponent);
        loadingFixture.detectChanges();
        await flushWakeLock();
        expect(loadingFixture.nativeElement.querySelector('.step-actions')).toBeNull();
        expect(wakeLock.request).not.toHaveBeenCalled();
        loadingFixture.destroy();

        const errorRequest = new Subject<typeof dto>();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById: vi.fn(() => errorRequest.asObservable()) }),
        });
        const errorFixture = TestBed.createComponent(CookingModePageComponent);
        errorFixture.detectChanges();
        errorRequest.error({ status: 500, message: 'błąd' });
        errorFixture.detectChanges();
        await flushWakeLock();
        expect(errorFixture.nativeElement.querySelector('.step-actions')).toBeNull();
        expect(wakeLock.request).not.toHaveBeenCalled();
        errorFixture.destroy();

        const emptyRequest = new Subject<typeof dto>();
        const navigateByUrl = vi.fn();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({
                getRecipeById: vi.fn(() => emptyRequest.asObservable()),
                navigateByUrl,
            }),
        });
        const emptyFixture = TestBed.createComponent(CookingModePageComponent);
        emptyFixture.detectChanges();
        emptyRequest.next({ ...dto, steps: [dto.steps[0]] });
        emptyFixture.detectChanges();
        await flushWakeLock();
        expect(emptyFixture.nativeElement.querySelector('.step-actions')).toBeNull();
        expect(wakeLock.request).not.toHaveBeenCalled();
        expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
    });

    it('pokazuje komunikat bez API, po odrzuceniu i po utracie sentinela, a nawigacja działa', async () => {
        wakeLock.restore();
        wakeLock = installWakeLock({ missing: true });
        const navigateByUrl = vi.fn();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ navigateByUrl }),
        });
        const missingFixture = TestBed.createComponent(CookingModePageComponent);
        missingFixture.detectChanges();
        await flushWakeLock();
        missingFixture.detectChanges();

        const missingStatus = missingFixture.nativeElement.querySelector('.wake-lock-status') as HTMLElement;
        expect(missingStatus?.getAttribute('role')).toBe('status');
        expect(missingStatus?.getAttribute('aria-live')).toBe('polite');
        expect(missingStatus?.textContent).toContain('Ekran może zgasnąć podczas gotowania.');
        missingFixture.componentInstance.goNext();
        expect(missingFixture.componentInstance.currentNumber()).toBe(2);
        missingFixture.componentInstance.exit();
        expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
        missingFixture.destroy();

        wakeLock.restore();
        const rejected = vi.fn(async () => {
            throw new Error('denied');
        });
        wakeLock = installWakeLock({ request: rejected });
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const rejectedFixture = TestBed.createComponent(CookingModePageComponent);
        rejectedFixture.detectChanges();
        await flushWakeLock();
        rejectedFixture.detectChanges();
        expect(rejectedFixture.nativeElement.textContent).toContain('Ekran może zgasnąć podczas gotowania.');
        rejectedFixture.componentInstance.goNext();
        expect(rejectedFixture.componentInstance.currentNumber()).toBe(2);
        rejectedFixture.destroy();

        wakeLock.restore();
        wakeLock = installWakeLock();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const lostFixture = TestBed.createComponent(CookingModePageComponent);
        lostFixture.detectChanges();
        await flushWakeLock();
        lostFixture.detectChanges();
        expect(lostFixture.nativeElement.textContent).not.toContain('Ekran może zgasnąć podczas gotowania.');
        wakeLock.sentinel.dispatchRelease();
        lostFixture.detectChanges();
        expect(lostFixture.nativeElement.textContent).toContain('Ekran może zgasnąć podczas gotowania.');
        lostFixture.componentInstance.goNext();
        expect(lostFixture.componentInstance.currentNumber()).toBe(2);
    });

    it('zwalnia blokadę przy wyjściu, systemowym Wstecz z pierwszego kroku i zniszczeniu', async () => {
        const navigateByUrl = vi.fn();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ navigateByUrl }),
        });
        const exitFixture = TestBed.createComponent(CookingModePageComponent);
        exitFixture.detectChanges();
        await flushWakeLock();
        exitFixture.componentInstance.exit();
        await flushWakeLock();
        expect(wakeLock.sentinel.release).toHaveBeenCalled();
        expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
        exitFixture.destroy();

        wakeLock.restore();
        wakeLock = installWakeLock();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ navigateByUrl: vi.fn() }),
        });
        const backFixture = TestBed.createComponent(CookingModePageComponent);
        backFixture.detectChanges();
        await flushWakeLock();
        window.dispatchEvent(
            new PopStateEvent('popstate', {
                state: {
                    cookingSession: (backFixture.componentInstance as unknown as { sessionId: string }).sessionId,
                    cookingIndex: -1,
                    cookingSentinel: true,
                },
            }),
        );
        await new Promise((resolve) => window.setTimeout(resolve, 0));
        await flushWakeLock();
        expect(wakeLock.sentinel.release).toHaveBeenCalled();
        backFixture.destroy();

        wakeLock.restore();
        wakeLock = installWakeLock();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const destroyFixture = TestBed.createComponent(CookingModePageComponent);
        destroyFixture.detectChanges();
        await flushWakeLock();
        destroyFixture.destroy();
        await flushWakeLock();
        expect(wakeLock.sentinel.release).toHaveBeenCalled();
    });

    it('zachowuje blokadę przy zmianie kroków przyciskami ekranu i historii', async () => {
        const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        await flushWakeLock();
        const component = fixture.componentInstance;

        component.goNext();
        await flushWakeLock();
        expect(wakeLock.sentinel.release).not.toHaveBeenCalled();
        expect(wakeLock.request).toHaveBeenCalledTimes(1);

        component.goBack();
        window.dispatchEvent(
            new PopStateEvent('popstate', {
                state: {
                    cookingSession: (component as unknown as { sessionId: string }).sessionId,
                    cookingIndex: 0,
                },
            }),
        );
        window.dispatchEvent(
            new PopStateEvent('popstate', {
                state: {
                    cookingSession: (component as unknown as { sessionId: string }).sessionId,
                    cookingIndex: 1,
                },
            }),
        );
        await flushWakeLock();
        expect(component.currentNumber()).toBe(2);
        expect(wakeLock.sentinel.release).not.toHaveBeenCalled();
        expect(wakeLock.request).toHaveBeenCalledTimes(1);
        back.mockRestore();
    });

    it('ponawia próbę po powrocie widoczności i chowa komunikat po sukcesie', async () => {
        let attempts = 0;
        const request = vi.fn(async () => {
            attempts += 1;
            if (attempts === 1) throw new Error('denied');
            return wakeLock.sentinel;
        });
        wakeLock.restore();
        wakeLock = installWakeLock({ request });
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        await flushWakeLock();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Ekran może zgasnąć podczas gotowania.');

        wakeLock.setVisibility('hidden');
        await flushWakeLock();
        expect(request).toHaveBeenCalledTimes(1);

        wakeLock.setVisibility('visible');
        await flushWakeLock();
        fixture.detectChanges();
        expect(request).toHaveBeenCalledTimes(2);
        expect(fixture.componentInstance.wakeLockUnavailable()).toBe(false);
        expect(fixture.nativeElement.textContent).not.toContain('Ekran może zgasnąć podczas gotowania.');
    });

    it('obsługuje oba konteksty routingu bez dodatkowych wywołań API', async () => {
        const getRecipeById = vi.fn(() => of(dto));
        const getExploreRecipeById = vi.fn(() => of(dto));
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({ getRecipeById, getExploreRecipeById }),
        });
        const privateFixture = TestBed.createComponent(CookingModePageComponent);
        privateFixture.detectChanges();
        await flushWakeLock();
        expect(wakeLock.request).toHaveBeenCalledWith('screen');
        expect(getRecipeById).toHaveBeenCalledTimes(1);
        expect(getExploreRecipeById).not.toHaveBeenCalled();
        privateFixture.destroy();

        wakeLock.restore();
        wakeLock = installWakeLock();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({
                context: 'explore',
                getRecipeById,
                getExploreRecipeById,
            }),
        });
        const exploreFixture = TestBed.createComponent(CookingModePageComponent);
        exploreFixture.detectChanges();
        await flushWakeLock();
        expect(wakeLock.request).toHaveBeenCalledWith('screen');
        expect(getExploreRecipeById).toHaveBeenCalledTimes(1);
        expect(getExploreRecipeById).toHaveBeenCalledWith(7, undefined, { recordVisit: false });
        expect(getRecipeById).toHaveBeenCalledTimes(1);
    });

    it('ponawia próbę po kliknięciu, gdy wcześniejsze żądanie zostało odrzucone', async () => {
        let attempts = 0;
        const request = vi.fn(async () => {
            attempts += 1;
            if (attempts === 1) throw new Error('denied');
            return wakeLock.sentinel;
        });
        wakeLock.restore();
        wakeLock = installWakeLock({ request });
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        await flushWakeLock();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Ekran może zgasnąć podczas gotowania.');

        fixture.componentInstance.goNext();
        await flushWakeLock();
        fixture.detectChanges();
        expect(request).toHaveBeenCalledTimes(2);
        expect(fixture.componentInstance.currentNumber()).toBe(2);
        expect(fixture.nativeElement.textContent).not.toContain('Ekran może zgasnąć podczas gotowania.');
    });

    it('nie uruchamia równoległych żądań utrzymania i zwalnia spóźniony sentinel po zniszczeniu', async () => {
        let resolveFirst: ((value: WakeLockSentinelMock) => void) | undefined;
        const firstSentinel = createWakeLockSentinel();
        const request = vi.fn(
            () =>
                new Promise<WakeLockSentinelMock>((resolve) => {
                    resolveFirst = resolve;
                }),
        );
        wakeLock.restore();
        wakeLock = installWakeLock({ request });
        TestBed.configureTestingModule({
            imports: [CookingModePageComponent, NoopAnimationsModule],
            providers: cookingProviders({}),
        });
        const fixture = TestBed.createComponent(CookingModePageComponent);
        fixture.detectChanges();
        expect(request).toHaveBeenCalledTimes(1);

        wakeLock.setVisibility('visible');
        fixture.componentInstance.goNext();
        expect(request).toHaveBeenCalledTimes(1);

        fixture.destroy();
        resolveFirst?.(firstSentinel);
        await flushWakeLock();
        expect(firstSentinel.release).toHaveBeenCalled();
        expect(fixture.componentInstance.wakeLockUnavailable()).toBe(false);
    });

    describe('timery', () => {
        let now = 1_000_000;
        let tick: (() => void) | undefined;
        let audioPlay: ReturnType<typeof vi.fn>;
        let vibrate: ReturnType<typeof vi.fn>;
        let dateNow: ReturnType<typeof vi.spyOn>;
        let intervalSpy: ReturnType<typeof vi.spyOn>;
        let clearIntervalSpy: ReturnType<typeof vi.spyOn>;

        function setupCooking(options?: Parameters<typeof cookingProviders>[0]) {
            const navigateByUrl = options?.navigateByUrl ?? vi.fn();
            TestBed.configureTestingModule({
                imports: [CookingModePageComponent, NoopAnimationsModule],
                providers: cookingProviders({
                    ...options,
                    navigateByUrl,
                }),
            });
            const fixture = TestBed.createComponent(CookingModePageComponent);
            fixture.detectChanges();
            return { fixture, component: fixture.componentInstance, navigateByUrl };
        }

        function sessionOf(component: CookingModePageComponent): string {
            return (component as unknown as { sessionId: string }).sessionId;
        }

        function settleOverlay(
            fixture: ReturnType<typeof setupCooking>['fixture'],
            component: CookingModePageComponent,
        ): void {
            window.dispatchEvent(new PopStateEvent('popstate', {
                state: {
                    cookingSession: sessionOf(component),
                    cookingIndex: component.currentItemIndex(),
                    cookingSentinel: false,
                },
            }));
            fixture.detectChanges();
        }

        function overlay(root: HTMLElement): HTMLElement | null {
            return root.querySelector('pych-cooking-timer-setup');
        }

        function openNewTimer(fixture: ReturnType<typeof setupCooking>['fixture']): void {
            fixture.nativeElement.querySelector('button[aria-label="Dodaj timer"]').click();
            fixture.detectChanges();
        }

        function playOverlay(
            fixture: ReturnType<typeof setupCooking>['fixture'],
            component: CookingModePageComponent,
        ): void {
            fixture.nativeElement.querySelector('button[aria-label="Uruchom timer"]').click();
            fixture.detectChanges();
            if (!overlay(fixture.nativeElement)) settleOverlay(fixture, component);
        }

        function setOverlaySeconds(
            fixture: ReturnType<typeof setupCooking>['fixture'],
            totalSeconds: number,
        ): void {
            const root: HTMLElement = fixture.nativeElement;
            root.querySelector<HTMLButtonElement>('.timer-setup-time')?.click();
            fixture.detectChanges();
            const minutes = root.querySelector<HTMLInputElement>('input[aria-label="Minuty"]')!;
            const seconds = root.querySelector<HTMLInputElement>('input[aria-label="Sekundy"]')!;
            minutes.value = String(Math.floor(totalSeconds / 60));
            seconds.value = String(totalSeconds % 60);
            minutes.dispatchEvent(new Event('input'));
            seconds.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        }

        function addTimer(
            fixture: ReturnType<typeof setupCooking>['fixture'],
            component: CookingModePageComponent,
            durationSeconds: number,
        ): void {
            openNewTimer(fixture);
            if (durationSeconds !== 300) setOverlaySeconds(fixture, durationSeconds);
            playOverlay(fixture, component);
        }

        async function flushDialog(): Promise<void> {
            await Promise.resolve();
            await Promise.resolve();
        }

        beforeEach(() => {
            now = 1_000_000;
            tick = undefined;
            vi.spyOn(history, 'back').mockImplementation(() => undefined);
            dateNow = vi.spyOn(Date, 'now').mockImplementation(() => now);
            intervalSpy = vi.spyOn(window, 'setInterval').mockImplementation((handler: TimerHandler) => {
                tick = handler as () => void;
                return 1 as unknown as ReturnType<typeof setInterval>;
            });
            clearIntervalSpy = vi.spyOn(window, 'clearInterval').mockImplementation(() => undefined);
            audioPlay = vi.fn(() => Promise.resolve());
            vi.stubGlobal(
                'Audio',
                class {
                    muted = false;
                    play = audioPlay;
                    pause = vi.fn();
                },
            );
            vibrate = vi.fn(() => true);
            Object.defineProperty(navigator, 'vibrate', {
                configurable: true,
                writable: true,
                value: vibrate,
            });
        });

        afterEach(() => {
            dateNow.mockRestore();
            intervalSpy.mockRestore();
            clearIntervalSpy.mockRestore();
            document.querySelectorAll('.cdk-overlay-container').forEach((node) => {
                node.replaceChildren();
            });
        });

        describe('propozycje z kroku', () => {
            function setupSuggestions(
                steps: string[],
                context: 'private' | 'explore' = 'private',
                role: 'user' | 'premium' | 'admin' | 'guest' = 'user',
            ) {
                const recipe = {
                    id: 7,
                    name: 'Zupa',
                    steps: [
                        { type: 'header', content: 'Przygotowanie: 2 godziny' },
                        ...steps.map((content) => ({ type: 'item', content })),
                    ],
                    ingredients: [{ type: 'item', content: 'Ryż gotowany 2 minuty' }],
                    tips: [{ type: 'item', content: 'Odczekaj minutę' }],
                };
                const getRecipeById = vi.fn(() => of(recipe));
                const getExploreRecipeById = vi.fn(() => of(recipe));
                TestBed.configureTestingModule({
                    imports: [CookingModePageComponent, NoopAnimationsModule],
                    providers: cookingProviders({ context, role, getRecipeById, getExploreRecipeById }),
                });
                const fixture = TestBed.createComponent(CookingModePageComponent);
                fixture.detectChanges();
                const root = fixture.nativeElement as HTMLElement;
                const cards = () => root.querySelectorAll<HTMLElement>('.suggestion');
                const start = (index = 0) => {
                    cards()[index].querySelector('button')!.click();
                    fixture.detectChanges();
                };
                return {
                    fixture, root, component: fixture.componentInstance, cards, start,
                    getRecipeById, getExploreRecipeById,
                };
            }

            it.each([
                ['explore', 'guest'], ['explore', 'user'], ['private', 'user'],
                ['private', 'premium'], ['private', 'admin'],
            ] as const)('%s / %s: pokazuje kartę bez automatycznego startu', async (context, role) => {
                const { fixture, component, cards, start, getRecipeById, getExploreRecipeById } =
                    setupSuggestions(['Gotuj 10 minut.'], context, role);
                await Promise.resolve();
                expect(component.isAuthenticated()).toBe(role !== 'guest');
                expect(cards()).toHaveLength(1);
                const card = cards()[0];
                expect(card.textContent).toContain('10:00');
                expect(card.querySelector('input')).toBeNull();
                expect(card.querySelector('button')?.getAttribute('aria-label')).toBe('Ustaw timer: Krok 1');
                expect(component.timers()).toEqual([]);
                expect(intervalSpy).not.toHaveBeenCalled();
                start();
                expect(overlay(fixture.nativeElement)?.textContent).toContain('10:00');
                expect(component.timers()).toEqual([]);
                playOverlay(fixture, component);
                expect(component.timers()).toMatchObject([{ name: 'Krok 1', remainingMs: 600000, status: 'running' }]);
                expect(cards()).toHaveLength(1);
                now += 1000;
                tick?.();
                expect(component.remainingLabel(component.timers()[0])).toBe('09:59');
                expect(getRecipeById).toHaveBeenCalledTimes(context === 'private' ? 1 : 0);
                expect(getExploreRecipeById).toHaveBeenCalledTimes(context === 'explore' ? 1 : 0);
            });

            it('otwiera osobne okna kart i zostawia kartę po starcie', () => {
                const { fixture, component, cards, start } = setupSuggestions(['Gotuj 10 minut, potem 5 minut.']);
                expect(cards()).toHaveLength(2);
                start(1);
                expect(overlay(fixture.nativeElement)?.textContent).toContain('5:00');
                playOverlay(fixture, component);
                expect(component.timers()).toMatchObject([{ name: 'Krok 1', remainingMs: 300000 }]);
                start(0);
                playOverlay(fixture, component);
                expect(component.timers().slice(1)).toMatchObject([
                    { name: 'Krok 1', remainingMs: 600000 },
                ]);
                expect(cards()).toHaveLength(2);
            });

            it('stosuje wspólny limit pięciu, nie usuwa karty i pozwala ponowić po zwolnieniu miejsca', () => {
                const { fixture, component, cards, root, start } = setupSuggestions(['Smaż minutę.']);
                addTimer(fixture, component, 30);
                for (let i = 0; i < 4; i++) {
                    start();
                    playOverlay(fixture, component);
                }
                expect(component.timers()).toHaveLength(5);
                expect(component.timerLimitMessage()).toBe('Możesz mieć maksymalnie 5 timerów.');
                expect(root.querySelector('#timer-limit-message')?.textContent).toContain('maksymalnie 5');
                expect(cards()).toHaveLength(1);
                start();
                expect(overlay(root)).toBeNull();
                component.resetTimer(component.timers()[0].id);
                fixture.detectChanges();
                start();
                playOverlay(fixture, component);
                expect(component.timers()).toHaveLength(5);
                expect(component.timers().every((timer) => timer.name === 'Krok 1')).toBe(true);
            });

            it('odtwarza karty po powrocie i zostawia oba uruchomione timery', () => {
                const { fixture, component, cards, start } = setupSuggestions(['Po 15 minutach dodaj wodę.', 'Wymieszaj.']);
                const initialState = history.state;
                start();
                playOverlay(fixture, component);
                component.goNext();
                fixture.detectChanges();
                expect(cards()).toHaveLength(0);
                expect(component.timers()).toHaveLength(1);
                window.dispatchEvent(new PopStateEvent('popstate', { state: initialState }));
                fixture.detectChanges();
                expect(cards()).toHaveLength(1);
                start();
                playOverlay(fixture, component);
                expect(component.timers()).toMatchObject([
                    { name: 'Krok 1', remainingMs: 900000, status: 'running' },
                    { name: 'Krok 1', remainingMs: 900000, status: 'running' },
                ]);
                expect(component.timers()[0].id).not.toBe(component.timers()[1].id);
            });

            it('nadaje propozycji nazwę Krok N i pokazuje ją na jednym prostokącie', () => {
                const { fixture, component, start } = setupSuggestions(['Gotuj 10 minut.']);
                start();
                playOverlay(fixture, component);
                expect(component.timers()).toHaveLength(1);
                expect(component.timers()[0]?.name).toBe('Krok 1');
                expect(fixture.nativeElement.querySelector('.timer-chip-name')?.textContent?.trim()).toBe('Krok 1');
                expect(fixture.nativeElement.querySelector('[name="timerName"]')).toBeNull();
            });

            it('pokazuje na karcie propozycji nazwę Krok N zamiast fragmentu czasu', () => {
                const { fixture, component, cards, start } = setupSuggestions([
                    'Gotuj 10 minut.',
                    'Gotuj 10 minut, potem 5 minut.',
                ]);
                const firstCard = cards()[0];
                expect(firstCard.querySelector('.timer-name')?.textContent).toContain('Krok 1');
                expect(firstCard.querySelector('.timer-name')?.textContent).toContain('10:00');
                expect(firstCard.textContent).not.toContain('10 minut');
                expect(firstCard.querySelector('button')?.getAttribute('aria-label')).toBe('Ustaw timer: Krok 1');
                start();
                playOverlay(fixture, component);
                expect(fixture.nativeElement.querySelector('.timer-chip-name')?.textContent?.trim()).toBe('Krok 1');
                component.goNext();
                fixture.detectChanges();
                expect(cards()).toHaveLength(2);
                const names = [...cards()].map((card) => card.querySelector('.timer-name')?.textContent ?? '');
                expect(names[0]).toContain('Krok 2');
                expect(names[0]).toContain('10:00');
                expect(names[1]).toContain('Krok 2');
                expect(names[1]).toContain('05:00');
                expect(names.join(' ')).not.toContain('10 minut');
                expect(names.join(' ')).not.toContain('5 minut');
                expect(cards()[0].querySelector('button')?.getAttribute('aria-label')).toBe(
                    'Ustaw timer: Krok 2, 10:00',
                );
                expect(cards()[1].querySelector('button')?.getAttribute('aria-label')).toBe(
                    'Ustaw timer: Krok 2, 05:00',
                );
            });
        });

        it('pokazuje samą ikonę bez formularza nazwy i sekund', () => {
            const { fixture } = setupCooking();
            const root: HTMLElement = fixture.nativeElement;
            expect(root.querySelector('button[aria-label="Dodaj timer"]')).toBeTruthy();
            expect(root.querySelector('[name="timerName"]')).toBeNull();
            expect(root.querySelector('[name="timerDuration"]')).toBeNull();
            expect(root.textContent).not.toContain('Nazwa timera');
            expect(root.textContent).not.toContain('Czas w sekundach');
            expect(root.querySelector('.timer-chip')).toBeNull();
        });

        it('otwiera okno 5:00 z przyrostami i play, timer jeszcze nie liczy', () => {
            const { fixture, component } = setupCooking();
            openNewTimer(fixture);
            const root: HTMLElement = fixture.nativeElement;
            expect(overlay(root)?.textContent).toContain('5:00');
            expect(root.querySelector('button[aria-label="+0:30"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label="+1:00"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label="+5:00"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label="Uruchom timer"]')).toBeTruthy();
            expect(component.timers()).toEqual([]);
            expect(intervalSpy).not.toHaveBeenCalled();
        });

        it('dokłada czas, przyjmuje wpis i po play pokazuje prostokąt oraz ikonę', () => {
            const { fixture, component } = setupCooking();
            openNewTimer(fixture);
            const root: HTMLElement = fixture.nativeElement;
            root.querySelector<HTMLButtonElement>('button[aria-label="+0:30"]')!.click();
            fixture.detectChanges();
            expect(overlay(root)?.textContent).toContain('5:30');
            setOverlaySeconds(fixture, 90);
            playOverlay(fixture, component);
            expect(component.timers()).toHaveLength(1);
            expect(component.timers()[0]?.status).toBe('running');
            expect(component.timers()[0]?.name).toBe('Krok 1');
            expect(root.querySelector('.timer-chip-time')?.textContent).toContain('01:30');
            expect(root.querySelector('button[aria-label="Dodaj timer"]')).toBeTruthy();
            expect(overlay(root)).toBeNull();
        });

        it('pauzuje, wznawia i zamyka ikonami; Resetuj zostawia pauzę i pełny czas', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            now += 3000;
            tick?.();
            fixture.detectChanges();
            const root: HTMLElement = fixture.nativeElement;
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:07');
            expect(root.querySelector('button[aria-label^="Pauza:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Usuń:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Resetuj:"]')).toBeNull();
            expect(root.textContent).not.toContain('Pauza');
            expect(root.textContent).not.toContain('Reset');

            root.querySelector<HTMLButtonElement>('button[aria-label^="Pauza:"]')!.click();
            now += 5000;
            tick?.();
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('paused');
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:07');
            expect(root.querySelector('button[aria-label^="Wznów:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Resetuj:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Usuń:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Pauza:"]')).toBeNull();

            root.querySelector<HTMLButtonElement>('button[aria-label^="Resetuj:"]')!.click();
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('paused');
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:10');
            expect(root.querySelector('button[aria-label^="Wznów:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Resetuj:"]')).toBeTruthy();

            root.querySelector<HTMLButtonElement>('button[aria-label^="Wznów:"]')!.click();
            now += 2000;
            tick?.();
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('running');
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:08');
            expect(root.querySelector('button[aria-label^="Resetuj:"]')).toBeNull();

            root.querySelector<HTMLButtonElement>('button[aria-label^="Usuń:"]')!.click();
            fixture.detectChanges();
            expect(component.timers()).toHaveLength(0);
            expect(root.querySelector('.timer-chip')).toBeNull();
            expect(root.querySelector('button[aria-label="Dodaj timer"]')).toBeTruthy();
        });

        it('usuwa timer koszem, a krzyżyk w rogu tylko zamyka okno', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            fixture.detectChanges();
            const root: HTMLElement = fixture.nativeElement;
            const chipDelete = root.querySelector<HTMLButtonElement>('button[aria-label^="Usuń:"]')!;
            expect(chipDelete.getAttribute('aria-label')?.startsWith('Usuń:')).toBe(true);
            expect(chipDelete.querySelector('mat-icon')?.textContent?.trim()).toBe('delete');

            root.querySelector<HTMLButtonElement>('.timer-chip-time')!.click();
            fixture.detectChanges();
            const setup = overlay(root)!;
            const overlayDelete = setup.querySelector<HTMLButtonElement>('button[aria-label^="Usuń:"]')!;
            expect(overlayDelete.getAttribute('aria-label')?.startsWith('Usuń:')).toBe(true);
            expect(overlayDelete.querySelector('mat-icon')?.textContent?.trim()).toBe('delete');
            const corner = setup.querySelector<HTMLButtonElement>('button[aria-label="Zamknij okno timera"]')!;
            expect(corner.querySelector('mat-icon')?.textContent?.trim()).toBe('close');

            corner.click();
            fixture.detectChanges();
            settleOverlay(fixture, component);
            expect(overlay(root)).toBeNull();
            expect(component.timers()).toHaveLength(1);

            root.querySelector<HTMLButtonElement>('button[aria-label^="Usuń:"]')!.click();
            fixture.detectChanges();
            expect(component.timers()).toHaveLength(0);
            expect(root.querySelector('.timer-chip')).toBeNull();
        });

        it('działający timer bez zmiany czasu pokazuje Pauza i Zamknij, bez play', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            fixture.nativeElement.querySelector('.timer-chip-time').click();
            fixture.detectChanges();
            const setup = overlay(fixture.nativeElement)!;
            expect(setup.querySelector('button[aria-label="Uruchom timer"]')).toBeNull();
            expect(setup.querySelector('button[aria-label="Pauza: Krok 1"]')).toBeTruthy();
            expect(setup.querySelector('button[aria-label="Usuń: Krok 1"]')).toBeTruthy();
            setOverlaySeconds(fixture, 20);
            expect(setup.querySelector('button[aria-label="Uruchom timer"]')).toBeTruthy();
            expect(setup.querySelector('button[aria-label="Pauza: Krok 1"]')).toBeNull();
        });

        it('otwiera okno z kliknięcia w czas, nadpisuje pozostały i zamyka bez play', () => {
            const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            now += 3000;
            tick?.();
            fixture.detectChanges();
            fixture.nativeElement.querySelector('.timer-chip-time').click();
            fixture.detectChanges();
            expect(overlay(fixture.nativeElement)?.textContent).toContain('0:07');
            setOverlaySeconds(fixture, 20);
            playOverlay(fixture, component);
            expect(component.timers()).toHaveLength(1);
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:20');
            expect(component.timers()[0]?.status).toBe('running');

            fixture.nativeElement.querySelector('.timer-chip-time').click();
            fixture.detectChanges();
            fixture.nativeElement.querySelector('button[aria-label="Zamknij okno timera"]').click();
            fixture.detectChanges();
            settleOverlay(fixture, component);
            expect(overlay(fixture.nativeElement)).toBeNull();
            expect(component.timers()[0]?.status).toBe('running');
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:20');
            back.mockRestore();
        });

        it('zostawia zakończony prostokąt z Zamknij, restartuje play i zamyka', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 1);
            now += 1000;
            tick?.();
            fixture.detectChanges();
            const root: HTMLElement = fixture.nativeElement;
            expect(component.timers()[0]?.status).toBe('finished');
            expect(root.querySelector('.timer-chip-time')?.textContent).toContain('00:00');
            expect(root.querySelector('button[aria-label^="Usuń:"]')).toBeTruthy();
            expect(root.querySelector('button[aria-label^="Pauza:"]')).toBeNull();
            expect(root.querySelector('button[aria-label^="Resetuj:"]')).toBeNull();
            root.querySelector('.timer-chip-time').click();
            fixture.detectChanges();
            expect(overlay(root)?.textContent).toContain('0:00');
            setOverlaySeconds(fixture, 15);
            playOverlay(fixture, component);
            expect(component.timers()).toHaveLength(1);
            expect(component.timers()[0]?.status).toBe('running');
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:15');
            component.resetTimer(component.timers()[0]!.id);
            fixture.detectChanges();
            expect(component.timers()).toHaveLength(0);
        });

        it('blokuje play przy złym czasie i zostawia okno', () => {
            const { fixture, component } = setupCooking();
            openNewTimer(fixture);
            const root: HTMLElement = fixture.nativeElement;
            root.querySelector<HTMLButtonElement>('.timer-setup-time')!.click();
            fixture.detectChanges();
            const minutes = root.querySelector<HTMLInputElement>('input[aria-label="Minuty"]')!;
            const seconds = root.querySelector<HTMLInputElement>('input[aria-label="Sekundy"]')!;
            for (const [minute, second] of [['', '0'], ['0', '0'], ['1.2', '0'], ['0', '60']]) {
                minutes.value = minute;
                seconds.value = second;
                minutes.dispatchEvent(new Event('input'));
                seconds.dispatchEvent(new Event('input'));
                fixture.detectChanges();
                root.querySelector<HTMLButtonElement>('button[aria-label="Uruchom timer"]')!.click();
                fixture.detectChanges();
                expect(component.timers()).toEqual([]);
                expect(overlay(root)).toBeTruthy();
                expect(root.querySelector('[role=alert]')).toBeTruthy();
            }
        });

        it('Wstecz, Escape i zamknięcie zdejmują okno bez startu i bez wyjścia', async () => {
            const navigateByUrl = vi.fn();
            const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
            const { fixture, component } = setupCooking({ navigateByUrl });
            openNewTimer(fixture);
            window.dispatchEvent(new PopStateEvent('popstate', {
                state: {
                    cookingSession: sessionOf(component),
                    cookingIndex: 0,
                    cookingSentinel: false,
                },
            }));
            fixture.detectChanges();
            expect(overlay(fixture.nativeElement)).toBeNull();
            expect(component.timers()).toEqual([]);
            expect(component.currentNumber()).toBe(1);
            expect(navigateByUrl).not.toHaveBeenCalled();

            openNewTimer(fixture);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            fixture.detectChanges();
            settleOverlay(fixture, component);
            expect(overlay(fixture.nativeElement)).toBeNull();
            expect(component.timers()).toEqual([]);

            openNewTimer(fixture);
            fixture.nativeElement.querySelector('button[aria-label="Zamknij okno timera"]').click();
            fixture.detectChanges();
            settleOverlay(fixture, component);
            expect(overlay(fixture.nativeElement)).toBeNull();
            expect(navigateByUrl).not.toHaveBeenCalled();
            back.mockRestore();
        });

        it('otwarte okno nie pauzuje, a dojście do zera kończy timer', async () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 2);
            fixture.nativeElement.querySelector('.timer-chip-time').click();
            fixture.detectChanges();
            now += 2000;
            tick?.();
            fixture.detectChanges();
            await Promise.resolve();
            expect(component.timers()[0]?.status).toBe('finished');
            expect(overlay(fixture.nativeElement)?.textContent).toContain('0:00');
            expect(vibrate).toHaveBeenCalledTimes(1);
        });

        it('ignoruje klik w czas innego timera przy otwartym oknie', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            addTimer(fixture, component, 20);
            const times = fixture.nativeElement.querySelectorAll('.timer-chip-time');
            times[0].click();
            fixture.detectChanges();
            expect(overlay(fixture.nativeElement)?.textContent).toContain('0:10');
            times[1].click();
            fixture.detectChanges();
            expect(overlay(fixture.nativeElement)?.textContent).toContain('0:10');
            expect(component.timerOverlay()?.timerId).toBe(component.timers()[0].id);
        });

        it('przy limicie ikona zostaje i nie otwiera okna, reset zwalnia miejsce', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 1);
            addTimer(fixture, component, 20);
            addTimer(fixture, component, 20);
            addTimer(fixture, component, 20);
            addTimer(fixture, component, 20);
            now += 1000;
            tick?.();
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('finished');
            openNewTimer(fixture);
            expect(overlay(fixture.nativeElement)).toBeNull();
            expect(component.timers()).toHaveLength(5);
            expect(fixture.nativeElement.textContent).toContain('Możesz mieć maksymalnie 5 timerów.');
            expect(fixture.nativeElement.querySelector('button[aria-label="Dodaj timer"]')).toBeTruthy();
            component.resetTimer(component.timers()[0]!.id);
            fixture.detectChanges();
            addTimer(fixture, component, 20);
            expect(component.timers()).toHaveLength(5);
        });

        it('przewija do góry i zostawia timer przy zmianie kroku przyciskami i historią', () => {
            const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
            const { fixture, component } = setupCooking();
            const root: HTMLElement = fixture.nativeElement;
            const area = root.querySelector<HTMLElement>('.cooking-scroll')!;
            const [previous, next] = Array.from(root.querySelectorAll<HTMLButtonElement>('.step-actions button'));
            const first = history.state;
            area.scrollTop = 200;
            addTimer(fixture, component, 30);
            fixture.detectChanges();
            expect(area.scrollTop).toBe(200);
            next.click();
            fixture.detectChanges();
            const second = history.state;
            expect(component.currentNumber()).toBe(2);
            expect(area.scrollTop).toBe(0);
            expect(fixture.nativeElement.querySelector('.timer-chip-time')?.textContent).toContain('00:30');

            previous.click();
            expect(back).toHaveBeenCalled();
            for (const state of [first, second, first]) {
                area.scrollTop = 300;
                window.dispatchEvent(new PopStateEvent('popstate', { state }));
                fixture.detectChanges();
                expect(component.currentNumber()).toBe(state.cookingIndex + 1);
                expect(area.scrollTop).toBe(0);
            }
            now += 2000;
            tick?.();
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('running');
            expect(area.querySelector('.timer-chip-time')?.textContent).toContain('00:28');
            back.mockRestore();
        });

        it('usuwa timer działający, wstrzymany i zakończony bez pytania', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            addTimer(fixture, component, 10);
            addTimer(fixture, component, 1);
            component.pauseTimer(component.timers()[1]!.id);
            now += 1000;
            tick?.();
            fixture.detectChanges();
            expect(component.timers()[2]?.status).toBe('finished');

            component.resetTimer(component.timers()[0]!.id);
            component.resetTimer(component.timers()[0]!.id);
            component.resetTimer(component.timers()[0]!.id);
            fixture.detectChanges();
            expect(component.timers()).toHaveLength(0);
            expect(document.querySelector('[role=dialog]')).toBeNull();
        });

        it('kończy timer na wierzchu, gra sygnał raz i oznacza brak dźwięku albo wibracji', async () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 1);
            const playsAfterAdd = audioPlay.mock.calls.length;
            now += 1000;
            tick?.();
            fixture.detectChanges();
            await Promise.resolve();

            expect(component.timers()[0]?.status).toBe('finished');
            expect(fixture.nativeElement.textContent).toContain('Zakończony');
            expect(audioPlay.mock.calls.length).toBe(playsAfterAdd + 1);
            expect(vibrate).toHaveBeenCalledTimes(1);

            tick?.();
            fixture.detectChanges();
            expect(audioPlay.mock.calls.length).toBe(playsAfterAdd + 1);
            expect(vibrate).toHaveBeenCalledTimes(1);

            component.resetTimer(component.timers()[0]!.id);
            vibrate.mockReturnValue(false);
            addTimer(fixture, component, 1);
            audioPlay.mockRejectedValue(new Error('denied'));
            now += 1000;
            tick?.();
            await Promise.resolve();
            await Promise.resolve();
            fixture.detectChanges();
            expect(component.timers()[0]?.soundFailed).toBe(true);
            expect(component.timers()[0]?.vibrationFailed).toBe(true);
            expect(fixture.nativeElement.textContent).toContain('Nie udało się odtworzyć dźwięku.');
            expect(fixture.nativeElement.textContent).toContain('Nie udało się zawibrować.');
        });

        it('w tle liczy według zegara i po powrocie nie odtwarza spóźnionego sygnału', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 2);
            const playsAfterAdd = audioPlay.mock.calls.length;
            wakeLock.setVisibility('hidden');
            now += 2500;
            tick?.();
            fixture.detectChanges();

            expect(component.timers()[0]?.status).toBe('finished');
            expect(audioPlay.mock.calls.length).toBe(playsAfterAdd);
            expect(vibrate).not.toHaveBeenCalled();

            wakeLock.setVisibility('visible');
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('finished');
            expect(fixture.nativeElement.textContent).toContain('Zakończony');
            expect(audioPlay.mock.calls.length).toBe(playsAfterAdd);
            expect(vibrate).not.toHaveBeenCalled();
        });

        it('po powrocie z tła pokazuje aktualny pozostały czas działającego timera', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            wakeLock.setVisibility('hidden');
            now += 4000;
            wakeLock.setVisibility('visible');
            fixture.detectChanges();
            expect(component.timers()[0]?.status).toBe('running');
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:06');
        });

        it('pyta o reset, odlicza w dialogu i po potwierdzeniu czyści tylko aktywny wariant', async () => {
            const navigateByUrl = vi.fn();
            const { fixture, component } = setupCooking({ navigateByUrl });
            const progress = TestBed.inject(CookingProgressService);
            progress.setItem(8, 2);
            progress.addTimer(8, 'Ryż', 30000);
            addTimer(fixture, component, 1);
            component.goNext();
            fixture.detectChanges();
            const area: HTMLElement = fixture.nativeElement.querySelector('.cooking-scroll');
            area.scrollTop = 360;
            const reset = fixture.nativeElement.querySelector('button[aria-label="Zacznij od nowa"]');
            reset.click();
            fixture.detectChanges();
            await flushDialog();
            now += 1000;
            tick?.();
            fixture.detectChanges();

            expect(vibrate).toHaveBeenCalledTimes(1);
            const dialog = document.querySelector('pych-cooking-reset-dialog');
            expect(dialog?.textContent).toContain('tego wariantu');
            expect(dialog?.textContent).toContain('Anuluj');
            (Array.from(dialog!.querySelectorAll('button')).find((button) =>
                button.textContent?.includes('Anuluj'),
            ) as HTMLButtonElement).click();
            await flushDialog();
            fixture.detectChanges();

            expect(navigateByUrl).not.toHaveBeenCalled();
            expect(component.currentNumber()).toBe(2);
            expect(component.timers()[0].status).toBe('finished');
            expect(area.scrollTop).toBe(360);

            reset.click();
            fixture.detectChanges();
            await flushDialog();
            const confirmDialog = document.querySelector('pych-cooking-reset-dialog');
            (Array.from(confirmDialog!.querySelectorAll('button')).find((button) =>
                button.textContent?.includes('Zacznij od nowa'),
            ) as HTMLButtonElement).click();
            await flushDialog();
            fixture.detectChanges();

            expect(navigateByUrl).not.toHaveBeenCalled();
            expect(component.currentNumber()).toBe(1);
            expect(component.timers()).toHaveLength(0);
            expect(area.scrollTop).toBe(0);
            expect(progress.state(8)).toMatchObject({ item: 2, timers: [{ name: 'Ryż' }] });
            expect(history.state.cookingIndex).toBe(0);
            reset.click();
            fixture.detectChanges();
            await flushDialog();
            expect(document.querySelector('pych-cooking-reset-dialog')).toBeTruthy();
        });

        it('systemowy Wstecz z kroku 1 wychodzi bez pytania, a przycisk Wstecz nic nie robi', async () => {
            const navigateByUrl = vi.fn();
            const { fixture, component } = setupCooking({ navigateByUrl });
            addTimer(fixture, component, 30);
            component.goBack();
            expect(component.currentNumber()).toBe(1);
            expect(navigateByUrl).not.toHaveBeenCalled();

            window.dispatchEvent(
                new PopStateEvent('popstate', {
                    state: {
                        cookingSession: sessionOf(component),
                        cookingIndex: -1,
                        cookingSentinel: true,
                    },
                }),
            );
            fixture.detectChanges();
            await new Promise(resolve => window.setTimeout(resolve, 0));
            expect(document.querySelector('[role=dialog]')).toBeNull();
            expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
            expect(component.currentNumber()).toBe(1);
            expect(component.timers()).toHaveLength(1);
        });

        it('przy pustej liście wychodzi od razu przyciskiem i systemowym Wstecz', async () => {
            const navigateByUrl = vi.fn();
            const { fixture, component } = setupCooking({ navigateByUrl });
            component.requestExit();
            expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
            fixture.destroy();

            TestBed.resetTestingModule();
            const second = setupCooking({ navigateByUrl: vi.fn() });
            window.dispatchEvent(
                new PopStateEvent('popstate', {
                    state: {
                        cookingSession: sessionOf(second.component),
                        cookingIndex: -1,
                        cookingSentinel: true,
                    },
                }),
            );
            await new Promise((resolve) => window.setTimeout(resolve, 0));
            expect(second.navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
        });

        it('używa nazwy kroku z chwili play', () => {
            const { fixture, component } = setupCooking();
            component.goNext();
            fixture.detectChanges();
            addTimer(fixture, component, 15);
            expect(component.timers()[0]?.name).toBe('Krok 2');
        });

        it('wychodzi bez pytania, wraca po czasie i odtwarza krok, pauzę oraz zegar po zamknięciu', () => {
            const first = setupCooking();
            addTimer(first.fixture, first.component, 30);
            addTimer(first.fixture, first.component, 45);
            first.component.pauseTimer(first.component.timers()[1].id);
            first.component.goNext();
            first.fixture.detectChanges();
            first.component.requestExit();
            first.fixture.detectChanges();
            expect(first.navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
            expect(document.querySelector('[role=dialog]')).toBeNull();
            first.fixture.destroy();
            now += 5000;
            const reopened = TestBed.createComponent(CookingModePageComponent);
            reopened.detectChanges();
            expect(reopened.nativeElement.textContent).toContain('00:25');
            expect(reopened.componentInstance.currentNumber()).toBe(2);

            TestBed.resetTestingModule();
            now += 8000;
            const gtag = vi.fn();
            vi.stubGlobal('gtag', gtag);
            const { fixture, component } = setupCooking();
            expect(component.currentNumber()).toBe(2);
            expect(fixture.nativeElement.textContent).toContain('00:17');
            expect(component.timers()[1]).toMatchObject({ status: 'paused', remainingMs: 45000 });
            expect(gtag).toHaveBeenCalledTimes(1);
            expect(history.state.cookingIndex).toBe(1);
            window.dispatchEvent(new PopStateEvent('popstate', {
                state: { cookingSession: history.state.cookingSession, cookingSentinel: true, cookingIndex: -1 },
            }));
            fixture.detectChanges();
            expect(component.currentNumber()).toBe(1);
            expect(JSON.parse(localStorage.getItem(COOKING_PROGRESS_KEY)!)['7'].item).toBe(1);

            TestBed.resetTestingModule();
            now += 20000;
            const expired = setupCooking();
            expect(expired.component.timers()[0].status).toBe('finished');
            expect(expired.component.timers()[1]).toMatchObject({ status: 'paused', remainingMs: 45000 });
            expect(vibrate).not.toHaveBeenCalled();
        });

        it('odtwarza wpisy do kolejnych Wstecz bez dodawania wpisów w trakcie cofania', async () => {
            localStorage.setItem(COOKING_PROGRESS_KEY, JSON.stringify({ 7: { item: 2, timers: [] } }));
            const push = vi.spyOn(history, 'pushState');
            const { fixture, component, navigateByUrl } = setupCooking();
            const entries = push.mock.calls.map(([entry]) => entry);
            expect(entries.map(entry => entry.cookingIndex)).toEqual([0, 1]);
            addTimer(fixture, component, 60);
            window.dispatchEvent(new PopStateEvent('popstate', { state: entries[0] }));
            fixture.detectChanges();
            expect(component.currentNumber()).toBe(1);
            window.dispatchEvent(new PopStateEvent('popstate', {
                state: { cookingSession: entries[0].cookingSession, cookingSentinel: true, cookingIndex: -1 },
            }));
            await new Promise(resolve => window.setTimeout(resolve, 0));
            expect(navigateByUrl).toHaveBeenCalledWith('/recipes/7-zupa');
            expect(component.timers()).toHaveLength(1);
        });

        it('po przeładowaniu nie dokłada wpisu historii i respektuje poprzednią sesję kroków', () => {
            const first = setupCooking();
            const previous = history.state;
            first.component.goNext();
            first.fixture.detectChanges();
            TestBed.resetTestingModule();
            const push = vi.spyOn(history, 'pushState');
            const { fixture, component } = setupCooking();
            expect(component.currentNumber()).toBe(2);
            expect(push).not.toHaveBeenCalled();
            window.dispatchEvent(new PopStateEvent('popstate', { state: previous }));
            fixture.detectChanges();
            expect(component.currentNumber()).toBe(1);
        });

        it('dzieli postęp obu tras po loginie i wylogowaniu, bez flagi składników i ponownych GET', async () => {
            const first = setupCooking({ context: 'explore', role: 'guest' });
            first.component.goNext();
            first.component.hideIngredients();
            addTimer(first.fixture, first.component, 30);
            first.fixture.detectChanges();
            expect(localStorage.getItem(COOKING_PROGRESS_KEY)).not.toContain('ingredients');

            for (const role of ['user', 'premium', 'admin', 'guest'] as const) {
                TestBed.resetTestingModule();
                const context = role === 'guest' ? 'explore' : 'private';
                const getRecipeById = vi.fn(() => of(dto));
                const getExploreRecipeById = vi.fn(() => of(dto));
                const { component, fixture } = setupCooking({ role, context, getRecipeById, getExploreRecipeById });
                await Promise.resolve();
                fixture.detectChanges();
                expect(component.isAuthenticated()).toBe(role !== 'guest');
                expect(component.timers()[0].name).toBe('Krok 2');
                expect(component.currentNumber()).toBe(2);
                expect(component.ingredientsHidden()).toBe(true);
                expect(getRecipeById).toHaveBeenCalledTimes(context === 'private' ? 1 : 0);
                expect(getExploreRecipeById).toHaveBeenCalledTimes(context === 'explore' ? 1 : 0);
                expect(context === 'private' ? getRecipeById : getExploreRecipeById)
                    .toHaveBeenCalledWith(7, undefined, { recordVisit: false });
            }
        });

        it('rozdziela warianty po ID odpowiedzi i przy usuniętym kroku zachowuje timery', () => {
            const getRecipeById = vi.fn()
                .mockReturnValueOnce(of(dto))
                .mockReturnValueOnce(of({ ...dto, id: 9 }))
                .mockReturnValueOnce(of({ ...dto, steps: dto.steps.slice(0, 2) }));
            const first = setupCooking({ getRecipeById, variant: '9' });
            first.component.goNext();
            addTimer(first.fixture, first.component, 2);
            first.fixture.detectChanges();
            first.fixture.destroy();
            const other = TestBed.createComponent(CookingModePageComponent);
            other.detectChanges();
            expect(other.componentInstance.currentNumber()).toBe(1);
            expect(other.componentInstance.timers()).toEqual([]);
            now += 2100;
            tick?.();
            other.detectChanges();
            expect(vibrate).toHaveBeenCalledTimes(1);
            other.destroy();
            const edited = TestBed.createComponent(CookingModePageComponent);
            edited.detectChanges();
            expect(edited.componentInstance.currentNumber()).toBe(1);
            expect(edited.componentInstance.timers()[0]).toMatchObject({ name: 'Krok 2', status: 'finished' });
            expect(getRecipeById).toHaveBeenCalledTimes(3);
        });

        it('odświeża krok, timer i reset przez storage bez przewijania i nowego GET', () => {
            const getRecipeById = vi.fn(() => of(dto));
            const { fixture, component } = setupCooking({ getRecipeById });
            const area: HTMLElement = fixture.nativeElement.querySelector('.cooking-scroll');
            area.scrollTop = 180;
            const other = TestBed.runInInjectionContext(() => new CookingProgressService());
            const sync = () => {
                window.dispatchEvent(new StorageEvent('storage', {
                    key: COOKING_PROGRESS_KEY, newValue: localStorage.getItem(COOKING_PROGRESS_KEY),
                }));
                fixture.detectChanges();
                expect(area.scrollTop).toBe(180);
            };
            other.setItem(7, 2);
            other.addTimer(7, 'Sos', 20000);
            expect(component.currentNumber()).toBe(1);
            sync();
            expect(fixture.nativeElement.querySelector('.step-count').textContent).toContain('2 / 2');
            expect(fixture.nativeElement.textContent).toContain('00:20');
            expect(history.state.cookingIndex).toBe(1);
            other.reset(7);
            sync();
            expect(history.state.cookingIndex).toBe(0);
            expect(component.currentNumber()).toBe(1);
            expect(component.timers()).toEqual([]);
            expect(getRecipeById).toHaveBeenCalledTimes(1);
        });

        it('udostępnia te same timery w kontekście explore', () => {
            const { fixture, component } = setupCooking({ context: 'explore' });
            addTimer(fixture, component, 12);
            fixture.detectChanges();
            expect(component.timers()[0]?.name).toBe('Krok 1');
            expect(fixture.nativeElement.textContent).toContain('00:12');
        });

        it('nie wznawia timera zakończonego', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 1);
            now += 1000;
            tick?.();
            const id = component.timers()[0]!.id;
            component.resumeTimer(id);
            expect(component.timers()[0]?.status).toBe('finished');
        });

        it('zamknięcie okna bez zmiany szkicu na działającym nie cofa odliczania', () => {
            const { fixture, component } = setupCooking();
            addTimer(fixture, component, 10);
            now += 3000;
            tick?.();
            fixture.detectChanges();
            const startedAt = component.timers()[0]!.startedAt;
            fixture.nativeElement.querySelector('.timer-chip-time').click();
            fixture.detectChanges();
            fixture.nativeElement.querySelector('button[aria-label="Zamknij okno timera"]').click();
            fixture.detectChanges();
            settleOverlay(fixture, component);
            expect(component.timers()[0]?.startedAt).toBe(startedAt);
            expect(component.remainingLabel(component.timers()[0]!)).toBe('00:07');
        });
    });
});
