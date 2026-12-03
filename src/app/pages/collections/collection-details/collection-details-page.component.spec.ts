import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of, Subject } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionsApiService } from '../../../core/services/collections-api.service';
import { CollectionDetailsPageComponent } from './collection-details-page.component';

describe('CollectionDetailsPageComponent — zapis okładki', () => {
    let fixture: ComponentFixture<CollectionDetailsPageComponent>;
    let api: {
        getCollectionDetails: ReturnType<typeof vi.fn>;
        setCollectionCover: ReturnType<typeof vi.fn>;
    };
    let router: { url: string; navigate: ReturnType<typeof vi.fn> };
    let snackBar: { open: ReturnType<typeof vi.fn> };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        api = {
            getCollectionDetails: vi.fn().mockReturnValue(of(null)),
            setCollectionCover: vi.fn(),
        };
        router = {
            url: '/collections/7',
            navigate: vi.fn(),
        };
        snackBar = { open: vi.fn() };

        await TestBed.configureTestingModule({
            imports: [CollectionDetailsPageComponent, NoopAnimationsModule],
            providers: [
                { provide: CollectionsApiService, useValue: api },
                {
                    provide: ActivatedRoute,
                    useValue: { paramMap: of(convertToParamMap({ id: '7' })) },
                },
                { provide: Router, useValue: router },
                { provide: 'MatSnackBar', useValue: snackBar },
            ],
        })
            .overrideProvider(
                (await import('@angular/material/snack-bar')).MatSnackBar,
                { useValue: snackBar }
            )
            .compileComponents();

        fixture = TestBed.createComponent(CollectionDetailsPageComponent);
        fixture.componentInstance.state.set({
            id: 7,
            name: 'Ulubione',
            description: 'Opis',
            is_favorite: false,
            cover: { recipe_id: 1, image_path: 'old.webp' },
            recipes: [
                {
                    id: 2,
                    name: 'Nowe',
                    image_path: 'new.webp',
                    is_owner: true,
                    in_my_collections: true,
                } as never,
            ],
            recipesPageInfo: { returned: 1, truncated: false, total: 1 },
            isLoading: false,
            error: null,
        });
        fixture.componentInstance.collectionId.set(7);
        fixture.detectChanges();
    });

    it('zapisuje nową okładkę, pokazuje sukces i aktualizuje stan', () => {
        const response$ = new Subject<{
            id: number;
            name: string;
            description: string | null;
            is_favorite: boolean;
            cover: { recipe_id: number; image_path: string } | null;
        }>();
        api.setCollectionCover.mockReturnValue(response$);

        fixture.componentInstance.onSetCover(2);
        expect(api.setCollectionCover).toHaveBeenCalledWith(7, { recipe_id: 2 });
        response$.next({
            id: 7,
            name: 'Ulubione',
            description: 'Opis',
            is_favorite: false,
            cover: { recipe_id: 2, image_path: 'new.webp' },
        });
        fixture.detectChanges();

        expect(fixture.componentInstance.state().cover?.recipe_id).toBe(2);
        expect(snackBar.open).toHaveBeenCalledWith(
            'Ustawiono okładkę kolekcji.',
            'Zamknij',
            expect.any(Object)
        );
        expect(fixture.componentInstance.savingCover()).toBe(false);
    });

    it('pomija drugi klik w trakcie zapisu i test wymaga aktywnej blokady', () => {
        const response$ = new Subject<never>();
        api.setCollectionCover.mockReturnValue(response$);

        fixture.componentInstance.onSetCover(2);
        fixture.componentInstance.onSetCover(2);

        expect(api.setCollectionCover).toHaveBeenCalledTimes(1);
        expect(fixture.componentInstance.savingCover()).toBe(true);
    });

    it('po błędzie zachowuje poprzednią okładkę i pokazuje komunikat', () => {
        const response$ = new Subject<never>();
        api.setCollectionCover.mockReturnValue(response$);

        fixture.componentInstance.onSetCover(2);
        response$.error(new Error('server error'));
        fixture.detectChanges();

        expect(fixture.componentInstance.state().cover?.recipe_id).toBe(1);
        expect(snackBar.open).toHaveBeenCalledWith(
            'Nie udało się zapisać. Spróbuj ponownie.',
            'Zamknij',
            expect.any(Object)
        );
    });

    it('przy 401 zachowuje okładkę i przekierowuje z returnUrl', () => {
        const response$ = new Subject<never>();
        api.setCollectionCover.mockReturnValue(response$);

        fixture.componentInstance.onSetCover(2);
        response$.error(Object.assign(new Error('Unauthorized'), { status: 401 }));

        expect(fixture.componentInstance.state().cover?.recipe_id).toBe(1);
        expect(snackBar.open).toHaveBeenCalledWith(
            'Sesja wygasła. Zaloguj się ponownie.',
            'Zamknij',
            expect.any(Object)
        );
        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { returnUrl: '/collections/7' },
        });
    });

    it('nie wysyła zapisu dla karty bez zdjęcia ani dla aktualnej okładki', () => {
        fixture.componentInstance.state.update((state) => ({
            ...state,
            recipes: [
                {
                    id: 2,
                    name: 'Bez zdjęcia',
                    image_path: '',
                } as never,
                {
                    id: 1,
                    name: 'Stara',
                    image_path: 'old.webp',
                } as never,
            ],
        }));

        fixture.componentInstance.onSetCover(2);
        fixture.componentInstance.onSetCover(1);

        expect(api.setCollectionCover).not.toHaveBeenCalled();
    });
});
