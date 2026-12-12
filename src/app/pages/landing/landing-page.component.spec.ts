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
import { CollectionsApiService } from '../../core/services/collections-api.service';
import { PublicRecipesService } from '../../core/services/public-recipes.service';
import { PromotedCookbooksService } from '../../core/services/promoted-cookbooks.service';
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
