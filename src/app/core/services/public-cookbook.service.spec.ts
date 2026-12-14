import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicCookbookService } from './public-cookbook.service';
import { SupabaseService } from './supabase.service';

describe('PublicCookbookService', () => {
    const invoke = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        invoke.mockReset();
        TestBed.configureTestingModule({
            providers: [
                PublicCookbookService,
                {
                    provide: SupabaseService,
                    useValue: { functions: { invoke } },
                },
            ],
        });
    });

    it('pobiera katalog opublikowanych książek', async () => {
        const data = [{ id: 3, title: 'Zupy', subtitle: '', title_color: '#111', cover_image_path: null }];
        invoke.mockResolvedValue({ data: { data }, error: null });

        const result = await firstValueFrom(TestBed.inject(PublicCookbookService).getPublishedCookbooks());

        expect(result).toEqual(data);
        expect(invoke).toHaveBeenCalledWith('public/cookbooks', { method: 'GET' });
    });

    it('pobiera szczegóły przez funkcję Edge', async () => {
        const data = { id: 7, title: 'Lato', recipes: [] };
        invoke.mockResolvedValue({ data, error: null });

        const result = await firstValueFrom(TestBed.inject(PublicCookbookService).getCookbook(7));

        expect(result).toBe(data);
        expect(invoke).toHaveBeenCalledWith('public/cookbooks/7', { method: 'GET' });
    });

    it('mapuje 404 z API na błąd z zachowanym statusem', async () => {
        invoke.mockResolvedValue({ data: null, error: { message: 'Not found', status: 404 } });

        await expect(
            firstValueFrom(TestBed.inject(PublicCookbookService).getCookbook(7)),
        ).rejects.toMatchObject({ status: 404 });
    });

    it('traktuje brak danych jako 404', async () => {
        invoke.mockResolvedValue({ data: null, error: null });

        await expect(
            firstValueFrom(TestBed.inject(PublicCookbookService).getCookbook(7)),
        ).rejects.toMatchObject({ status: 404 });
    });

    it('zachowuje błąd serwera jako 500', async () => {
        invoke.mockResolvedValue({ data: null, error: { message: 'Service unavailable' } });

        await expect(
            firstValueFrom(TestBed.inject(PublicCookbookService).getCookbook(7)),
        ).rejects.toMatchObject({ status: 500 });
    });
});
