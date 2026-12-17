import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../../core/services/supabase.service';
import {
    RecipeCardComponent,
    RecipeCardData,
} from './recipe-card';

describe('RecipeCardComponent', () => {
    let fixture: ComponentFixture<RecipeCardComponent>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [RecipeCardComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: () => ({
                                getPublicUrl: () => ({
                                    data: { publicUrl: null },
                                }),
                            }),
                        },
                    },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(RecipeCardComponent);
    });

    function renderCard(isFavorite?: boolean): HTMLElement {
        const recipe: RecipeCardData = {
            id: 42,
            name: 'Testowy przepis',
            imageUrl: null,
            isFavorite,
        };

        fixture.componentRef.setInput('recipe', recipe);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    it('pokazuje wskaźnik dla ulubionego przepisu', () => {
        const element = renderCard(true);
        const indicator = element.querySelector('.favorite-indicator');

        expect(indicator).not.toBeNull();
        expect(indicator?.getAttribute('aria-label')).toBe(
            'Ulubiony przepis'
        );
    });

    it('nie pokazuje wskaźnika dla nieulubionego przepisu', () => {
        const element = renderCard(false);

        expect(element.querySelector('.favorite-indicator')).toBeNull();
    });

    it('nie pokazuje wskaźnika, gdy stan ulubionego nie istnieje', () => {
        const element = renderCard();

        expect(element.querySelector('.favorite-indicator')).toBeNull();
    });

    it('pokazuje ikonę air fryera jako fale powietrza', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Frytki',
            imageUrl: null,
            isAirFryer: true,
        });
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        const indicator = element.querySelector('.icon-indicator');
        const icon = indicator?.querySelector('mat-icon');

        expect(indicator).not.toBeNull();
        expect(icon?.textContent?.trim()).toBe('air');

        const tooltip = fixture.debugElement
            .query(By.css('.icon-indicator'))
            .injector.get(MatTooltip);
        expect(tooltip.message).toBe('Air fryer');

        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Frytki',
            imageUrl: null,
            isAirFryer: false,
        });
        fixture.detectChanges();

        const hidden = fixture.nativeElement as HTMLElement;
        const airIndicators = Array.from(
            hidden.querySelectorAll('.icon-indicator')
        ).filter((node) => node.querySelector('mat-icon')?.textContent?.trim() === 'air');
        expect(airIndicators).toHaveLength(0);
    });

    it('pokazuje pełny wiersz nazw, separator i parametr variant', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: null,
            variantName: 'Wegetariańska',
            activeVariantCount: 4,
            matchingVariantCount: 2,
            matchingVariantNames: [' Klasyczna ', 'Wegetariańska'],
            matchingVariantOverflow: 1,
            variantFilterActive: true,
        });
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        const line = element.querySelector('.recipe-title-line');
        const summary = line?.querySelector('.recipe-variant-summary');
        expect(line?.querySelector('.recipe-name')?.textContent).toContain('Lasagne');
        expect(summary?.textContent).toContain('· Klasyczna · Wegetariańska');
        expect(line?.textContent).not.toContain('+1');
        expect(element.querySelector('.recipe-variant')).toBeNull();
        expect(element.querySelector('a')?.getAttribute('href')).toContain('variant=42');
        expect(element.querySelector('a')?.getAttribute('aria-label'))
            .toContain('Klasyczna · Wegetariańska');
        expect(fixture.componentInstance.titleLineText()).toBe(
            'Lasagne · Klasyczna · Wegetariańska'
        );
    });

    it('pokazuje kategorię jako drugą linię i tooltip tylko przy obcięciu', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: null,
            categoryName: 'Danie główne',
            activeVariantCount: 2,
            matchingVariantNames: ['Klasyczna', 'Wegetariańska'],
        });
        fixture.componentRef.setInput('showCategory', true);
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('.recipe-category')?.textContent)
            .toContain('Danie główne');
        const tooltip = fixture.debugElement
            .query(By.css('.recipe-title-line'))
            .injector.get(MatTooltip);
        expect(tooltip.message).toBe('Lasagne · Klasyczna · Wegetariańska');
        expect(tooltip.disabled).toBe(true);

        const line = element.querySelector('.recipe-title-line') as HTMLElement;
        Object.defineProperty(line, 'scrollHeight', { configurable: true, value: 80 });
        Object.defineProperty(line, 'clientHeight', { configurable: true, value: 40 });
        fixture.componentInstance.measureTitleOverflow();
        fixture.detectChanges();

        expect(fixture.componentInstance.titleOverflow()).toBe(true);
        expect(tooltip.disabled).toBe(false);
    });

    it('nie włącza tooltipa, gdy tytuł jest szerszy niż karta, ale mieści się w dwóch liniach', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Krótka nazwa z długą listą wariantów w tym samym wierszu',
            imageUrl: null,
            activeVariantCount: 2,
            matchingVariantNames: ['Klasyczna', 'Wegetariańska'],
        });
        fixture.detectChanges();

        const line = (fixture.nativeElement as HTMLElement)
            .querySelector('.recipe-title-line') as HTMLElement;
        Object.defineProperty(line, 'scrollWidth', { configurable: true, value: 400 });
        Object.defineProperty(line, 'clientWidth', { configurable: true, value: 120 });
        Object.defineProperty(line, 'scrollHeight', { configurable: true, value: 50 });
        Object.defineProperty(line, 'clientHeight', { configurable: true, value: 50 });
        fixture.componentInstance.measureTitleOverflow();
        fixture.detectChanges();

        const tooltip = fixture.debugElement
            .query(By.css('.recipe-title-line'))
            .injector.get(MatTooltip);
        expect(fixture.componentInstance.titleOverflow()).toBe(false);
        expect(tooltip.disabled).toBe(true);
        expect(tooltip.message).toBe(
            'Krótka nazwa z długą listą wariantów w tym samym wierszu · Klasyczna · Wegetariańska'
        );
    });

    it('nie pokazuje wiersza dla pojedynczego wariantu', () => {
        const element = renderCard(false);

        expect(element.querySelector('.recipe-variant')).toBeNull();
        expect(element.querySelector('.recipe-variant-summary')).toBeNull();
        expect(element.querySelector('a')?.getAttribute('href')).not.toContain('variant=');
    });

    it('nie pokazuje pustego wiersza, gdy nazwy są puste', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: null,
            activeVariantCount: 2,
            matchingVariantNames: ['  ', ''],
        });
        fixture.detectChanges();

        expect(
            (fixture.nativeElement as HTMLElement).querySelector('.recipe-variant-summary')
        ).toBeNull();
    });

    it('pokazuje etykietę tekstu AI przy nazwie wariantu, ale nie przy samym tytule', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: null,
            activeVariantCount: 2,
            matchingVariantNames: ['Klasyczna', 'AI'],
            textOrigin: 'ai',
        });
        fixture.detectChanges();
        expect((fixture.nativeElement as HTMLElement).querySelector('pych-recipe-text-ai-label')).toBeTruthy();
        expect((fixture.nativeElement as HTMLElement).querySelector('pych-recipe-image-ai-label')).toBeNull();

        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: null,
            activeVariantCount: 1,
            textOrigin: 'ai',
        });
        fixture.detectChanges();
        expect((fixture.nativeElement as HTMLElement).querySelector('pych-recipe-text-ai-label')).toBeNull();
    });

    it('pokazuje akcję okładki tylko dla karty kolekcji i emituje wskazany wariant', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: 'user/42/lasagne.webp',
        });
        fixture.componentRef.setInput('showRemoveAction', true);
        fixture.componentRef.setInput('showSetCoverAction', true);
        const setCover = vi.fn();
        fixture.componentInstance.setCover.subscribe(setCover);
        fixture.detectChanges();

        (fixture.nativeElement.querySelector('.card-menu-button') as HTMLButtonElement).click();
        fixture.detectChanges();

        const menuItem = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[mat-menu-item]')
        ).find((item) => item.textContent?.includes('Ustaw jako okładkę kolekcji'));
        expect(menuItem).toBeTruthy();
        menuItem?.click();
        expect(setCover).toHaveBeenCalledTimes(1);
    });

    it('blokuje okładkę bieżącego przepisu i wyjaśnia brak zdjęcia', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: null,
        });
        fixture.componentRef.setInput('showRemoveAction', true);
        fixture.componentRef.setInput('showSetCoverAction', true);
        fixture.detectChanges();

        (fixture.nativeElement.querySelector('.card-menu-button') as HTMLButtonElement).click();
        fixture.detectChanges();

        const menuItem = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[mat-menu-item]')
        ).find((item) => item.textContent?.includes('Ustaw jako okładkę kolekcji'));
        expect(menuItem?.hasAttribute('disabled')).toBe(true);
        expect(document.body.textContent).toContain('Przepis nie ma zdjęcia');

        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Lasagne',
            imageUrl: 'user/42/lasagne.webp',
        });
        fixture.componentRef.setInput('collectionCoverRecipeId', 42);
        fixture.detectChanges();
        (fixture.nativeElement.querySelector('.card-menu-button') as HTMLButtonElement).click();
        fixture.detectChanges();
        const coverItem = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[mat-menu-item]')
        ).find((item) => item.textContent?.includes('Okładka kolekcji'));
        expect(coverItem?.hasAttribute('disabled')).toBe(true);
    });

    it('kładzie samą ikonę AI na zdjęciu, a napis zostawia w tooltipie i nazwie karty', () => {
        fixture.componentRef.setInput('recipe', {
            id: 42,
            name: 'Risotto z cukinią',
            imageUrl: 'https://example.com/risotto.jpg',
            imageOrigin: 'full_visualization',
        });
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        const imageContainer = element.querySelector('.card-image-container');
        const label = imageContainer?.querySelector('pych-recipe-image-ai-label');
        const sentence = 'Wizualizacja potrawy wygenerowana przez AI';

        const tooltip = fixture.debugElement
            .query(By.css('pych-recipe-image-ai-label'))
            .injector.get(MatTooltip);

        expect(label).toBeTruthy();
        expect(label?.querySelector('img')?.getAttribute('src')).toBe('/icons/ai-label.svg');
        expect(label?.textContent).not.toContain(sentence);
        expect(tooltip.message).toBe(sentence);
        expect(element.querySelector('.recipe-card-link')?.getAttribute('aria-label')).toContain(sentence);
    });
});
