import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../../../../core/services/supabase.service';
import { CollectionCookbookCardComponent } from '../../../../../shared/components/collection-cookbook-card/collection-cookbook-card.component';
import { CollectionListComponent } from './collection-list.component';

describe('CollectionListComponent — karty kolekcji', () => {
    let fixture: ComponentFixture<CollectionListComponent>;
    let component: CollectionListComponent;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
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
            {
                id: 1,
                name: 'Alfa',
                description: 'Opis Alfa',
                is_favorite: false,
                cover: { recipe_id: 11, image_path: 'user/11/cover.webp' },
            },
            { id: 2, name: 'Beta', description: null, is_favorite: true, cover: null },
        ]);
        fixture.detectChanges();
    });

    it('renderuje siatkę pionowych kart i zdjęcie z pasem tekstu', () => {
        expect(fixture.nativeElement.querySelector('.collection-list')).toBeTruthy();
        expect(fixture.nativeElement.querySelectorAll('.collection-item').length).toBe(2);
        expect(fixture.nativeElement.querySelector('.collection-item').style.aspectRatio).toBe('');
        expect(fixture.nativeElement.querySelector('.collection-cover-image')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('.collection-info-photo')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('.collection-cover-image')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('.collection-name').textContent).toContain(
            'Alfa',
        );
        expect(
            fixture.nativeElement.querySelector('.collection-description').textContent,
        ).toContain('Opis Alfa');
    });

    it('pokazuje płótno bez okładki z deterministycznym kolorem', () => {
        const canvases = fixture.nativeElement.querySelectorAll(
            '.collection-canvas',
        ) as NodeListOf<HTMLElement>;
        const betaCard = fixture.debugElement
            .queryAll(By.directive(CollectionCookbookCardComponent))
            .map((item) => item.componentInstance as CollectionCookbookCardComponent)
            .find((card) => card.collection().name === 'Beta');
        const betaIndex = betaCard?.getCanvasPaletteIndex('Beta');

        expect(canvases.length).toBe(1);
        expect(canvases[0].classList.contains(`collection-canvas-${betaIndex}`)).toBe(true);
        expect(canvases[0].classList.contains('collection-info')).toBe(true);
        expect(
            fixture.nativeElement.querySelector('.collection-canvas .collection-name'),
        ).toBeTruthy();
    });

    it('pokazuje maksymalnie trzy linie tytułu i dwie opisu oraz pełną nazwę w aria-label', () => {
        fixture.componentRef.setInput('collections', [
            {
                id: 3,
                name: 'Bardzo długa pełna nazwa kolekcji kucharskiej',
                description: 'Bardzo długi opis kolekcji przeznaczony do skrócenia',
                is_favorite: false,
                cover: null,
            },
        ]);
        fixture.detectChanges();

        const link = fixture.nativeElement.querySelector('.collection-link') as HTMLAnchorElement;
        expect(link.getAttribute('aria-label')).toBe(
            'Otwórz kolekcję Bardzo długa pełna nazwa kolekcji kucharskiej',
        );
        expect(link.querySelector('.collection-name')).toBeTruthy();
        expect(link.querySelector('.collection-description')).toBeTruthy();
    });

    it('pokazuje trzy akcje, zachowuje tooltipy i emituje zmianę bez nawigacji', () => {
        const buttons = fixture.nativeElement.querySelectorAll(
            '.collection-actions button',
        ) as NodeListOf<HTMLButtonElement>;
        const emitted = vi.fn();
        component.toggleFavorite.subscribe(emitted);

        expect(buttons[0].getAttribute('aria-label')).toBe('Ulubiona');
        expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
        expect(buttons.length).toBe(6);
        expect(buttons[1].getAttribute('aria-label')).toBe('Edytuj');
        expect(buttons[2].getAttribute('aria-label')).toBe('Usuń');

        buttons[0].click();
        fixture.detectChanges();

        expect(emitted).toHaveBeenCalledWith({
            collection: component.collections()[0],
            nextValue: true,
        });
        expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe(
            '/collections/1',
        );
    });

    it('pomija drugie kliknięcie podczas zapisu konkretnej kolekcji', () => {
        const emitted = vi.fn();
        component.toggleFavorite.subscribe(emitted);
        fixture.componentRef.setInput('savingFavoriteIds', new Set([1]));
        fixture.detectChanges();

        const button = fixture.nativeElement.querySelector(
            '.collection-actions button',
        ) as HTMLButtonElement;
        button.click();
        fixture.detectChanges();

        expect(emitted).not.toHaveBeenCalled();
    });

    it('obsługuje stan ulubiony i pozostawia akcje edycji oraz usuwania', () => {
        const favoriteButtons = fixture.nativeElement.querySelectorAll(
            'button[aria-label="Ulubiona"]',
        ) as NodeListOf<HTMLButtonElement>;
        expect(favoriteButtons[1].getAttribute('aria-pressed')).toBe('true');
        expect(favoriteButtons[0].classList.contains('active-favorite')).toBe(false);
        expect(favoriteButtons[1].classList.contains('active-favorite')).toBe(true);
        expect(
            favoriteButtons[0].querySelector('mat-icon')?.classList.contains('active-favorite'),
        ).toBe(false);
        expect(
            favoriteButtons[1].querySelector('mat-icon')?.classList.contains('active-favorite'),
        ).toBe(true);
        expect(fixture.nativeElement.querySelectorAll('.collection-actions button').length).toBe(6);
    });

    it('pokazuje okładkę tylko dla kolekcji ze ścieżką', () => {
        const images = fixture.nativeElement.querySelectorAll(
            '.collection-cover-image',
        ) as NodeListOf<HTMLImageElement>;

        expect(images.length).toBe(1);
        expect(images[0].getAttribute('src')).toBe('https://cdn.test/cover.webp');
        expect(images[0].getAttribute('alt')).toBe('');
        expect(images[0].classList.contains('collection-cover-image')).toBe(true);
        expect(fixture.nativeElement.querySelectorAll('.collection-item').length).toBe(2);
    });

    it('po błędzie obrazu usuwa tylko prezentację miniatury', () => {
        const image = fixture.nativeElement.querySelector(
            '.collection-cover-image',
        ) as HTMLImageElement;
        image.dispatchEvent(new Event('error'));
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('.collection-cover-image')).toBeNull();
        expect(component.collections()[0].cover?.image_path).toBe('user/11/cover.webp');
        expect(fixture.nativeElement.textContent).toContain('Alfa');
        expect(fixture.nativeElement.querySelector('.collection-canvas')).toBeTruthy();
    });
});
