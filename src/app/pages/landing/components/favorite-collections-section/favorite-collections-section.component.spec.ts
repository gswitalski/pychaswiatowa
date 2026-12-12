import 'zone.js';
import 'zone.js/testing';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { CollectionListItemDto } from '../../../../../../shared/contracts/types';
import { FavoriteCollectionsSectionComponent } from './favorite-collections-section.component';

describe('FavoriteCollectionsSectionComponent', () => {
    let fixture: ComponentFixture<FavoriteCollectionsSectionComponent>;
    const collections: CollectionListItemDto[] = [
        { id: 2, name: 'Beta', description: null, is_favorite: true, cover: null },
        { id: 1, name: 'Alfa', description: 'Opis', is_favorite: true, cover: null },
    ];

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [FavoriteCollectionsSectionComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: SupabaseService,
                    useValue: { storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: null } }) }) } },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(FavoriteCollectionsSectionComponent);
        fixture.componentRef.setInput('collections', collections);
        fixture.detectChanges();
    });

    it('renderuje tytuł, wszystkie kolekcje i linki bez akcji serca', () => {
        const element = fixture.nativeElement as HTMLElement;
        const heading = element.querySelector('h2') as HTMLElement;
        const styles = readFileSync(
            resolve(
                dirname(fileURLToPath(import.meta.url)),
                'favorite-collections-section.component.scss',
            ),
            'utf8',
        );
        expect(heading.textContent).toContain('Moje ulubione kolekcje');
        expect(styles).toMatch(/\.favorite-collections h2 \{[^}]*font-size:\s*2rem;/);
        expect(styles).toMatch(/\.favorite-collections h2 \{[^}]*font-weight:\s*600;/);
        expect(element.querySelectorAll('[data-layout="wide"] a').length).toBe(2);
        expect(element.querySelector('button:not([aria-label^="Przewiń kolekcje"])')).toBeNull();
        expect(element.querySelector('[aria-label="Otwórz kolekcję Alfa"]')).toBeTruthy();
    });

    it('przekazuje opis tylko wtedy, gdy nie jest pusty', () => {
        const descriptions = fixture.nativeElement.querySelectorAll(
            '[data-layout="wide"] .collection-description, .favorite-collection-row__description',
        );
        expect(descriptions.length).toBe(2);
        expect(fixture.nativeElement.textContent).toContain('Opis');
    });

    it('prawa strzałka przewija kontener wide, a lewa jest ukryta na starcie', () => {
        const element = fixture.nativeElement as HTMLElement;
        const scroller = element.querySelector('[data-layout="wide"]') as HTMLElement;
        const leftAtStart = element.querySelector(
            '[aria-label="Przewiń kolekcje w lewo"]',
        ) as HTMLButtonElement;

        expect(leftAtStart.hidden).toBe(true);

        Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 800 });
        Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 2400 });
        Object.defineProperty(scroller, 'scrollLeft', { configurable: true, value: 0 });
        const scrollBy = vi.fn();
        scroller.scrollBy = scrollBy;

        scroller.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();

        const left = element.querySelector('[aria-label="Przewiń kolekcje w lewo"]') as HTMLButtonElement;
        const right = element.querySelector('[aria-label="Przewiń kolekcje w prawo"]') as HTMLButtonElement;

        expect(left.hidden).toBe(true);
        expect(right.hidden).toBe(false);

        right.click();

        expect(scrollBy).toHaveBeenCalledWith({ left: 752, behavior: 'smooth' });
    });
});
