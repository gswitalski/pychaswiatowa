import 'zone.js';
import 'zone.js/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { RecentlyVisitedRecipesService } from './recently-visited-recipes.service';

describe('RecentlyVisitedRecipesService', () => {
    const invoke = vi.fn();

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        invoke.mockReset();
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [{ provide: SupabaseService, useValue: { functions: { invoke } } }],
        });
    });

    it('wywołuje GET recipes/recently-visited i zwraca DTO', async () => {
        const dto = { recent: [{ id: 1, name: 'Zupa' }], frequent: [{ id: 2, name: 'Curry' }] };
        invoke.mockResolvedValue({ data: dto, error: null });
        const service = TestBed.inject(RecentlyVisitedRecipesService);

        await expect(firstValueFrom(service.getRecentlyVisited())).resolves.toEqual(dto);
        expect(invoke).toHaveBeenCalledWith('recipes/recently-visited', { method: 'GET' });
    });

    it('zwraca puste listy, gdy brak danych', async () => {
        invoke.mockResolvedValue({ data: null, error: null });
        const service = TestBed.inject(RecentlyVisitedRecipesService);

        await expect(firstValueFrom(service.getRecentlyVisited())).resolves.toEqual({
            recent: [],
            frequent: [],
        });
    });

    it('rzuca Error z komunikatem przy błędzie invoke', async () => {
        invoke.mockResolvedValue({ data: null, error: { message: 'Błąd serwera' } });
        const service = TestBed.inject(RecentlyVisitedRecipesService);

        await expect(firstValueFrom(service.getRecentlyVisited())).rejects.toThrow('Błąd serwera');
    });

    it('używa komunikatu zastępczego, gdy błąd nie ma treści', async () => {
        invoke.mockResolvedValue({ data: null, error: { message: '' } });
        const service = TestBed.inject(RecentlyVisitedRecipesService);

        await expect(firstValueFrom(service.getRecentlyVisited())).rejects.toThrow(
            'Błąd pobierania ostatnio odwiedzanych przepisów',
        );
    });

    it('nie cache’uje: każde wywołanie woła API ponownie', async () => {
        invoke.mockResolvedValue({ data: { recent: [], frequent: [] }, error: null });
        const service = TestBed.inject(RecentlyVisitedRecipesService);

        await firstValueFrom(service.getRecentlyVisited());
        await firstValueFrom(service.getRecentlyVisited());

        expect(invoke).toHaveBeenCalledTimes(2);
    });
});
