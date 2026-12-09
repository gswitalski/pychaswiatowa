import '@angular/compiler';
import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiRecipeDraftService } from './ai-recipe-draft.service';
import { SupabaseService } from '../../../core/services/supabase.service';

describe('AiRecipeDraftService.searchWebRecipe', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    const getSession = vi.fn();

    beforeEach(() => {
        vi.restoreAllMocks();
        getSession.mockResolvedValue({ data: { session: { access_token: 'token' } } });
        TestBed.configureTestingModule({
            providers: [
                AiRecipeDraftService,
                { provide: SupabaseService, useValue: { auth: { getSession } } },
            ],
        });
    });

    it('wysyła instrukcję do endpointu web-search bez kredytów', async () => {
        const response = { draft: {}, meta: {}, source_image: null };
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify(response), { status: 200 }),
        );
        const service = TestBed.inject(AiRecipeDraftService);

        await expect(service.searchWebRecipe('  szakszuka  ')).resolves.toEqual(response);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining('/functions/v1/ai/recipes/web-search-draft'),
            expect.objectContaining({
                method: 'POST',
                body: JSON.stringify({
                    instruction: 'szakszuka',
                    output_format: 'pycha_recipe_draft_v1',
                    language: 'pl',
                }),
            }),
        );
    });

    it.each([
        [400, 'server'],
        [401, 'Brak autoryzacji. Zaloguj się ponownie.'],
        [403, 'Brak uprawnień do wyszukiwania przepisów.'],
        [422, 'Nie udało się znaleźć wiarygodnego przepisu. Spróbuj opisać poszukiwanie inaczej.'],
        [429, 'Wystąpił błąd podczas wyszukiwania. Spróbuj ponownie później.'],
        [500, 'Wystąpił błąd podczas wyszukiwania. Spróbuj ponownie później.'],
    ])('mapuje HTTP %s', async (status, message) => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify({ message: 'server' }), { status }),
        );
        const service = TestBed.inject(AiRecipeDraftService);

        await expect(service.searchWebRecipe('przepis')).rejects.toThrow(message);
    });
});
