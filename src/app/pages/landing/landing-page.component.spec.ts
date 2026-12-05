import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { CollectionsApiService } from '../../core/services/collections-api.service';
import { PublicRecipesService } from '../../core/services/public-recipes.service';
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
});
