import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicCookbookCardDto } from '../../../../shared/contracts/types';
import { SupabaseService } from '../../core/services/supabase.service';
import { PublicCookbookService } from '../../core/services/public-cookbook.service';
import { PublishedCookbooksPageComponent } from './published-cookbooks-page.component';

describe('PublishedCookbooksPageComponent', () => {
    let fixture: ComponentFixture<PublishedCookbooksPageComponent>;
    const getPublishedCookbooks = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        getPublishedCookbooks.mockReset();
        await TestBed.configureTestingModule({
            imports: [PublishedCookbooksPageComponent, RouterTestingModule],
            providers: [
                {
                    provide: PublicCookbookService,
                    useValue: { getPublishedCookbooks },
                },
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: () => ({
                                getPublicUrl: (path: string) => ({
                                    data: { publicUrl: `https://cdn/${path}` },
                                }),
                            }),
                        },
                    },
                },
            ],
        }).compileComponents();
    });

    const card = (overrides: Partial<PublicCookbookCardDto> = {}): PublicCookbookCardDto => ({
        id: 1,
        title: 'Promowana',
        subtitle: 'Sezon',
        title_color: '#111111',
        cover_image_path: 'covers/1.webp',
        ...overrides,
    });

    function create(): void {
        fixture = TestBed.createComponent(PublishedCookbooksPageComponent);
        fixture.detectChanges();
    }

    it('pokazuje karty w kolejności z API, także bez okładki', () => {
        getPublishedCookbooks.mockReturnValue(of([
            card(),
            card({ id: 2, title: 'Bez okładki', cover_image_path: null }),
        ]));
        create();

        const element = fixture.nativeElement as HTMLElement;
        const links = element.querySelectorAll('a.promoted-cookbook-card');
        expect(links.length).toBe(2);
        expect(links[0].getAttribute('href')).toBe('/cookbooks/1');
        expect(element.textContent.indexOf('Promowana')).toBeLessThan(
            element.textContent.indexOf('Bez okładki'),
        );
        expect(element.querySelectorAll('.promoted-cookbook-card__fallback').length).toBe(1);
    });

    it('pokazuje pusty katalog', () => {
        getPublishedCookbooks.mockReturnValue(of([]));
        create();

        expect(fixture.nativeElement.textContent).toContain('Nie ma jeszcze opublikowanych książek.');
        expect(fixture.nativeElement.querySelector('a.promoted-cookbook-card')).toBeNull();
    });

    it('pokazuje błąd i ponawia odczyt', () => {
        getPublishedCookbooks.mockReturnValue(throwError(() => new Error('sieć')));
        create();

        expect(fixture.nativeElement.textContent).toContain('Nie udało się pobrać książek kucharskich.');
        getPublishedCookbooks.mockReturnValue(of([card({ title: 'Po ponowieniu' })]));
        fixture.nativeElement.querySelector('button')?.click();
        fixture.detectChanges();

        expect(getPublishedCookbooks).toHaveBeenCalledTimes(2);
        expect(fixture.nativeElement.textContent).toContain('Po ponowieniu');
    });
});
