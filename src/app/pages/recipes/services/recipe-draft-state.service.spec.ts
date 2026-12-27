import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AiRecipeDraftDto, AiRecipeDraftMetaDto } from '../../../../../shared/contracts/types';
import { RecipeDraftStateService } from './recipe-draft-state.service';

const draft: AiRecipeDraftDto = {
    name: 'Zupa',
    description: 'Opis',
    ingredients_raw: 'woda',
    steps_raw: 'Gotuj',
    category_name: null,
    tags: [],
    servings: 4,
    prep_time_minutes: 10,
    total_time_minutes: 20,
    diet_type: null,
    cuisine: null,
    difficulty: null,
    is_termorobot: false,
    is_grill: false,
    is_air_fryer: false,
};

const meta: AiRecipeDraftMetaDto = {
    confidence: 0.9,
    warnings: [],
    changes_summary: ['Poprawiono opis'],
};

describe('RecipeDraftStateService — kontekst korekty', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        TestBed.configureTestingModule({});
    });

    it('zapisuje korektę z recipeId i bez variantContext', () => {
        const service = TestBed.inject(RecipeDraftStateService);

        service.setDraft(draft, meta, null, null, { recipeId: 42 });
        const consumed = service.consumeDraft();

        expect(consumed?.correctionContext).toEqual({ recipeId: 42 });
        expect(consumed?.variantContext).toBeNull();
        expect(consumed?.draft.description).toBe('Opis');
        expect(service.hasDraft()).toBe(false);
    });

    it('zwykły szkic nie ustawia kontekstu korekty', () => {
        const service = TestBed.inject(RecipeDraftStateService);

        service.setDraft(draft, meta);
        const consumed = service.consumeDraft();

        expect(consumed?.correctionContext).toBeNull();
        expect(consumed?.variantContext).toBeNull();
    });
});
