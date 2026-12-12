import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { firstValueFrom } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from './supabase.service';
import { PromotedCookbooksService } from './promoted-cookbooks.service';

describe('PromotedCookbooksService', () => {
    let invoke: ReturnType<typeof vi.fn>;
    let service: PromotedCookbooksService;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        invoke = vi.fn();
        TestBed.configureTestingModule({
            providers: [
                PromotedCookbooksService,
                {
                    provide: SupabaseService,
                    useValue: { functions: { invoke } },
                },
            ],
        });
        service = TestBed.inject(PromotedCookbooksService);
    });

    it('wywołuje publiczną Edge Function i zwraca dane', async () => {
        invoke.mockResolvedValue({ data: { data: [{ id: 1 }] }, error: null });

        await expect(firstValueFrom(service.getPromotedCookbooks())).resolves.toEqual({
            data: [{ id: 1 }],
        });
        expect(invoke).toHaveBeenCalledWith('public/cookbooks/promoted', { method: 'GET' });
    });

    it('mapuje błąd funkcji na błąd Observable', async () => {
        invoke.mockResolvedValue({ data: null, error: { message: 'offline' } });

        await expect(firstValueFrom(service.getPromotedCookbooks())).rejects.toThrow('offline');
    });

    it('zwraca pustą listę, gdy funkcja nie ma danych', async () => {
        invoke.mockResolvedValue({ data: null, error: null });

        await expect(firstValueFrom(service.getPromotedCookbooks())).resolves.toEqual({ data: [] });
    });
});
