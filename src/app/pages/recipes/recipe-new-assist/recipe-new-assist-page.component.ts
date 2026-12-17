import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    ElementRef,
    HostListener,
    inject,
    Injector,
    signal,
    ViewChild,
    afterNextRender,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';

import { CameraCaptureButtonComponent } from '../../../shared/components/camera-capture-button/camera-capture-button.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AiCreditsIndicatorComponent } from '../../../shared/components/ai-credits-indicator/ai-credits-indicator.component';
import {
    AiCreditsExhaustedDialogComponent,
    AiCreditsExhaustedDialogData,
} from '../../../shared/components/ai-credits-exhausted-dialog/ai-credits-exhausted-dialog.component';
import { AiCreditsExhaustedApiError } from '../../../core/models/ai-credits.model';
import { AiCreditsService } from '../../../core/services/ai-credits.service';
import { AuthService } from '../../../core/services/auth.service';
import { AiRecipeDraftService, AiDraftValidationError } from '../services/ai-recipe-draft.service';
import { RecipeDraftStateService } from '../services/recipe-draft-state.service';
import {
    AiAdminWebRecipeSearchResponseDto,
    AiRecipeDraftRequestDto,
    AiRecipeDraftImageMimeType,
} from '../../../../../shared/contracts/types';
import { ClipboardImageService } from '../../../shared/services/clipboard-image.service';
import { CLIPBOARD_IMAGE_UI_MESSAGES } from '../../../shared/services/clipboard-image.messages';
import { CLIPBOARD_IMAGE_ACCEPTED_MIME_TYPES } from '../../../shared/services/clipboard-image.types';
import { ImageCompressionService } from '../../../shared/services/image-compression.service';
import { RecipesService } from '../services/recipes.service';
import { RecipeAssistUrlInputComponent } from './components/recipe-assist-url-input/recipe-assist-url-input.component';
import {
    AI_DRAFT_ANALYZING_HINT_MIN_IMAGES,
    AI_DRAFT_MAX_IMAGE_BYTES,
    AI_DRAFT_MAX_IMAGES,
    AI_DRAFT_MAX_TOTAL_IMAGES_BYTES,
} from './ai-draft-images.constants';
import { AI_DRAFT_IMAGES_UI_MESSAGES } from './ai-draft-images.messages';

/** Source type for AI input */
type AiInputSource = 'text' | 'image' | 'url' | 'variant_instruction' | 'web_search';

/** Allowed MIME types for image paste */
const ALLOWED_IMAGE_TYPES: AiRecipeDraftImageMimeType[] = [...CLIPBOARD_IMAGE_ACCEPTED_MIME_TYPES];

const WEB_SEARCH_INSTRUCTION_ERROR =
    'Wpisz od 3 do 500 znaków, w tym co najmniej jedną literę.';

interface AssistImageItem {
    id: string;
    file: File | null;
    previewUrl: string | null;
    status: 'processing' | 'ready';
}

/**
 * Recipe creation wizard - AI Assist page component.
 * Allows user to paste text or image for AI-assisted recipe creation.
 */
@Component({
    selector: 'pych-recipe-new-assist-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatCardModule,
        MatButtonModule,
        MatButtonToggleModule,
        MatIconModule,
        MatFormFieldModule,
        MatInputModule,
        MatProgressSpinnerModule,
        MatTooltipModule,
        PageHeaderComponent,
        AiCreditsIndicatorComponent,
        CameraCaptureButtonComponent,
        RecipeAssistUrlInputComponent,
    ],
    templateUrl: './recipe-new-assist-page.component.html',
    styleUrl: './recipe-new-assist-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeNewAssistPageComponent {
    protected readonly router = inject(Router);
    protected readonly route = inject(ActivatedRoute);
    private readonly aiDraftService = inject(AiRecipeDraftService);
    protected readonly draftStateService = inject(RecipeDraftStateService);
    private readonly creditsService = inject(AiCreditsService);
    private readonly authService = inject(AuthService);
    private readonly dialog = inject(MatDialog);
    private readonly clipboardImageService = inject(ClipboardImageService);
    private readonly imageCompression = inject(ImageCompressionService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly recipesService = inject(RecipesService, { optional: true });
    private readonly location = inject(Location);

    readonly clipboardSupported = this.clipboardImageService.isClipboardReadSupported();

    readonly clipboardUnsupportedTooltip = CLIPBOARD_IMAGE_UI_MESSAGES.clipboardUnsupportedTooltip;
    readonly addImagesLabel = AI_DRAFT_IMAGES_UI_MESSAGES.addImages;
    readonly imageHint = AI_DRAFT_IMAGES_UI_MESSAGES.hint;
    readonly imageLimitInfo = AI_DRAFT_IMAGES_UI_MESSAGES.limitInfo;
    readonly analyzingHint = AI_DRAFT_IMAGES_UI_MESSAGES.analyzing;

    @ViewChild('imagePasteArea') imagePasteArea!: ElementRef<HTMLDivElement>;
    @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

    /** Current input source mode */
    readonly source = signal<AiInputSource>(this.resolveInitialSource());
    readonly canUseWebSearch = computed(
        () => !this.isVariantAssist() && this.authService.appRole() === 'admin',
    );
    readonly instruction = signal('');
    readonly instructionHasLetter = computed(() => /[^\W\d_]/u.test(this.instruction()));
    readonly instructionIsValid = computed(() => {
        const trimmedLength = this.instruction().trim().length;
        return (
            this.isVariantAssist() &&
            trimmedLength >= 3 &&
            trimmedLength <= 500 &&
            this.instructionHasLetter()
        );
    });
    readonly instructionCounterLabel = computed(() => `${this.instruction().length}/500`);

    readonly webSearchInstruction = signal('');
    private readonly trimmedWebSearchInstruction = computed(() => this.webSearchInstruction().trim());
    readonly webSearchInstructionIsValid = computed(() => {
        const instruction = this.trimmedWebSearchInstruction();
        return instruction.length >= 3 && instruction.length <= 500 && /[^\W\d_]/u.test(instruction);
    });
    readonly webSearchInstructionCounter = computed(() => `${this.trimmedWebSearchInstruction().length}/500`);
    readonly webSearchInstructionError = computed(() =>
        this.webSearchInstruction().length > 0 && !this.webSearchInstructionIsValid()
            ? WEB_SEARCH_INSTRUCTION_ERROR
            : null,
    );

    private resolveInitialSource(): AiInputSource {
        return this.route.snapshot.paramMap?.get('id') != null
            ? 'variant_instruction'
            : 'text';
    }

    /** Text input value */
    readonly text = signal<string>('');

    /** Zdjęcia przepisu, zachowujące kolejność wysyłki do AI. */
    readonly images = signal<AssistImageItem[]>([]);
    readonly imageMessages = signal<string[]>([]);
    readonly imageCount = computed(() => this.images().length);
    readonly readyImages = computed(() =>
        this.images().filter((item) => item.status === 'ready' && item.file !== null),
    );
    readonly isProcessingImages = computed(() =>
        this.images().some((item) => item.status === 'processing'),
    );
    readonly isImageLimitReached = computed(() => this.imageCount() >= AI_DRAFT_MAX_IMAGES);
    readonly canAddImages = computed(() => !this.isLoading() && !this.isImageLimitReached());
    readonly imageCounterLabel = computed(() => `${this.imageCount()} / ${AI_DRAFT_MAX_IMAGES}`);
    readonly showAnalyzingHint = computed(
        () =>
            this.isLoading() &&
            this.source() === 'image' &&
            this.readyImages().length >= AI_DRAFT_ANALYZING_HINT_MIN_IMAGES,
    );

    /** Loading state during API call */
    readonly isLoading = signal<boolean>(false);
    readonly isDragOver = signal(false);
    private dragEnterDepth = 0;

    readonly isVariantAssist = computed(() => this.route.snapshot.paramMap?.get('id') != null);
    readonly variantCountKnown = signal(true);
    readonly variantCount = signal<number | null>(null);
    readonly pageTitle = computed(() =>
        this.isVariantAssist() ? 'Dodaj wariant przepisu (AI)' : 'Dodaj przepis',
    );

    /** Error message for display */
    readonly errorMessage = signal<string | null>(null);

    /** Unprocessable entity reasons (422 response) */
    readonly unprocessableReasons = signal<string[]>([]);

    readonly trimmedText = computed(() => this.text().trim());
    readonly standaloneUrl = computed(() => {
        const value = this.trimmedText();
        if (!value || value.length > 2048) {
            return null;
        }
        try {
            const url = new URL(value);
            return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname
                ? value
                : null;
        } catch {
            return null;
        }
    });
    readonly urlValue = signal<string | null>(null);
    readonly hasInput = computed(
        () =>
            (this.isVariantAssist() && this.instructionIsValid()) ||
            (!this.isVariantAssist() &&
                (this.trimmedText().length > 0 ||
                    this.readyImages().length > 0 ||
                    (this.source() === 'url' && this.urlValue() !== null))),
    );
    readonly hasAiInput = this.hasInput;

    readonly isCreditsExhausted = computed(() => this.creditsService.isExhausted('draft'));

    readonly isNextDisabled = computed(
        () =>
            this.isLoading() ||
            (this.isVariantAssist() && !this.instructionIsValid()) ||
            (this.source() === 'url' && this.urlValue() === null) ||
            this.isProcessingImages() ||
            (this.isVariantAssist() && (!this.variantCountKnown() || (this.variantCount() ?? 0) >= 10)) ||
            (this.hasAiInput() && this.isCreditsExhausted()),
    );

    readonly nextButtonTooltip = computed(() =>
        this.hasAiInput() && this.isCreditsExhausted()
            ? 'Brak kredytów AI — przejdź na Premium'
            : '',
    );

    readonly isClipboardPasteDisabled = computed(
        () => !this.canAddImages() || !this.clipboardSupported,
    );

    constructor() {
        this.destroyRef.onDestroy(() => this.clearAllImages());
        if (this.isVariantAssist()) {
            this.loadVariantCount();
        }
    }

    private loadVariantCount(): void {
        const sourceId = Number(this.route.snapshot.paramMap?.get('id'));
        if (!Number.isInteger(sourceId) || !this.recipesService) {
            this.variantCountKnown.set(false);
            return;
        }
        this.variantCountKnown.set(false);
        this.recipesService.getRecipeVariants(sourceId).subscribe({
            next: (variants) => {
                this.variantCount.set(variants.length);
                this.variantCountKnown.set(true);
            },
            error: () => this.variantCountKnown.set(false),
        });
    }

    /**
     * Handle source toggle change.
     * Clears opposite input when switching modes.
     */
    onSourceChange(newSource: AiInputSource): void {
        if (this.isLoading() || (newSource === 'web_search' && !this.canUseWebSearch())) {
            return;
        }
        this.resetDragOver();
        this.source.set(newSource);
        this.clearError();
        this.urlValue.set(null);

        if (newSource === 'variant_instruction') {
            this.text.set('');
            this.clearAllImages();
        } else if (newSource === 'text') {
            // Clear image when switching to text mode
            this.clearAllImages();
        } else if (newSource === 'image') {
            // Clear text when switching to image mode
            this.text.set('');
        } else {
            this.text.set('');
            this.clearAllImages();
        }
    }

    /**
     * Handle text input change
     */
    onTextChange(value: string): void {
        this.text.set(value);
        this.webSearchInstruction.set(value);
        this.clearError();
    }

    onUrlChange(url: string | null): void {
        this.urlValue.set(url);
        this.clearError();
    }

    onInstructionChange(value: string): void {
        this.instruction.set(value.slice(0, 500));
        this.clearError();
    }

    onWebSearchInstructionChange(value: string): void {
        this.webSearchInstruction.set(value);
        this.clearError();
    }

    /**
     * Handle paste event for image
     */
    @HostListener('paste', ['$event'])
    onPaste(event: ClipboardEvent): void {
        if (
            this.source() === 'variant_instruction' ||
            (this.isVariantAssist() && this.source() !== 'image') ||
            this.isLoading()
        ) {
            return;
        }

        const items = event.clipboardData?.items;
        if (!items) {
            return;
        }

        let sawUnsupportedImage = false;
        const files: File[] = [];

        for (const item of Array.from(items)) {
            if (!item.type.startsWith('image/')) {
                continue;
            }

            if (!ALLOWED_IMAGE_TYPES.includes(item.type as AiRecipeDraftImageMimeType)) {
                sawUnsupportedImage = true;
                continue;
            }

            const file = item.getAsFile();
            if (file) {
                files.push(file);
            }
        }

        if (files.length > 0) {
            event.preventDefault();
            void this.addFiles(files);
            return;
        }

        this.errorMessage.set(
            sawUnsupportedImage
                ? CLIPBOARD_IMAGE_UI_MESSAGES.unsupportedFormat
                : CLIPBOARD_IMAGE_UI_MESSAGES.noImage,
        );
    }

    @HostListener('document:dragover', ['$event'])
    onDocumentDragOver(event: DragEvent): void {
        if (this.hasDraggedFiles(event)) {
            event.preventDefault();
        }
    }

    @HostListener('document:drop', ['$event'])
    onDocumentDrop(event: DragEvent): void {
        if (this.hasDraggedFiles(event)) {
            event.preventDefault();
        }
    }

    onImageDragEnter(event: DragEvent): void {
        if (!this.canHandleImageDrop(event)) {
            return;
        }

        event.preventDefault();
        this.dragEnterDepth++;
        this.isDragOver.set(true);
    }

    onImageDragOver(event: DragEvent): void {
        if (!this.canHandleImageDrop(event)) {
            return;
        }

        event.preventDefault();
        this.isDragOver.set(true);
    }

    onImageDragLeave(event: DragEvent): void {
        if (!this.hasDraggedFiles(event)) {
            return;
        }

        const zone = event.currentTarget as HTMLElement | null;
        if (zone && event.relatedTarget instanceof Node && zone.contains(event.relatedTarget)) {
            return;
        }

        this.dragEnterDepth = Math.max(0, this.dragEnterDepth - 1);
        if (this.dragEnterDepth === 0) {
            this.isDragOver.set(false);
        }
    }

    async onImageDrop(event: DragEvent): Promise<void> {
        if (
            this.source() === 'variant_instruction' ||
            (this.isVariantAssist() && this.source() !== 'image') ||
            this.isLoading()
        ) {
            return;
        }

        event.preventDefault();
        this.resetDragOver();
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length === 0) {
            this.errorMessage.set(CLIPBOARD_IMAGE_UI_MESSAGES.noImage);
            return;
        }

        await this.addFiles(files);
    }

    private canHandleImageDrop(event: DragEvent): boolean {
        return !this.isVariantAssist() && !this.isLoading() && this.hasDraggedFiles(event);
    }

    private hasDraggedFiles(event: DragEvent): boolean {
        return Array.from(event.dataTransfer?.types ?? []).includes('Files');
    }

    private resetDragOver(): void {
        this.dragEnterDepth = 0;
        this.isDragOver.set(false);
    }

    /**
     * Wkleja obraz ze schowka przez Clipboard API (PS-92).
     */
    async onPasteFromClipboardClick(event: MouseEvent): Promise<void> {
        event.stopPropagation();

        if (
            (this.isVariantAssist() && this.source() !== 'image') ||
            this.isLoading() ||
            !this.clipboardSupported
        ) {
            return;
        }

        this.clearError();

        try {
            const file = await this.clipboardImageService.readImageFile();
            await this.addFiles([file]);
        } catch (err) {
            this.errorMessage.set(this.clipboardImageService.messageForError(err));
        }
    }

    /**
     * Plik z aparatu (PS-93) — ta sama walidacja co wklejanie / schowek.
     */
    async onCameraFileSelected(file: File): Promise<void> {
        await this.addFiles([file]);
    }

    onAddImagesClick(event: MouseEvent): void {
        event.stopPropagation();
        if (this.canAddImages()) {
            this.fileInput?.nativeElement.click();
        }
    }

    onFilesSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        void this.addFiles(Array.from(input.files ?? []));
        input.value = '';
    }

    async addFiles(files: File[]): Promise<void> {
        if (this.isLoading() || files.length === 0) {
            return;
        }

        this.clearError();
        this.imageMessages.set([]);
        const messages = new Set<string>();
        const placeholders: { id: string; file: File }[] = [];
        let skippedOverLimit = 0;

        for (const file of files) {
            if (this.imageCount() + placeholders.length >= AI_DRAFT_MAX_IMAGES) {
                skippedOverLimit++;
                continue;
            }

            if (!ALLOWED_IMAGE_TYPES.includes(file.type as AiRecipeDraftImageMimeType)) {
                messages.add(CLIPBOARD_IMAGE_UI_MESSAGES.unsupportedFormat);
                continue;
            }

            placeholders.push({ id: crypto.randomUUID(), file });
        }

        if (placeholders.length > 0) {
            this.images.update((items) => [
                ...items,
                ...placeholders.map(({ id }) => ({
                    id,
                    file: null,
                    previewUrl: null,
                    status: 'processing' as const,
                })),
            ]);
        }

        if (skippedOverLimit > 0) {
            messages.add(AI_DRAFT_IMAGES_UI_MESSAGES.limitReached);
        }

        const results = await Promise.all(
            placeholders.map(({ id, file }) => this.processImage(id, file)),
        );
        results
            .filter((message): message is string => message !== null)
            .forEach((message) => messages.add(message));
        this.imageMessages.set([...messages]);
    }

    private async processImage(id: string, file: File): Promise<string | null> {
        const compressed = await this.imageCompression.compressForAiDraft(file);
        const placeholder = this.images().find((item) => item.id === id);
        if (!placeholder) {
            return null;
        }

        if (compressed.size > AI_DRAFT_MAX_IMAGE_BYTES) {
            this.removeImageItem(id);
            return CLIPBOARD_IMAGE_UI_MESSAGES.fileTooLarge;
        }

        const previewUrl = URL.createObjectURL(compressed);
        this.images.update((items) =>
            items.map((item) =>
                item.id === id
                    ? { ...item, file: compressed, previewUrl, status: 'ready' as const }
                    : item,
            ),
        );
        return null;
    }

    removeImage(id: string): void {
        if (this.isLoading()) {
            return;
        }

        const index = this.images().findIndex((item) => item.id === id);
        if (index === -1) {
            return;
        }

        const nextItem = this.images()[index + 1] ?? this.images()[index - 1];
        this.removeImageItem(id);
        this.clearError();
        this.imageMessages.set([]);
        afterNextRender(
            () => {
                const selector = nextItem
                    ? `[data-remove-for="${nextItem.id}"]`
                    : '[data-add-images]';
                (document.querySelector(selector) as HTMLElement | null)?.focus();
            },
            { injector: this.injector },
        );
    }

    moveImage(index: number, direction: -1 | 1): void {
        const target = index + direction;
        if (
            this.isLoading() ||
            this.isProcessingImages() ||
            target < 0 ||
            target >= this.images().length
        ) {
            return;
        }

        const item = this.images()[index];
        this.images.update((items) => {
            const reordered = [...items];
            [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
            return reordered;
        });
        afterNextRender(
            () => {
                const directionName = direction === -1 ? 'left' : 'right';
                (
                    document.querySelector(
                        `[data-move-for="${item.id}"][data-dir="${directionName}"]`,
                    ) as HTMLElement | null
                )?.focus();
            },
            { injector: this.injector },
        );
    }

    private removeImageItem(id: string): void {
        const item = this.images().find((current) => current.id === id);
        if (item?.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
        this.images.update((items) => items.filter((current) => current.id !== id));
    }

    private clearAllImages(): void {
        this.images().forEach((item) => {
            if (item.previewUrl) {
                URL.revokeObjectURL(item.previewUrl);
            }
        });
        this.images.set([]);
        this.imageMessages.set([]);
    }

    /**
     * Clear error state
     */
    private clearError(): void {
        this.errorMessage.set(null);
        this.unprocessableReasons.set([]);
    }

    /**
     * Handle "Dalej" (Next) button click.
     * If input is empty, navigates to empty form.
     * If input is provided, calls AI API and navigates with draft.
     */
    async onNext(): Promise<void> {
        if (this.isLoading()) {
            return;
        }
        if (this.isVariantAssist() && (!this.variantCountKnown() || (this.variantCount() ?? 0) >= 10)) {
            if (this.variantCount() !== null && this.variantCount()! >= 10) {
                this.errorMessage.set('Osiągnięto maksymalną liczbę wariantów (10).');
            }
            return;
        }
        const currentSource = this.source();
        if (currentSource === 'variant_instruction' && !this.instructionIsValid()) {
            this.errorMessage.set(
                'Instrukcja musi mieć od 3 do 500 znaków i zawierać co najmniej jedną literę.',
            );
            return;
        }
        const hasText = !this.isVariantAssist() && this.trimmedText().length > 0;
        const hasImage = this.readyImages().length > 0;
        const hasInstruction = currentSource === 'variant_instruction' && this.instructionIsValid();

        if (!this.isVariantAssist() && this.isProcessingImages()) {
            return;
        }

        if (!hasText && !hasImage && !hasInstruction) {
            return;
        }

        if (
            hasImage &&
            this.readyImages().reduce((total, item) => total + item.file!.size, 0) >
                AI_DRAFT_MAX_TOTAL_IMAGES_BYTES
        ) {
            this.errorMessage.set(AI_DRAFT_IMAGES_UI_MESSAGES.totalTooLarge);
            return;
        }

        // Build request and call API
        try {
            this.isLoading.set(true);
            this.resetDragOver();
            this.clearError();

            const request = await this.buildRequest();
            const response = await this.aiDraftService.generateDraft(request);
            this.creditsService.refreshCredits();

            // Save draft and navigate to form
            const sourceRecipeId = Number(this.route.snapshot.paramMap.get('id'));
            const variantContext = this.isVariantAssist() && Number.isInteger(sourceRecipeId)
                ? {
                      sourceRecipeId,
                      familyName: null,
                      visibility: 'PRIVATE' as const,
                      source: currentSource,
                      instruction: currentSource === 'variant_instruction' ? this.instruction().trim() : undefined,
                  }
                : null;
            this.draftStateService.setDraft(response.draft, response.meta, variantContext);
            if (this.isVariantAssist()) {
                this.router.navigate(['/recipes', sourceRecipeId, 'edit']);
            } else {
                this.router.navigate(['/recipes/new']);
            }
        } catch (error) {
            this.handleError(error);
        } finally {
            this.isLoading.set(false);
        }
    }

    async onWebSearch(): Promise<void> {
        if (!this.canUseWebSearch() || this.isCreditsExhausted()) {
            return;
        }
        this.webSearchInstruction.set(this.text());
        if (!this.webSearchInstructionIsValid()) {
            this.errorMessage.set(WEB_SEARCH_INSTRUCTION_ERROR);
            return;
        }

        this.isLoading.set(true);
        this.clearError();
        try {
            const response = await this.aiDraftService.searchWebRecipe(this.trimmedWebSearchInstruction());
            this.creditsService.refreshCredits();
            this.applyWebSearchResponse(response);
        } catch (error) {
            this.errorMessage.set(
                error instanceof Error
                    ? error.message
                    : 'Nie udało się wyszukać przepisu. Spróbuj ponownie.',
            );
        } finally {
            this.isLoading.set(false);
        }
    }

    private applyWebSearchResponse(response: AiAdminWebRecipeSearchResponseDto): void {
        const sourceImage = response.source_image
            ? this.webSearchImageToFile(response.source_image)
            : null;
        const sourceImageWarning =
            response.source_image && !sourceImage
                ? 'Nie udało się dołączyć zdjęcia ze źródła.'
                : null;
        this.draftStateService.setDraft(response.draft, {
            confidence: response.meta.confidence,
            warnings: response.meta.warnings,
        }, null, {
            sourceUrl: response.meta.source_url,
            sourceImage,
            sourceImageWarning,
        });
        void this.router.navigate(['/recipes/new']);
    }

    private webSearchImageToFile(
        image: AiAdminWebRecipeSearchResponseDto['source_image'],
    ): File | null {
        if (!image || !['image/jpeg', 'image/png', 'image/webp'].includes(image.mime_type)) {
            return null;
        }
        try {
            const binary = atob(image.data_base64);
            const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
            if (bytes.byteLength > 10 * 1024 * 1024) {
                return null;
            }
            return new File([bytes], `web-search-source.${image.mime_type.split('/')[1]}`, {
                type: image.mime_type,
            });
        } catch {
            return null;
        }
    }

    /**
     * Build API request based on current source
     */
    private async buildRequest(): Promise<AiRecipeDraftRequestDto> {
        if (this.source() === 'variant_instruction') {
            const recipeId = Number(this.route.snapshot.paramMap?.get('id'));
            if (!Number.isInteger(recipeId) || !this.instructionIsValid()) {
                throw new Error(
                    'Instrukcja musi mieć od 3 do 500 znaków i zawierać co najmniej jedną literę.',
                );
            }
            return {
                source: 'variant_instruction',
                recipe_id: recipeId,
                instruction: this.instruction().trim(),
                output_format: 'pycha_recipe_draft_v1',
                language: 'pl',
            };
        }
        if (this.readyImages().length > 0) {
            const images = await Promise.all(
                this.readyImages().map(async (item) => ({
                    mime_type: item.file!.type as AiRecipeDraftImageMimeType,
                    data_base64: await this.fileToBase64(item.file!),
                })),
            );

            const request: AiRecipeDraftRequestDto = {
                source: 'image',
                images,
                ...(this.trimmedText() ? { text: this.trimmedText() } : {}),
                output_format: 'pycha_recipe_draft_v1',
                language: 'pl',
            };
            return request;
        }
        const url = this.isVariantAssist() ? this.urlValue() : this.standaloneUrl();
        if (url) {
            return {
                source: 'url',
                url,
                output_format: 'pycha_recipe_draft_v1',
                language: 'pl',
            };
        }
        return {
            source: 'text',
            text: this.trimmedText(),
            output_format: 'pycha_recipe_draft_v1',
            language: 'pl',
        };
    }

    /**
     * Convert file to base64 string (without data URL prefix)
     */
    private fileToBase64(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const dataUrl = reader.result as string;
                // Remove "data:image/...;base64," prefix
                const base64 = dataUrl.split(',')[1];
                resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * Handle API errors
     */
    private handleError(error: unknown): void {
        if (error instanceof AiCreditsExhaustedApiError) {
            const details = error.response.details;
            const dialogData: AiCreditsExhaustedDialogData = {
                creditType: details.credit_type,
                limitType: details.limit_type === 'monthly' ? 'monthly' : 'lifetime',
                nextResetAt: details.next_reset_at ? new Date(details.next_reset_at) : null,
            };

            this.dialog.open(AiCreditsExhaustedDialogComponent, {
                data: dialogData,
                width: '480px',
                maxWidth: 'calc(100vw - 32px)',
                panelClass: 'mobile-fullscreen-dialog',
            });
            this.creditsService.refreshCredits();
        } else if (error instanceof AiDraftValidationError) {
            // 422 - content is not a valid recipe
            this.errorMessage.set(error.message);
            this.unprocessableReasons.set(error.reasons);
        } else if (error instanceof Error) {
            this.errorMessage.set(error.message);
        } else {
            this.errorMessage.set('Wystąpił nieoczekiwany błąd. Spróbuj ponownie.');
        }
    }

    /**
     * Handle "Wróć" (Back) button click
     */
    onBack(): void {
        if (this.isVariantAssist()) {
            this.router.navigate(['/recipes', this.route.snapshot.paramMap.get('id'), 'edit']);
            return;
        }
        this.location.back();
    }

    onEmptyForm(): void {
        if (this.isLoading()) {
            return;
        }
        this.draftStateService.clearDraft();
        this.clearAllImages();
        this.text.set('');
        this.webSearchInstruction.set('');
        this.clearError();
        void this.router.navigate(['/recipes/new']);
    }

    onUpgrade(): void {
        void this.router.navigate(['/pricing']);
    }

    /**
     * Focus image paste area (for accessibility)
     */
    focusImageArea(): void {
        this.imagePasteArea?.nativeElement?.focus();
    }
}
