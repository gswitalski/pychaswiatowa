import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
            imports: [FavoriteCollectionsSectionComponent],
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
        expect(element.querySelector('h2')?.textContent).toContain('Moje ulubione kolekcje');
        expect(element.querySelectorAll('[data-layout="wide"] a').length).toBe(2);
        expect(element.querySelectorAll('button').length).toBe(0);
        expect(element.querySelector('[aria-label="Otwórz kolekcję Alfa"]')).toBeTruthy();
    });

    it('przekazuje opis tylko wtedy, gdy nie jest pusty', () => {
        const descriptions = fixture.nativeElement.querySelectorAll(
            '[data-layout="wide"] .collection-description, .favorite-collection-row__description',
        );
        expect(descriptions.length).toBe(2);
        expect(fixture.nativeElement.textContent).toContain('Opis');
    });
});
