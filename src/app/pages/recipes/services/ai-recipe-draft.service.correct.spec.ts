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
import { AiCreditsExhaustedApiError } from '../../../core/models/ai-credits.model';

describe('AiRecipeDraftService.correctRecipe', () => {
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

    it('wysyła POST na /ai/recipes/{id}/correct z językiem pl', async () => {
        const response = {
            draft: { name: 'Zupa' },
            meta: { confidence: 1, warnings: [], changes_summary: ['Poprawiono język'] },
        };
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify(response), { status: 200 }),
        );
        const service = TestBed.inject(AiRecipeDraftService);

        await expect(service.correctRecipe(17)).resolves.toEqual(response);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining('/functions/v1/ai/recipes/17/correct'),
            expect.objectContaining({
                method: 'POST',
                body: JSON.stringify({ language: 'pl' }),
            }),
        );
    });

    it('mapuje 402 na AiCreditsExhaustedApiError', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify({
                error: 'AI_CREDITS_EXHAUSTED',
                message: 'Wyczerpano pulę kredytów AI.',
                details: {
                    credit_type: 'draft',
                    credits_used: 3,
                    credits_total: 3,
                    limit_type: 'lifetime',
                    next_reset_at: null,
                    upgrade_url: '/pricing',
                },
            }), { status: 402 }),
        );
        const service = TestBed.inject(AiRecipeDraftService);

        await expect(service.correctRecipe(17)).rejects.toBeInstanceOf(AiCreditsExhaustedApiError);
    });

    it('mapuje 404 i 500 na błąd z komunikatem', async () => {
        const service = TestBed.inject(AiRecipeDraftService);
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify({ message: 'Nie znaleziono przepisu' }), { status: 404 }),
        );
        await expect(service.correctRecipe(17)).rejects.toThrow('Nie znaleziono przepisu');

        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify({ message: 'Błąd modelu' }), { status: 500 }),
        );
        await expect(service.correctRecipe(17)).rejects.toThrow('Błąd modelu');
    });
});
