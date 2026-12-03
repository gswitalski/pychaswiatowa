import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NEVER, of, Subject } from 'rxjs';
import { CollectionsApiService } from '../../../../core/services/collections-api.service';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { SlugService } from '../../../../shared/services/slug.service';
import { SidebarCollectionsTreeComponent } from './sidebar-collections-tree.component';

describe('SidebarCollectionsTreeComponent — linki wariantów', () => {
    let fixture: ComponentFixture<SidebarCollectionsTreeComponent>;
    let router: {
        navigate: ReturnType<typeof vi.fn>;
        url: string;
        events: Subject<unknown>;
    };
    let coverUpdated: Subject<{
        id: number;
        name: string;
        description: string | null;
        is_favorite: boolean;
        cover: { recipe_id: number; image_path: string } | null;
    }>;
    let getCollections: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        router = {
            navigate: vi.fn(),
            url: '/collections',
            events: new Subject<unknown>(),
        };
        coverUpdated = new Subject();
        getCollections = vi.fn().mockReturnValue(NEVER);

        await TestBed.configureTestingModule({
            imports: [SidebarCollectionsTreeComponent],
            providers: [
                provideRouter([]),
                { provide: Router, useValue: router },
                {
                    provide: CollectionsApiService,
                    useValue: {
                        getCollections,
                        getCollectionRecipesForSidebar: vi.fn().mockReturnValue(
                            of({
                                collection_id: 1,
                                data: [],
                                pageInfo: { returned: 0, truncated: false, total: 0 },
                            })
                        ),
                        collectionCoverUpdated: coverUpdated,
                    },
                },
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: vi.fn().mockReturnValue({
                                getPublicUrl: vi.fn().mockReturnValue({
                                    data: { publicUrl: 'https://cdn.test/recipe-images/alfa.webp' },
                                }),
                            }),
                        },
                    },
                },
                {
                    provide: SlugService,
                    useValue: { slugify: (value: string) => value.toLowerCase().replaceAll(' ', '-') },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(SidebarCollectionsTreeComponent);
        fixture.detectChanges();
    });

    it('nawiguje bez parametru variant dla N=1', () => {
        fixture.componentInstance.onNavigateToRecipe(7, 'Lasagne', 1);

        expect(router.navigate).toHaveBeenCalledWith(
            ['/recipes', '7-lasagne'],
            { queryParams: undefined }
        );
    });

    it('dodaje parametr variant dla N>=2', () => {
        fixture.componentInstance.onNavigateToRecipe(8, 'Lasagne', 2);

        expect(router.navigate).toHaveBeenCalledWith(
            ['/recipes', '8-lasagne'],
            { queryParams: { variant: 8 } }
        );
    });

    it('zachowuje regresję wsteczną, gdy pola PS-111 nie są obecne', () => {
        fixture.componentInstance.onNavigateToRecipe(9, 'Zupa');

        expect(router.navigate).toHaveBeenCalledWith(
            ['/recipes', '9-zupa'],
            { queryParams: undefined }
        );
    });

    it('nawiguje do szczegółów kolekcji i pomija id <= 0', () => {
        fixture.componentInstance.onNavigateToCollection(4);

        expect(router.navigate).toHaveBeenCalledWith(['/collections', 4]);

        router.navigate.mockClear();

        fixture.componentInstance.onNavigateToCollection(0);
        fixture.componentInstance.onNavigateToCollection(-1);

        expect(router.navigate).not.toHaveBeenCalled();
    });

    it('pokazuje jedną miniaturę, zachowuje szufladę i odświeża ją po zapisie', () => {
        fixture.componentInstance.state.set({
            isCollectionsExpanded: true,
            collectionsLoading: false,
            collectionsError: null,
            expandedCollectionIds: new Set<number>(),
            recipesByCollectionId: new Map(),
            collections: [
                {
                    id: 1,
                    name: 'Alfa',
                    description: null,
                    is_favorite: false,
                    cover: { recipe_id: 11, image_path: 'alfa.webp' },
                },
                {
                    id: 2,
                    name: 'Beta',
                    description: null,
                    is_favorite: false,
                    cover: null,
                },
            ],
        });
        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelectorAll(
                '.sidebar-collections-tree__collection-cover'
            ).length
        ).toBe(1);
        expect(
            fixture.nativeElement
                .querySelector('.sidebar-collections-tree__collection-cover')
                ?.getAttribute('src')
        ).toBe('https://cdn.test/recipe-images/alfa.webp');

        fixture.componentInstance.onToggleCollection(new Event('click'), 1);
        expect(fixture.componentInstance.isCollectionExpanded(1)).toBe(true);

        coverUpdated.next({
            id: 2,
            name: 'Beta',
            description: null,
            is_favorite: false,
            cover: { recipe_id: 22, image_path: 'beta.webp' },
        });
        fixture.detectChanges();

        expect(fixture.componentInstance.isCollectionExpanded(1)).toBe(true);
        expect(
            fixture.nativeElement.querySelectorAll(
                '.sidebar-collections-tree__collection-cover'
            ).length
        ).toBe(2);
    });

    it('po błędzie obrazu pozostawia kolekcję i wskazanie okładki', () => {
        fixture.componentInstance.state.set({
            isCollectionsExpanded: true,
            collectionsLoading: false,
            collectionsError: null,
            expandedCollectionIds: new Set<number>(),
            recipesByCollectionId: new Map(),
            collections: [
                {
                    id: 1,
                    name: 'Alfa',
                    description: null,
                    is_favorite: false,
                    cover: { recipe_id: 11, image_path: 'alfa.webp' },
                },
            ],
        });
        fixture.detectChanges();
        fixture.componentInstance.onCollectionCoverError(1);
        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelectorAll(
                '.sidebar-collections-tree__collection-cover'
            ).length
        ).toBe(0);
        expect(fixture.componentInstance.state().collections[0].cover?.recipe_id).toBe(11);
    });
});
