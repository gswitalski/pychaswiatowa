import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../../core/services/supabase.service';
import { CollectionCoverComponent } from './collection-cover.component';

describe('CollectionCoverComponent', () => {
    let fixture: ComponentFixture<CollectionCoverComponent>;
    const storageUrl = vi.fn(() => ({ data: { publicUrl: 'https://cdn.test/cover.webp' } }));

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CollectionCoverComponent],
            providers: [
                {
                    provide: SupabaseService,
                    useValue: { storage: { from: vi.fn(() => ({ getPublicUrl: storageUrl })) } },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(CollectionCoverComponent);
    });

    it('buduje URL Storage dla ścieżki i pokazuje obraz', () => {
        fixture.componentRef.setInput('collection', {
            id: 1, name: 'Alfa', description: null, is_favorite: true,
            cover: { recipe_id: 3, image_path: 'user/cover.webp' },
        });
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.collection-cover-image')).toBeTruthy();
        expect(storageUrl).toHaveBeenCalledWith('user/cover.webp');
    });

    it('używa deterministycznego płótna bez okładki i po błędzie obrazu', () => {
        fixture.componentRef.setInput('collection', {
            id: 1, name: 'Alfa', description: null, is_favorite: true, cover: null,
        });
        fixture.detectChanges();
        const canvas = fixture.nativeElement.querySelector('.collection-canvas');
        expect(canvas).toBeTruthy();
        expect(canvas.classList.contains(
            `collection-canvas-${fixture.componentInstance.getCanvasPaletteIndex('Alfa')}`,
        )).toBe(true);

        fixture.componentRef.setInput('collection', {
            id: 1, name: 'Alfa', description: null, is_favorite: true,
            cover: { recipe_id: 3, image_path: 'https://cdn.test/x.webp' },
        });
        fixture.detectChanges();
        fixture.nativeElement.querySelector('img')?.dispatchEvent(new Event('error'));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.collection-canvas')).toBeTruthy();
    });
});
