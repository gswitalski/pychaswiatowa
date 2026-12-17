import 'zone.js';
import 'zone.js/testing';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicCookbookDetailDto } from '../../../../shared/contracts/types';
import { BrowserTabTitleService } from '../../core/services/browser-tab-title.service';
import { PublicCookbookService } from '../../core/services/public-cookbook.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { PublicCookbookDetailPageComponent } from './public-cookbook-detail-page.component';

describe('PublicCookbookDetailPageComponent', () => {
    let fixture: ComponentFixture<PublicCookbookDetailPageComponent>;
    const getCookbook = vi.fn();
    const setBrandTitle = vi.fn();
    const setRecipeTitle = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        getCookbook.mockReset();
        setBrandTitle.mockReset();
        setRecipeTitle.mockReset();
        await TestBed.configureTestingModule({
            imports: [PublicCookbookDetailPageComponent, NoopAnimationsModule],
            providers: [
                { provide: PublicCookbookService, useValue: { getCookbook } },
                {
                    provide: BrowserTabTitleService,
                    useValue: { setBrandTitle, setRecipeTitle },
                },
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: vi.fn().mockReturnValue({
                                getPublicUrl: (path: string) => ({
                                    data: { publicUrl: `https://cdn.test/${path}` },
                                }),
                            }),
                        },
                    },
                },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { paramMap: { get: () => '7' } } },
                },
            ],
        }).compileComponents();
    });

    const cookbook = (overrides: Partial<PublicCookbookDetailDto> = {}): PublicCookbookDetailDto => ({
        id: 7,
        title: 'Smaki lata',
        subtitle: 'Na każdy dzień',
        description: 'Proste przepisy.',
        title_color: '#f00',
        cover_image_path: 'covers/lato.webp',
        recipes: [
            {
                id: 11,
                name: 'Biała kiełbasa',
                image_path: 'recipes/11.webp',
                category: { id: 1, name: 'Obiad' },
                author: { id: 'u1', username: 'ala' },
                variant_name: 'Wersja szybka',
                text_origin: 'ai',
                diet_warning: true,
                active_variant_count: 2,
                is_termorobot: true,
                is_grill: false,
                is_air_fryer: false,
                is_owner: true,
                in_my_collections: true,
                is_favorite: true,
            },
        ],
        ...overrides,
    });

    function create(response = of(cookbook())): void {
        getCookbook.mockReturnValue(response);
        fixture = TestBed.createComponent(PublicCookbookDetailPageComponent);
        fixture.detectChanges();
    }

    it('nie pokazuje nagłówka podczas ładowania', () => {
        create(NEVER);

        expect(fixture.nativeElement.querySelector('h1')).toBeNull();
        expect(fixture.nativeElement.textContent).toContain('Ładowanie');
    });

    it('tytuł ma line-height równy rozmiarowi pisma, a nie odziedziczone 20px', () => {
        const stylesheet = document.createElement('style');
        stylesheet.textContent = readFileSync(
            resolve(dirname(fileURLToPath(import.meta.url)), 'public-cookbook-detail-page.component.scss'),
            'utf8',
        );
        document.head.appendChild(stylesheet);

        try {
            create();

            const host = fixture.nativeElement as HTMLElement;
            host.style.lineHeight = '20px';
            const title = host.querySelector('.cookbook-detail__intro h1') as HTMLElement;
            const { lineHeight, fontSize } = getComputedStyle(title);
            const fontSizePx = Number.parseFloat(fontSize);
            const lineHeightPx = Number.parseFloat(lineHeight);
            const matchesFontSize = lineHeight === '1'
                || lineHeight === fontSize
                || (
                    Number.isFinite(lineHeightPx)
                    && Number.isFinite(fontSizePx)
                    && Math.abs(lineHeightPx - fontSizePx) < 0.5
                );

            expect(lineHeight).not.toBe('20px');
            expect(matchesFontSize).toBe(true);
        } finally {
            stylesheet.remove();
        }
    });

    it('renderuje nagłówek, kartę, wariant i tytuł karty', () => {
        create();

        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('h1')?.textContent).toContain('Smaki lata');
        expect(element.querySelector('h2')?.textContent).toContain('Przepisy');
        expect(element.querySelectorAll('pych-recipe-card').length).toBe(1);
        expect(setRecipeTitle).toHaveBeenCalledWith('Smaki lata');
        expect(fixture.componentInstance.toCardData(cookbook().recipes[0]).matchingVariantNames).toEqual([
            'Wersja szybka',
        ]);
        expect(fixture.componentInstance.toCardData(cookbook().recipes[0]).textOrigin).toBe('ai');
    });

    it('pokazuje zastępczą okładkę, gdy książka nie ma zdjęcia', () => {
        create(of(cookbook({ cover_image_path: '' })));

        expect(fixture.nativeElement.querySelector('.cookbook-detail__cover img')).toBeNull();
        expect(fixture.nativeElement.querySelector('.cookbook-detail__cover-fallback')).toBeTruthy();
        expect(fixture.nativeElement.textContent).toContain('Smaki lata');
    });

    it('pokazuje pusty stan bez kart', () => {
        create(of(cookbook({ recipes: [] })));

        expect(fixture.nativeElement.textContent).toContain('Ta książka nie ma jeszcze przepisów');
        expect(fixture.nativeElement.querySelectorAll('pych-recipe-card').length).toBe(0);
    });

    it('rozróżnia 404 i błąd z możliwością ponowienia', () => {
        create(throwError(() => ({ status: 404 })));
        expect(fixture.nativeElement.textContent).toContain('Nie znaleziono książki');

        getCookbook.mockReturnValue(throwError(() => ({ status: 500 })));
        fixture.componentInstance.retry();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Spróbuj ponownie');
    });
});
