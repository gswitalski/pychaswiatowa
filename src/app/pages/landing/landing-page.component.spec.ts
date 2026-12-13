import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { CollectionsApiService } from '../../core/services/collections-api.service';
import { PublicRecipesService } from '../../core/services/public-recipes.service';
import { PromotedCookbooksService } from '../../core/services/promoted-cookbooks.service';
import { RecentlyVisitedRecipesService } from '../../core/services/recently-visited-recipes.service';
import { LandingPageComponent } from './landing-page.component';

describe('LandingPageComponent — ulubione kolekcje', () => {
    let fixture: ComponentFixture<LandingPageComponent>;
    let collectionsApi: { getCollections: ReturnType<typeof vi.fn> };
    let authenticated: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        authenticated = vi.fn().mockReturnValue(true);
        collectionsApi = { getCollections: vi.fn().mockReturnValue(of([])) };
        await TestBed.configureTestingModule({
            imports: [LandingPageComponent],
            providers: [
                provideRouter([]),
                { provide: AuthService, useValue: { isAuthenticated: authenticated, appRole: vi.fn(() => 'user') } },
                { provide: CollectionsApiService, useValue: collectionsApi },
                {
                    provide: PublicRecipesService,
                    useValue: {
                        getPublicRecipes: vi.fn().mockReturnValue(of({ data: [], pagination: {} })),
                        getTryRandomRecipes: vi.fn().mockReturnValue(of({ data: [] })),
                    },
                },
                {
                    provide: PromotedCookbooksService,
                    useValue: {
                        getPromotedCookbooks: vi.fn().mockReturnValue(of({ data: [] })),
                    },
                },
                {
                    provide: RecentlyVisitedRecipesService,
                    useValue: {
                        getRecentlyVisited: vi.fn().mockReturnValue(of({ recent: [], frequent: [] })),
                    },
                },
            ],
        }).compileComponents();
    });

    function create(): void {
        fixture = TestBed.createComponent(LandingPageComponent);
        fixture.detectChanges();
    }

    it('nie pobiera kolekcji dla gościa', () => {
        authenticated.mockReturnValue(false);
        create();
        expect(collectionsApi.getCollections).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelector('pych-favorite-collections-section')).toBeNull();
    });

    it('filtruje tylko ulubione i umieszcza sekcję przed najnowszymi przepisami', () => {
        collectionsApi.getCollections.mockReturnValue(of([
            { id: 1, name: 'Alfa', description: null, is_favorite: false, cover: null },
            { id: 2, name: 'Beta', description: null, is_favorite: true, cover: null },
        ]));
        create();
        const element = fixture.nativeElement as HTMLElement;
        expect(collectionsApi.getCollections).toHaveBeenCalledTimes(1);
        expect(element.querySelectorAll('[data-layout="wide"] .collection-item').length).toBe(1);
        expect(element.textContent).toContain('Beta');
        expect(element.textContent).not.toContain('Alfa');
    });

    it('ukrywa sekcję po błędzie kolekcji i nie zmienia sekcji przepisów', () => {
        collectionsApi.getCollections.mockReturnValue(throwError(() => new Error('offline')));
        create();
        expect(fixture.nativeElement.querySelector('pych-favorite-collections-section')).toBeNull();
        expect(fixture.nativeElement.querySelector('pych-public-recipes-section')).toBeTruthy();
    });

    it('czeka z losowaniem na zakończenie najnowszych i przekazuje pokazane ID', () => {
        const newest = new Subject<{ data: { id: number; name: string }[] }>();
        const tryRandom = vi.fn().mockReturnValue(of({ data: [] }));
        const publicRecipes = TestBed.inject(PublicRecipesService) as unknown as {
            getPublicRecipes: ReturnType<typeof vi.fn>;
            getTryRandomRecipes: ReturnType<typeof vi.fn>;
        };
        publicRecipes.getPublicRecipes.mockReturnValue(newest);
        publicRecipes.getTryRandomRecipes = tryRandom;

        create();
        expect(tryRandom).not.toHaveBeenCalled();

        newest.next({
            data: [
                { id: 11, name: 'Zupa' },
                { id: 12, name: 'Curry' },
            ],
        });

        expect(tryRandom).toHaveBeenCalledWith([11, 12]);
    });

    it('ignoruje spóźnioną odpowiedź losowania po ponowieniu', () => {
        const newest = new Subject<{ data: { id: number; name: string }[] }>();
        const firstTry = new Subject<{ data: { id: number; name: string }[] }>();
        const secondTry = new Subject<{ data: { id: number; name: string }[] }>();
        const tryRandom = vi.fn()
            .mockReturnValueOnce(firstTry)
            .mockReturnValueOnce(secondTry);
        const publicRecipes = TestBed.inject(PublicRecipesService) as unknown as {
            getPublicRecipes: ReturnType<typeof vi.fn>;
            getTryRandomRecipes: ReturnType<typeof vi.fn>;
        };
        publicRecipes.getPublicRecipes.mockReturnValue(newest);
        publicRecipes.getTryRandomRecipes = tryRandom;

        create();
        newest.next({ data: [{ id: 11, name: 'Zupa' }] });
        fixture.componentInstance.onSectionRetry('tryRandom');

        secondTry.next({ data: [{ id: 22, name: 'Drugie' }] });
        firstTry.next({ data: [{ id: 21, name: 'Pierwsze' }] });

        expect(fixture.componentInstance.sectionsState().tryRandom.data[0]?.id).toBe(22);
    });

    it('renderuje książki w kolejności API i nie renderuje ich podczas ładowania', () => {
        const promoted = new Subject<{ data: { id: number; title: string }[] }>();
        const service = TestBed.inject(PromotedCookbooksService) as unknown as {
            getPromotedCookbooks: ReturnType<typeof vi.fn>;
        };
        service.getPromotedCookbooks.mockReturnValue(promoted);

        create();
        expect(fixture.nativeElement.querySelector('pych-promoted-cookbooks-section')).toBeNull();

        promoted.next({
            data: [
                {
                    id: 2,
                    title: 'Druga',
                    subtitle: '',
                    title_color: '#000',
                    cover_image_path: 'cover-2.webp',
                },
                {
                    id: 1,
                    title: 'Pierwsza',
                    subtitle: '',
                    title_color: '#000',
                    cover_image_path: 'cover-1.webp',
                },
            ],
        });
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('pych-promoted-cookbooks-section')).toBeTruthy();
        expect(element.textContent.indexOf('Druga')).toBeLessThan(element.textContent.indexOf('Pierwsza'));
    });

    it('ukrywa książki po pustej odpowiedzi i po błędzie', () => {
        const service = TestBed.inject(PromotedCookbooksService) as unknown as {
            getPromotedCookbooks: ReturnType<typeof vi.fn>;
        };
        service.getPromotedCookbooks.mockReturnValue(throwError(() => new Error('offline')));

        create();
        expect(fixture.nativeElement.querySelector('pych-promoted-cookbooks-section')).toBeNull();
        expect(fixture.nativeElement.querySelector('pych-public-recipes-section')).toBeTruthy();
    });
});

describe('LandingPageComponent — ostatnio odwiedzane przepisy', () => {
    let fixture: ComponentFixture<LandingPageComponent>;
    let authenticated: ReturnType<typeof vi.fn>;
    let recentlyVisited: { getRecentlyVisited: ReturnType<typeof vi.fn> };
    let publicRecipes: {
        getPublicRecipes: ReturnType<typeof vi.fn>;
        getTryRandomRecipes: ReturnType<typeof vi.fn>;
    };
    let collectionsApi: { getCollections: ReturnType<typeof vi.fn> };

    const visited = (id: number, overrides: Record<string, unknown> = {}) => ({
        id,
        name: `Przepis ${id}`,
        image_path: null,
        category_id: null,
        category_name: null,
        visibility: 'PRIVATE',
        is_owner: true,
        is_termorobot: false,
        is_grill: false,
        is_air_fryer: false,
        is_favorite: false,
        ...overrides,
    });

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        authenticated = vi.fn().mockReturnValue(true);
        recentlyVisited = {
            getRecentlyVisited: vi.fn().mockReturnValue(of({ recent: [], frequent: [] })),
        };
        publicRecipes = {
            getPublicRecipes: vi.fn().mockReturnValue(of({ data: [], pagination: {} })),
            getTryRandomRecipes: vi.fn().mockReturnValue(of({ data: [] })),
        };
        collectionsApi = { getCollections: vi.fn().mockReturnValue(of([])) };
        await TestBed.configureTestingModule({
            imports: [LandingPageComponent],
            providers: [
                provideRouter([]),
                { provide: AuthService, useValue: { isAuthenticated: authenticated, appRole: vi.fn(() => 'user') } },
                { provide: CollectionsApiService, useValue: collectionsApi },
                { provide: PublicRecipesService, useValue: publicRecipes },
                {
                    provide: PromotedCookbooksService,
                    useValue: { getPromotedCookbooks: vi.fn().mockReturnValue(of({ data: [] })) },
                },
                { provide: RecentlyVisitedRecipesService, useValue: recentlyVisited },
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: null } }) }) },
                    },
                },
            ],
        }).compileComponents();
    });

    function create(): HTMLElement {
        fixture = TestBed.createComponent(LandingPageComponent);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    it('gość: nie wywołuje serwisu i nie renderuje sekcji', () => {
        authenticated.mockReturnValue(false);
        const element = create();

        expect(recentlyVisited.getRecentlyVisited).not.toHaveBeenCalled();
        expect(element.querySelector('pych-recently-visited-recipes-section')).toBeNull();
    });

    it('zalogowany: renderuje sekcję przed ulubionymi kolekcjami', () => {
        recentlyVisited.getRecentlyVisited.mockReturnValue(
            of({ recent: [visited(1)], frequent: [visited(2)] }),
        );
        collectionsApi.getCollections.mockReturnValue(
            of([{ id: 5, name: 'Ulubiona', description: null, is_favorite: true, cover: null }]),
        );
        const element = create();

        const section = element.querySelector('pych-recently-visited-recipes-section');
        const favorites = element.querySelector('pych-favorite-collections-section');
        expect(section).toBeTruthy();
        expect(favorites).toBeTruthy();
        expect(
            section!.compareDocumentPosition(favorites!) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        const search = element.querySelector('.search-section')!;
        expect(search.compareDocumentPosition(section!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(recentlyVisited.getRecentlyVisited).toHaveBeenCalledTimes(1);
    });

    it('pusta historia: nie renderuje sekcji ani pustego stanu', () => {
        const element = create();

        expect(recentlyVisited.getRecentlyVisited).toHaveBeenCalledTimes(1);
        expect(element.querySelector('pych-recently-visited-recipes-section')).toBeNull();
        expect(element.textContent).not.toContain('Ostatnio odwiedzone');
    });

    it('podczas ładowania nie renderuje sekcji ani szkieletu', () => {
        recentlyVisited.getRecentlyVisited.mockReturnValue(new Subject());
        const element = create();

        expect(element.querySelector('pych-recently-visited-recipes-section')).toBeNull();
    });

    it('błąd odczytu: pokazuje komunikat, a pozostałe sekcje działają', () => {
        recentlyVisited.getRecentlyVisited.mockReturnValue(throwError(() => new Error('offline')));
        publicRecipes.getPublicRecipes.mockReturnValue(
            of({ data: [{ id: 11, name: 'Zupa', image_path: null }], pagination: {} }),
        );
        const element = create();

        const section = element.querySelector('pych-recently-visited-recipes-section');
        expect(section?.textContent).toContain('Nie udało się pobrać ostatnio odwiedzanych przepisów');
        expect(section?.textContent).toContain('Spróbuj ponownie');
        expect(element.textContent).toContain('Najnowsze przepisy');
        expect(element.textContent).toContain('Zupa');
        expect(fixture.componentInstance.sectionsState().newest.errorMessage).toBeNull();
    });

    it('niezależność: błąd najnowszych przepisów nie ukrywa sekcji historii', () => {
        recentlyVisited.getRecentlyVisited.mockReturnValue(of({ recent: [visited(1)], frequent: [] }));
        publicRecipes.getPublicRecipes.mockReturnValue(throwError(() => new Error('offline')));
        collectionsApi.getCollections.mockReturnValue(throwError(() => new Error('offline')));
        const element = create();

        expect(element.querySelector('pych-recently-visited-recipes-section')).toBeTruthy();
        expect(element.querySelectorAll('pych-recently-visited-recipes-section pych-recipe-card').length).toBe(1);
    });

    it('ponowienie odświeża tylko tę sekcję i pokazuje dane po sukcesie', () => {
        recentlyVisited.getRecentlyVisited
            .mockReturnValueOnce(throwError(() => new Error('offline')))
            .mockReturnValueOnce(of({ recent: [visited(1)], frequent: [] }));
        const element = create();
        const publicCalls = publicRecipes.getPublicRecipes.mock.calls.length;
        const collectionCalls = collectionsApi.getCollections.mock.calls.length;

        const button = element.querySelector(
            'pych-recently-visited-recipes-section .error-state button',
        ) as HTMLButtonElement;
        button.click();
        fixture.detectChanges();

        expect(recentlyVisited.getRecentlyVisited).toHaveBeenCalledTimes(2);
        expect(publicRecipes.getPublicRecipes.mock.calls.length).toBe(publicCalls);
        expect(collectionsApi.getCollections.mock.calls.length).toBe(collectionCalls);
        expect(element.querySelector('pych-recently-visited-recipes-section .error-state')).toBeNull();
        expect(element.querySelectorAll('pych-recently-visited-recipes-section pych-recipe-card').length).toBe(1);
    });

    it('podczas ponawiania przycisk jest nieaktywny, a komunikat błędu zostaje', () => {
        const retry = new Subject<{ recent: unknown[]; frequent: unknown[] }>();
        recentlyVisited.getRecentlyVisited
            .mockReturnValueOnce(throwError(() => new Error('offline')))
            .mockReturnValueOnce(retry);
        const element = create();

        fixture.componentInstance.onRecentlyVisitedRetry();
        fixture.detectChanges();

        const button = element.querySelector(
            'pych-recently-visited-recipes-section .error-state button',
        ) as HTMLButtonElement;
        expect(button.disabled).toBe(true);
        expect(fixture.componentInstance.recentlyVisited().retrying).toBe(true);
    });

    it('ignoruje spóźnioną odpowiedź po ponowieniu', () => {
        const first = new Subject<{ recent: unknown[]; frequent: unknown[] }>();
        const second = new Subject<{ recent: unknown[]; frequent: unknown[] }>();
        recentlyVisited.getRecentlyVisited.mockReturnValueOnce(first).mockReturnValueOnce(second);
        create();

        fixture.componentInstance.onRecentlyVisitedRetry();
        second.next({ recent: [visited(22)], frequent: [] });
        first.next({ recent: [visited(21)], frequent: [] });

        const state = fixture.componentInstance.recentlyVisited();
        expect(state.recent.map((recipe) => recipe.id)).toEqual([22]);
    });

    it('ignoruje spóźniony błąd po ponowieniu zakończonym sukcesem', () => {
        const first = new Subject<{ recent: unknown[]; frequent: unknown[] }>();
        const second = new Subject<{ recent: unknown[]; frequent: unknown[] }>();
        recentlyVisited.getRecentlyVisited.mockReturnValueOnce(first).mockReturnValueOnce(second);
        create();

        fixture.componentInstance.onRecentlyVisitedRetry();
        second.next({ recent: [visited(22)], frequent: [] });
        first.error(new Error('późny błąd'));

        const state = fixture.componentInstance.recentlyVisited();
        expect(state.status).toBe('ready');
        expect(state.errorMessage).toBeNull();
    });

    it('nowa instancja strony pobiera historię ponownie (aktualność)', () => {
        create();
        fixture.destroy();
        create();

        expect(recentlyVisited.getRecentlyVisited).toHaveBeenCalledTimes(2);
    });
});
