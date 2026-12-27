import { Injectable, signal, computed } from '@angular/core';
import {
    AiRecipeDraftDto,
    AiRecipeDraftMetaDto,
    AiRecipeDraftSource,
} from '../../../../../shared/contracts/types';

export interface RecipeWebSearchDraftContext {
    sourceUrl: string;
    sourceImage: File | null;
    sourceImageWarning: string | null;
}

export interface RecipeVariantDraftContext {
    sourceRecipeId: number;
    familyName: string | null;
    visibility: 'PRIVATE' | 'SHARED' | 'PUBLIC';
    source?: AiRecipeDraftSource;
    webSearch?: RecipeWebSearchDraftContext;
    instruction?: string;
}

/** Kontekst korekty edytorskiej zapisanego wariantu — bez tworzenia nowego wariantu. */
export interface RecipeEditorialCorrectionContext {
    recipeId: number;
}

/** Time-to-live for draft in milliseconds (10 minutes) */
const DRAFT_TTL_MS = 10 * 60 * 1000;

/**
 * Service for storing AI-generated recipe draft state.
 * Allows passing draft data between /recipes/new/assist and /recipes/new.
 * Uses signals for reactive state management.
 */
@Injectable({
    providedIn: 'root',
})
export class RecipeDraftStateService {
    /** Current draft (if any) */
    private readonly _draft = signal<AiRecipeDraftDto | null>(null);

    /** Draft metadata (if any) */
    private readonly _meta = signal<AiRecipeDraftMetaDto | null>(null);

    /** Timestamp when draft was created */
    private readonly _createdAt = signal<number | null>(null);

    /** Public readonly access to draft */
    readonly draft = computed(() => {
        if (!this.isDraftValid()) {
            return null;
        }
        return this._draft();
    });

    /** Public readonly access to meta */
    readonly meta = computed(() => {
        if (!this.isDraftValid()) {
            return null;
        }
        return this._meta();
    });

    /** Check if draft exists and is not expired */
    readonly hasDraft = computed(() => {
        return this.isDraftValid();
    });

    /**
     * Set new draft data
     */
    setDraft(
        draft: AiRecipeDraftDto,
        meta: AiRecipeDraftMetaDto,
        variantContext: RecipeVariantDraftContext | null = null,
        webSearchContext: RecipeWebSearchDraftContext | null = null,
        correctionContext: RecipeEditorialCorrectionContext | null = null,
    ): void {
        this._draft.set(draft);
        this._meta.set(meta);
        this._variantContext.set(variantContext);
        this._webSearchContext.set(webSearchContext);
        this._correctionContext.set(correctionContext);
        this._createdAt.set(Date.now());
    }

    /**
     * Clear draft data
     */
    clearDraft(): void {
        this._draft.set(null);
        this._meta.set(null);
        this._variantContext.set(null);
        this._webSearchContext.set(null);
        this._correctionContext.set(null);
        this._createdAt.set(null);
    }

    /**
     * Consume draft (get and clear).
     * This is a one-time use operation - after consuming, the draft is cleared.
     *
     * @returns Draft and meta if available and valid, null otherwise
     */
    consumeDraft(): {
        draft: AiRecipeDraftDto;
        meta: AiRecipeDraftMetaDto;
        variantContext: RecipeVariantDraftContext | null;
        webSearchContext: RecipeWebSearchDraftContext | null;
        correctionContext: RecipeEditorialCorrectionContext | null;
    } | null {
        if (!this.isDraftValid()) {
            this.clearDraft();
            return null;
        }

        const draft = this._draft();
        const meta = this._meta();
        const variantContext = this._variantContext();
        const webSearchContext = this._webSearchContext();
        const correctionContext = this._correctionContext();

        // Clear after consuming
        this.clearDraft();

        if (draft && meta) {
            return { draft, meta, variantContext, webSearchContext, correctionContext };
        }

        return null;
    }

    private readonly _variantContext = signal<RecipeVariantDraftContext | null>(null);
    private readonly _webSearchContext = signal<RecipeWebSearchDraftContext | null>(null);
    private readonly _correctionContext = signal<RecipeEditorialCorrectionContext | null>(null);

    /**
     * Check if current draft is valid (exists and not expired)
     */
    private isDraftValid(): boolean {
        const draft = this._draft();
        const createdAt = this._createdAt();

        if (!draft || !createdAt) {
            return false;
        }

        // Check TTL
        const age = Date.now() - createdAt;
        if (age > DRAFT_TTL_MS) {
            return false;
        }

        return true;
    }
}

