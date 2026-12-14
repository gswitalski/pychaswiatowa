import 'zone.js';
import 'zone.js/testing';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicPromotedCookbookDto } from '../../../../../../shared/contracts/types';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { PromotedCookbooksSectionComponent } from './promoted-cookbooks-section.component';

describe('PromotedCookbooksSectionComponent', () => {
    let fixture: ComponentFixture<PromotedCookbooksSectionComponent>;
    const getPublicUrl = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        getPublicUrl.mockReset();
        getPublicUrl.mockImplementation((path: string) => ({ data: { publicUrl: `https://cdn/${path}` } }));

        await TestBed.configureTestingModule({
            imports: [PromotedCookbooksSectionComponent, RouterTestingModule],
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
    });

    function create(cookbooks: PublicPromotedCookbookDto[]): void {
        fixture = TestBed.createComponent(PromotedCookbooksSectionComponent);
        fixture.componentRef.setInput('cookbooks', cookbooks);
        fixture.detectChanges();
    }

    const cookbook = (overrides: Partial<PublicPromotedCookbookDto> = {}): PublicPromotedCookbookDto => ({
        id: 1,
        title: 'Smaki lata',
        subtitle: 'Na każdy dzień',
        title_color: '#f00',
        cover_image_path: 'covers/summer.webp',
        ...overrides,
    });

    it('buduje URL storage, zachowuje tytuł, podtytuł i kolejność', () => {
        create([
            cookbook(),
            cookbook({ id: 2, title: 'Druga', cover_image_path: ' https://images.test/cover.jpg ' }),
        ]);

        const element = fixture.nativeElement as HTMLElement;
        expect(getPublicUrl).toHaveBeenCalledWith('covers/summer.webp');
        expect(element.querySelectorAll('.promoted-cookbook-card').length).toBe(2);
        expect(element.textContent).toContain('Smaki lata');
        expect(element.textContent).toContain('Na każdy dzień');
        expect(element.textContent.indexOf('Smaki lata')).toBeLessThan(element.textContent.indexOf('Druga'));
        expect(element.querySelector('img')?.getAttribute('src')).toBe('https://cdn/covers/summer.webp');
        const links = element.querySelectorAll('a.promoted-cookbook-card');
        expect(links.length).toBe(2);
        expect(links[0].getAttribute('href')).toBe('/cookbooks/1');
        expect(links[0].getAttribute('aria-label')).toBe('Smaki lata');
    });

    it('pomija pusty podtytuł i wyświetla fallback tylko dla uszkodzonej okładki', () => {
        create([cookbook({ subtitle: '' }), cookbook({ id: 2, title: 'Druga' })]);

        const firstImage = fixture.nativeElement.querySelector('img') as HTMLImageElement;
        firstImage.dispatchEvent(new Event('error'));
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelectorAll('.promoted-cookbook-card__fallback').length).toBe(1);
        expect(element.textContent).toContain('restaurant_menu');
        expect(element.textContent).toContain('Smaki lata');
        expect(element.querySelectorAll('.promoted-cookbook-card')[0].textContent).not.toContain(
            'Na każdy dzień',
        );
    });

    it('wyśrodkowuje tytuł u góry okładki bez dolnego paska', () => {
        create([cookbook()]);

        const element = fixture.nativeElement as HTMLElement;
        const content = element.querySelector('.promoted-cookbook-card__content') as HTMLElement;
        const title = content.querySelector('h3') as HTMLElement;
        const styles = readFileSync(
            resolve(dirname(fileURLToPath(import.meta.url)), 'promoted-cookbooks-section.component.scss'),
            'utf8',
        );
        const cardStyles = readFileSync(
            resolve(
                dirname(fileURLToPath(import.meta.url)),
                '../../../../shared/components/public-cookbook-card/public-cookbook-card.component.scss',
            ),
            'utf8',
        );
        const titleRule = cardStyles.slice(cardStyles.indexOf('.promoted-cookbook-card__content h3 {'));

        expect(content.style.color).toBe('rgb(255, 0, 0)');
        expect(title.textContent).toContain('Smaki lata');
        expect(cardStyles).toContain('text-align: center');
        expect(styles).toMatch(/\.promoted-cookbooks h2 \{[^}]*font-size:\s*2rem;/);
        expect(styles).toMatch(/\.promoted-cookbooks h2 \{[^}]*font-weight:\s*600;/);
        expect(styles).not.toContain('linear-gradient');
        expect(cardStyles).toContain('top: 1rem');
        expect(cardStyles).not.toMatch(/bottom:\s*0/);
        expect(titleRule).toContain('font-weight: 700');
        expect(titleRule).toContain('text-transform: uppercase');
        expect(titleRule).toContain('text-align: center');
        expect(styles).toMatch(
            /\.promoted-cookbooks__wide,\s+\.promoted-cookbooks__wide:has\(> :nth-child\(3\)\)/,
        );
        expect(styles).toMatch(
            /\.promoted-cookbooks__wide,\s+\.promoted-cookbooks__wide:has\(> :nth-child\(3\)\),\s+\.promoted-cookbooks__wide:has\(> :nth-child\(4\)\)/,
        );
        expect(element.querySelectorAll('a.promoted-cookbook-card').length).toBe(1);
    });

    it('przewija wyłącznie po wywołaniu strzałki i aktualizuje kierunki', () => {
        create([cookbook(), cookbook({ id: 2 }), cookbook({ id: 3 })]);
        const scroller = fixture.nativeElement.querySelector('.promoted-cookbooks__wide') as HTMLElement & {
            scrollBy: ReturnType<typeof vi.fn>;
        };
        Object.defineProperty(scroller, 'clientWidth', { value: 600, configurable: true });
        Object.defineProperty(scroller, 'scrollWidth', { value: 1000, configurable: true });
        Object.defineProperty(scroller, 'scrollLeft', { value: 0, writable: true, configurable: true });
        scroller.scrollBy = vi.fn();

        fixture.componentInstance.updateScrollState();
        expect(fixture.componentInstance.canScrollLeft()).toBe(false);
        expect(fixture.componentInstance.canScrollRight()).toBe(true);
        expect(scroller.scrollBy).not.toHaveBeenCalled();

        fixture.componentInstance.scrollWide('right');
        expect(scroller.scrollBy).toHaveBeenCalledWith({ left: 552, behavior: 'smooth' });
    });
});
