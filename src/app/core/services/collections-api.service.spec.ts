import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { firstValueFrom } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionsApiService } from './collections-api.service';
import { SupabaseService } from './supabase.service';

describe('CollectionsApiService.setCollectionFavorite', () => {
    const invoke = vi.fn();
    let service: CollectionsApiService;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        invoke.mockReset();
        await TestBed.configureTestingModule({
            providers: [
                CollectionsApiService,
                { provide: SupabaseService, useValue: { functions: { invoke } } },
            ],
        }).compileComponents();
        service = TestBed.inject(CollectionsApiService);
    });

    it('wysyła PUT z właściwym body i zwraca DTO', async () => {
        const response = {
            id: 7,
            name: 'Szybkie',
            description: null,
            is_favorite: true,
        };
        invoke.mockResolvedValue({ data: response, error: null });

        await expect(
            firstValueFrom(
                service.setCollectionFavorite(7, { is_favorite: true })
            )
        ).resolves.toEqual(response);
        expect(invoke).toHaveBeenCalledWith('collections/7/favorite', {
            method: 'PUT',
            body: { is_favorite: true },
        });
    });

    it.each([
        [401, 'Unauthorized', { context: { status: 401 } }],
        [404, 'Not found', {}],
        [500, 'Internal server error', { context: { status: 500 } }],
    ])('propaguje status %s', async (status, message, errorDetails) => {
        invoke.mockResolvedValue({
            data: null,
            error: { message, ...errorDetails },
        });

        await expect(
            firstValueFrom(service.setCollectionFavorite(7, { is_favorite: false }))
        ).rejects.toMatchObject({ status, message });
    });

    it('zgłasza błąd dla pustej odpowiedzi', async () => {
        invoke.mockResolvedValue({ data: null, error: null });

        await expect(
            firstValueFrom(service.setCollectionFavorite(7, { is_favorite: true }))
        ).rejects.toMatchObject({ status: 500 });
    });
});

describe('CollectionsApiService.setCollectionCover', () => {
    const invoke = vi.fn();
    let service: CollectionsApiService;

    beforeEach(async () => {
        invoke.mockReset();
        await TestBed.configureTestingModule({
            providers: [
                CollectionsApiService,
                { provide: SupabaseService, useValue: { functions: { invoke } } },
            ],
        }).compileComponents();
        service = TestBed.inject(CollectionsApiService);
    });

    it('wysyła PUT z recipe_id, zwraca kolekcję i emituje aktualizację', async () => {
        const response = {
            id: 7,
            name: 'Szybkie',
            description: null,
            is_favorite: false,
            cover: { recipe_id: 42, image_path: 'user/42/cover.webp' },
        };
        const updated = vi.fn();
        service.collectionCoverUpdated.subscribe(updated);
        invoke.mockResolvedValue({ data: response, error: null });

        await expect(
            firstValueFrom(service.setCollectionCover(7, { recipe_id: 42 }))
        ).resolves.toEqual(response);

        expect(invoke).toHaveBeenCalledWith('collections/7/cover', {
            method: 'PUT',
            body: { recipe_id: 42 },
        });
        expect(updated).toHaveBeenCalledWith(response);
    });

    it.each([
        [401, { context: { status: 401 } }],
        [500, { message: 'Internal server error' }],
    ])('zachowuje status błędu %s', async (status, error) => {
        invoke.mockResolvedValue({ data: null, error });

        await expect(
            firstValueFrom(service.setCollectionCover(7, { recipe_id: 42 }))
        ).rejects.toMatchObject({ status });
    });

    it('odrzuca pustą odpowiedź bez emisji aktualizacji', async () => {
        const updated = vi.fn();
        service.collectionCoverUpdated.subscribe(updated);
        invoke.mockResolvedValue({ data: null, error: null });

        await expect(
            firstValueFrom(service.setCollectionCover(7, { recipe_id: 42 }))
        ).rejects.toThrow('Nie udało się ustawić okładki kolekcji');
        expect(updated).not.toHaveBeenCalled();
    });
});
