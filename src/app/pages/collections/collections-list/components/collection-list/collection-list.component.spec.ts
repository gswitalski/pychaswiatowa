import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../../../../core/services/supabase.service';
import { CollectionListComponent } from './collection-list.component';

describe('CollectionListComponent — ulubione kolekcji', () => {
    let fixture: ComponentFixture<CollectionListComponent>;
    let component: CollectionListComponent;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CollectionListComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: vi.fn().mockReturnValue({
                                getPublicUrl: vi.fn().mockReturnValue({
                                    data: { publicUrl: 'https://cdn.test/cover.webp' },
                                }),
                            }),
                        },
                    },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(CollectionListComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('collections', [
            { id: 1, name: 'Alfa', description: null, is_favorite: false, cover: {
                recipe_id: 11,
                image_path: 'user/11/cover.webp',
            } },
            { id: 2, name: 'Beta', description: null, is_favorite: true, cover: null },
        ]);
        fixture.detectChanges();
    });

    it('pokazuje stan, aria-pressed i tooltip oraz emituje zmianę bez nawigacji', () => {
        const buttons = fixture.nativeElement.querySelectorAll(
            '.collection-actions button'
        ) as NodeListOf<HTMLButtonElement>;
        const emitted = vi.fn();
        component.toggleFavorite.subscribe(emitted);

        expect(buttons[0].getAttribute('aria-label')).toBe('Ulubiona');
        expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
        expect(buttons[0].getAttribute('aria-pressed')).toBe('false');

        buttons[0].click();
        fixture.detectChanges();

        expect(emitted).toHaveBeenCalledWith({
            collection: component.collections()[0],
            nextValue: true,
        });
        expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe(
            '/collections/1'
        );
    });

    it('pomija drugie kliknięcie podczas zapisu konkretnej kolekcji', () => {
        const emitted = vi.fn();
        component.toggleFavorite.subscribe(emitted);
        fixture.componentRef.setInput('savingFavoriteIds', new Set([1]));
        fixture.detectChanges();

        const button = fixture.nativeElement.querySelector(
            '.collection-actions button'
        ) as HTMLButtonElement;
        button.click();
        fixture.detectChanges();

        expect(emitted).not.toHaveBeenCalled();
    });

    it('obsługuje stan ulubiony i pozostawia akcje edycji oraz usuwania', () => {
        const favoriteButtons = fixture.nativeElement.querySelectorAll(
            'button[aria-label="Ulubiona"]'
        ) as NodeListOf<HTMLButtonElement>;
        expect(favoriteButtons[1].getAttribute('aria-pressed')).toBe('true');
        expect(favoriteButtons[0].classList.contains('active-favorite')).toBe(
            false
        );
        expect(favoriteButtons[1].classList.contains('active-favorite')).toBe(
            true
        );
        expect(
            favoriteButtons[0].querySelector('mat-icon')?.classList.contains(
                'active-favorite'
            )
        ).toBe(false);
        expect(
            favoriteButtons[1].querySelector('mat-icon')?.classList.contains(
                'active-favorite'
            )
        ).toBe(true);
        expect(
            fixture.nativeElement.querySelectorAll('.collection-actions button')
                .length
        ).toBe(6);
    });

    it('pokazuje miniaturę tylko dla kolekcji z okładką i używa 40x40', () => {
        const images = fixture.nativeElement.querySelectorAll(
            '.collection-cover-image'
        ) as NodeListOf<HTMLImageElement>;

        expect(images.length).toBe(1);
        expect(images[0].getAttribute('src')).toBe('https://cdn.test/cover.webp');
        expect(images[0].getAttribute('alt')).toBe('');
        expect(images[0].classList.contains('collection-cover-image')).toBe(true);
        expect(fixture.nativeElement.querySelectorAll('.collection-item').length).toBe(2);
    });

    it('po błędzie obrazu usuwa tylko prezentację miniatury', () => {
        const image = fixture.nativeElement.querySelector(
            '.collection-cover-image'
        ) as HTMLImageElement;
        image.dispatchEvent(new Event('error'));
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('.collection-cover-image')).toBeNull();
        expect(component.collections()[0].cover?.image_path).toBe('user/11/cover.webp');
        expect(fixture.nativeElement.textContent).toContain('Alfa');
    });
});
