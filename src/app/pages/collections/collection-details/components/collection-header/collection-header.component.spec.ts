import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../../../../core/services/supabase.service';
import {
    CollectionHeaderComponent,
    CollectionHeaderData,
} from './collection-header.component';

describe('CollectionHeaderComponent — okładka kolekcji', () => {
    let fixture: ComponentFixture<CollectionHeaderComponent>;
    const getPublicUrl = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        getPublicUrl.mockReset();
        getPublicUrl.mockReturnValue({
            data: { publicUrl: 'https://cdn.test/recipe-images/cover.webp' },
        });
        await TestBed.configureTestingModule({
            imports: [CollectionHeaderComponent, NoopAnimationsModule],
            providers: [
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: vi.fn().mockReturnValue({ getPublicUrl }),
                        },
                    },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(CollectionHeaderComponent);
    });

    function render(cover: CollectionHeaderData['cover']): HTMLElement {
        fixture.componentRef.setInput('collectionData', {
            name: 'Ulubione',
            description: 'Opis',
            isFavorite: true,
            cover,
        });
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    it('renderuje okładkę z aktualnego pliku i zachowuje tytuł, opis oraz serce', () => {
        const element = render({ recipeId: 42, imagePath: 'user/42/cover.webp' });
        const image = element.querySelector('.collection-cover-image') as HTMLImageElement;

        expect(image.getAttribute('src')).toBe(
            'https://cdn.test/recipe-images/cover.webp'
        );
        expect(image.getAttribute('alt')).toBe('');
        expect(getPublicUrl).toHaveBeenCalledWith('user/42/cover.webp');
        expect(element.querySelector('.collection-name')?.textContent).toContain('Ulubione');
        expect(element.querySelector('.collection-description')?.textContent).toContain('Opis');
        expect(element.querySelector('[aria-label="Ulubiona"]')).toBeTruthy();
        expect(image.classList.contains('collection-cover-image')).toBe(true);
    });

    it('pokazuje ikonę zastępczą w tym samym kontenerze nagłówka', () => {
        const element = render(null);
        const icon = element.querySelector('mat-icon');
        const header = element.querySelector('.collection-header');

        expect(icon?.textContent?.trim()).toBe('folder_special');
        expect(header?.classList.contains('collection-header')).toBe(true);
    });

    it('po błędzie img ukrywa plik, ale zachowuje wskazanie i tekst karty', () => {
        const element = render({ recipeId: 42, imagePath: 'user/42/cover.webp' });
        const image = element.querySelector('.collection-cover-image') as HTMLImageElement;

        image.dispatchEvent(new Event('error'));
        fixture.detectChanges();

        expect(element.querySelector('.collection-cover-image')).toBeNull();
        expect(element.querySelector('mat-icon')?.textContent?.trim()).toBe('folder_special');
        expect(fixture.componentInstance.collectionData().cover?.recipeId).toBe(42);
    });

    it('pozostawia pełny URL bez ponownego budowania storage URL', () => {
        const element = render({
            recipeId: 42,
            imagePath: 'https://images.test/cover.webp',
        });

        expect(element.querySelector('img')?.getAttribute('src')).toBe(
            'https://images.test/cover.webp'
        );
        expect(getPublicUrl).not.toHaveBeenCalled();
    });
});
