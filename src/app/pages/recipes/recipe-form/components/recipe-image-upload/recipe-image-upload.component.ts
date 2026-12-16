import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    EventEmitter,
    Input,
    Output,
    signal,
    inject,
    effect,
    OnInit,
    OnChanges,
    computed,
    input,
    ViewChild,
    SimpleChanges,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RecipesService } from '../../../services/recipes.service';
import { RecipeImageOrigin, UploadRecipeImageResponseDto } from '../../../../../../../shared/contracts/types';
import { SupabaseService } from '../../../../../core/services/supabase.service';
import { ClipboardImageService } from '../../../../../shared/services/clipboard-image.service';
import { CLIPBOARD_IMAGE_UI_MESSAGES } from '../../../../../shared/services/clipboard-image.messages';
import { CLIPBOARD_IMAGE_MAX_BYTES } from '../../../../../shared/services/clipboard-image.types';
import { CameraCaptureButtonComponent } from '../../../../../shared/components/camera-capture-button/camera-capture-button.component';
import {
    ImageCompressionError,
    ImageCompressionService,
} from '../../../../../shared/services/image-compression.service';
import { RecipeImageAiLabelComponent } from '../../../../../shared/components/recipe-image-ai-label/recipe-image-ai-label.component';

/**
 * UI state for the image upload component
 */
export type RecipeImageUploadUiState = 'idle' | 'dragover' | 'uploading' | 'success' | 'error';

/**
 * Events emitted by the image upload component
 */
export type RecipeImageEvent =
    | { type: 'pendingFileChanged'; file: File | null; origin?: RecipeImageOrigin; source?: 'manual' | 'generator' }
    | { type: 'uploaded'; imagePath: string; imageUrl?: string; imageOrigin?: RecipeImageOrigin | null; imageOriginLocked?: boolean }
    | { type: 'deleted' }
    | { type: 'originChanged'; origin: RecipeImageOrigin }
    | { type: 'uploadingChanged'; uploading: boolean };

/**
 * Snapshot for undo functionality
 */
export interface RecipeImageUndoSnapshot {
    kind: 'none' | 'existing';
    previousUrl: string | null;
    previousFile: File | null;
    previousOrigin?: RecipeImageOrigin | null;
    previousLocked?: boolean;
}

@Component({
    selector: 'pych-recipe-image-upload',
    standalone: true,
    imports: [
        MatButtonModule,
        MatIconModule,
        MatProgressSpinnerModule,
        MatSnackBarModule,
        MatTooltipModule,
        CameraCaptureButtonComponent,
        RecipeImageAiLabelComponent,
    ],
    templateUrl: './recipe-image-upload.component.html',
    styleUrl: './recipe-image-upload.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeImageUploadComponent implements OnInit, OnChanges {
    private readonly recipesService = inject(RecipesService);
    private readonly snackBar = inject(MatSnackBar);
    private readonly supabase = inject(SupabaseService);
    private readonly clipboardImageService = inject(ClipboardImageService);
    private readonly imageCompression = inject(ImageCompressionService);

    /** Recipe ID - when null, component is in "pending" mode (create mode) */
    @Input() recipeId: number | null = null;

    /** Current image URL to display (can be storage path or full URL) - signal input for reactivity */
    readonly currentImageUrl = input<string | null>(null);
    readonly imageOrigin = input<RecipeImageOrigin | null>(null);
    readonly imageOriginLocked = input(false);

    /** Disable all interactions */
    @Input() disabled = false;
    @Input() pendingFile: File | null = null;

    /** Emits image-related events */
    @Output() imageEvent = new EventEmitter<RecipeImageEvent>();

    @ViewChild('fileInput') private fileInputRef?: ElementRef<HTMLInputElement>;

    /** Current UI state */
    readonly uiState = signal<RecipeImageUploadUiState>('idle');

    /** Preview URL for local file */
    readonly previewUrl = signal<string | null>(null);

    /** File name for display */
    readonly fileName = signal<string | null>(null);

    /** Error message */
    readonly error = signal<string | null>(null);

    /** Undo snapshot for the undo feature */
    private undoSnapshot: RecipeImageUndoSnapshot | null = null;
    readonly selectedOrigin = signal<RecipeImageOrigin | null>(null);
    private pendingUploadFile: File | null = null;
    private pendingUploadSource: 'manual' | 'generator' = 'manual';
    readonly originOptions: readonly { value: RecipeImageOrigin; label: string; description: string }[] = [
        { value: 'photography', label: 'Moja fotografia', description: 'Zdjęcie wykonane lub standardowo obrobione przeze mnie.' },
        { value: 'significant_modification', label: 'Zdjęcie istotnie zmienione przez AI', description: 'Fotografia istotnie zmieniona przy użyciu AI.' },
        { value: 'full_visualization', label: 'Obraz wygenerowany przez AI', description: 'Obraz w całości wygenerowany przy użyciu AI.' },
    ];

    private readonly acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    private readonly maxSizeBytes = CLIPBOARD_IMAGE_MAX_BYTES;

    /** Clipboard API (`navigator.clipboard.read`) — ustawiane w ngOnInit */
    clipboardSupported = false;

    readonly clipboardUnsupportedTooltip = CLIPBOARD_IMAGE_UI_MESSAGES.clipboardUnsupportedTooltip;

    constructor() {
        // Update UI state based on conditions (but don't override uploading/dragover states)
        effect(() => {
            const currentState = this.uiState();

            // Don't override uploading or dragover states
            if (currentState === 'uploading' || currentState === 'dragover') {
                return;
            }

            if (this.error()) {
                this.uiState.set('error');
            } else if (this.previewUrl() || this.fullCurrentImageUrl()) {
                this.uiState.set('success');
            } else {
                this.uiState.set('idle');
            }
        });
    }

    ngOnInit(): void {
        this.clipboardSupported = this.clipboardImageService.isClipboardReadSupported();
        // Emit initial uploading state
        this.imageEvent.emit({ type: 'uploadingChanged', uploading: false });
    }

    ngOnChanges(changes: SimpleChanges): void {
        const pending = changes['pendingFile']?.currentValue as File | null | undefined;
        if (pending && pending !== changes['pendingFile']?.previousValue) {
            void this.processFile(pending);
        }
    }

    onOriginSelected(origin: RecipeImageOrigin): void {
        if (this.imageOriginLocked() || this.isUploading) return;
        this.selectedOrigin.set(origin);
        if (this.pendingUploadFile) {
            const file = this.pendingUploadFile;
            this.pendingUploadFile = null;
            if (this.recipeId) {
                this.uploadImage(file, origin, this.pendingUploadSource);
            } else {
                this.imageEvent.emit({ type: 'pendingFileChanged', file, origin, source: this.pendingUploadSource });
            }
        } else {
            this.imageEvent.emit({ type: 'originChanged', origin });
        }
    }

    /**
     * Wkleja obraz ze schowka przez Clipboard API (PS-92).
     */
    async onPasteFromClipboardClick(event: MouseEvent): Promise<void> {
        event.stopPropagation();

        if (this.disabled || this.isUploading || !this.clipboardSupported) {
            return;
        }

        this.error.set(null);

        try {
            const file = await this.clipboardImageService.readImageFile();
            this.pendingUploadSource = 'manual';
            await this.processFile(file);
        } catch (err) {
            this.error.set(this.clipboardImageService.messageForError(err));
        }
    }

    /**
     * Handles file selection from input
     */
    async onFileSelected(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];

        if (!file) {
            return;
        }

        this.pendingUploadSource = 'manual';
        await this.processFile(file);
        input.value = ''; // Reset input
    }

    /**
     * Plik z aparatu (PS-93) — ta sama ścieżka co wybór pliku / schowek.
     */
    async onCameraFileSelected(file: File): Promise<void> {
        if (this.disabled || this.isUploading) {
            return;
        }

        this.error.set(null);
        this.pendingUploadSource = 'manual';
        await this.processFile(file);
    }

    /**
     * Klik w drop zone — tylko wybór pliku z dysku (bez capture). Akcje w .upload-actions są poza strefą.
     */
    onDropZoneClick(event: MouseEvent): void {
        if (this.disabled || this.isUploading) {
            return;
        }

        const target = event.target;
        if (target instanceof Element && target.closest('.upload-actions')) {
            return;
        }

        this.openGalleryFilePicker();
    }

    openGalleryFilePicker(): void {
        if (this.disabled || this.isUploading) {
            return;
        }

        this.fileInputRef?.nativeElement.click();
    }

    /**
     * Handles paste event
     */
    onPaste(event: ClipboardEvent): void {
        if (this.disabled) {
            return;
        }

        event.preventDefault();

        const items = event.clipboardData?.items;
        if (!items) {
            this.error.set(CLIPBOARD_IMAGE_UI_MESSAGES.noImage);
            return;
        }

        let imageFile: File | null = null;
        let sawUnsupportedImage = false;

        for (const item of Array.from(items)) {
            if (!item.type.startsWith('image/')) {
                continue;
            }

            if (!this.acceptedTypes.includes(item.type)) {
                sawUnsupportedImage = true;
                continue;
            }

            const blob = item.getAsFile();
            if (blob) {
                imageFile = blob;
                break;
            }
        }

        if (!imageFile) {
            this.error.set(
                sawUnsupportedImage
                    ? CLIPBOARD_IMAGE_UI_MESSAGES.unsupportedFormat
                    : CLIPBOARD_IMAGE_UI_MESSAGES.noImage,
            );
            return;
        }

        this.pendingUploadSource = 'manual';
        void this.processFile(imageFile);
    }

    /**
     * Handles drag over event
     */
    onDragOver(event: DragEvent): void {
        if (this.disabled) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        this.uiState.set('dragover');
    }

    /**
     * Handles drag leave event
     */
    onDragLeave(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();

        // Check if we're really leaving the drop zone
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const x = event.clientX;
        const y = event.clientY;

        if (x <= rect.left || x >= rect.right || y <= rect.top || y >= rect.bottom) {
            if (this.previewUrl() || this.fullCurrentImageUrl()) {
                this.uiState.set('success');
            } else {
                this.uiState.set('idle');
            }
        }
    }

    /**
     * Handles drop event
     */
    onDrop(event: DragEvent): void {
        if (this.disabled) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) {
            this.error.set('Upuść plik obrazu z dysku');
            this.uiState.set('error');
            return;
        }

        const file = files[0];
        this.pendingUploadSource = 'manual';
        void this.processFile(file);
    }

    /**
     * Processes and validates a file
     */
    private async processFile(file: File): Promise<void> {
        this.error.set(null);

        // Validate file type
        if (!this.acceptedTypes.includes(file.type)) {
            this.error.set(CLIPBOARD_IMAGE_UI_MESSAGES.unsupportedFormat);
            return;
        }

        try {
            file = await this.imageCompression.compressToMaxSize(file);
        } catch (err) {
            this.error.set(
                err instanceof ImageCompressionError
                    ? err.message
                    : CLIPBOARD_IMAGE_UI_MESSAGES.compressionFailed,
            );
            return;
        }

        // Validate file size
        if (file.size > this.maxSizeBytes) {
            this.error.set(CLIPBOARD_IMAGE_UI_MESSAGES.fileTooLarge);
            return;
        }

        // Create preview
        const reader = new FileReader();
        reader.onload = () => {
            this.previewUrl.set(reader.result as string);
            this.fileName.set(file.name);
        };
        reader.readAsDataURL(file);

        // Handle based on mode
        if (this.recipeId) {
            if (this.pendingUploadSource === 'generator') {
                this.uploadImage(file, 'full_visualization', 'generator');
            } else {
                this.pendingUploadFile = file;
                this.selectedOrigin.set(null);
                this.imageEvent.emit({ type: 'pendingFileChanged', file });
            }
        } else {
            // Create mode - emit pending file
            this.pendingUploadFile = file;
            this.pendingUploadSource = 'manual';
            this.selectedOrigin.set(null);
            this.imageEvent.emit({ type: 'pendingFileChanged', file });
        }
    }

    /**
     * Uploads image to the server (edit mode only)
     */
    private uploadImage(file: File, origin: RecipeImageOrigin, source: 'manual' | 'generator' = 'manual'): void {
        if (!this.recipeId) {
            return;
        }

        // Create undo snapshot before upload
        this.createUndoSnapshot();

        this.uiState.set('uploading');
        this.imageEvent.emit({ type: 'uploadingChanged', uploading: true });

        this.recipesService.uploadRecipeImage(this.recipeId, file, { origin, source }).subscribe({
            next: (response: UploadRecipeImageResponseDto) => {
                this.uiState.set('success');
                this.imageEvent.emit({ type: 'uploadingChanged', uploading: false });
                this.imageEvent.emit({
                    type: 'uploaded',
                    imagePath: response.image_path,
                    imageUrl: response.image_url,
                    imageOrigin: response.image_origin,
                    imageOriginLocked: response.image_origin_locked,
                });

                // Show undo snackbar
                this.showUndoSnackbar('Zmieniono zdjęcie');
            },
            error: (err) => {
                this.error.set(err.message || 'Nie udało się przesłać zdjęcia');
                this.uiState.set('error');
                this.imageEvent.emit({ type: 'uploadingChanged', uploading: false });

                // Restore preview to previous state
                this.previewUrl.set(null);
                this.fileName.set(null);
            },
        });
    }

    /**
     * Removes/deletes the current image
     */
    removeImage(): void {
        if (this.disabled) {
            return;
        }

        if (this.recipeId && this.fullCurrentImageUrl()) {
            // Edit mode - delete from server
            this.deleteImage();
        } else {
            // Create mode - just clear pending file
            this.previewUrl.set(null);
            this.fileName.set(null);
            this.error.set(null);
            this.selectedOrigin.set(null);
            this.imageEvent.emit({ type: 'pendingFileChanged', file: null });
        }
    }

    /**
     * Deletes image from the server (edit mode only)
     */
    private deleteImage(): void {
        if (!this.recipeId) {
            return;
        }

        // Create undo snapshot before delete
        this.createUndoSnapshot();

        this.uiState.set('uploading');
        this.imageEvent.emit({ type: 'uploadingChanged', uploading: true });

        this.recipesService.deleteRecipeImage(this.recipeId).subscribe({
            next: () => {
                this.previewUrl.set(null);
                this.fileName.set(null);
                this.error.set(null);
                this.uiState.set('idle');
                this.imageEvent.emit({ type: 'uploadingChanged', uploading: false });
                this.imageEvent.emit({ type: 'deleted' });

                // Show undo snackbar
                this.showUndoSnackbar('Usunięto zdjęcie');
            },
            error: (err) => {
                this.error.set(err.message || 'Nie udało się usunąć zdjęcia');
                this.uiState.set('error');
                this.imageEvent.emit({ type: 'uploadingChanged', uploading: false });
            },
        });
    }

    /**
     * Creates a snapshot for undo functionality
     */
    private async createUndoSnapshot(): Promise<void> {
        // Use full URL for fetching (not storage path)
        const currentUrl = this.fullCurrentImageUrl();

        if (!currentUrl) {
            this.undoSnapshot = {
                kind: 'none',
                previousUrl: null,
                previousFile: null,
            };
            return;
        }

        try {
            // Try to fetch and convert current image to File for undo
            const response = await fetch(currentUrl);
            const blob = await response.blob();
            const file = new File([blob], 'previous.webp', { type: blob.type });

            this.undoSnapshot = {
                kind: 'existing',
                previousUrl: currentUrl,
                previousFile: file,
            };
        } catch {
            // If fetching fails, still save snapshot without file
            this.undoSnapshot = {
                kind: 'existing',
                previousUrl: currentUrl,
                previousFile: null,
            };
        }
    }

    /**
     * Shows snackbar with undo action
     */
    private showUndoSnackbar(message: string): void {
        const snackBarRef = this.snackBar.open(message, 'Cofnij', {
            duration: 5000,
        });

        snackBarRef.onAction().subscribe(() => {
            this.performUndo();
        });
    }

    /**
     * Performs undo action
     */
    private performUndo(): void {
        if (!this.undoSnapshot || !this.recipeId) {
            return;
        }

        if (this.undoSnapshot.kind === 'none') {
            this.recipesService.restoreRecipeImage(this.recipeId).subscribe({
                next: (response) => {
                    this.imageEvent.emit({ type: 'uploaded', imagePath: response.image_path ?? '', imageUrl: response.image_url, imageOrigin: response.image_origin, imageOriginLocked: response.image_origin_locked });
                    this.snackBar.open('Przywrócono poprzednie zdjęcie', undefined, { duration: 3000 });
                },
                error: () => this.snackBar.open('Nie można już cofnąć tej operacji', undefined, { duration: 3000 }),
            });
        } else {
            this.recipesService.restoreRecipeImage(this.recipeId).subscribe({
                next: (response) => {
                    this.imageEvent.emit({ type: 'uploaded', imagePath: response.image_path ?? '', imageUrl: response.image_url, imageOrigin: response.image_origin, imageOriginLocked: response.image_origin_locked });
                    this.snackBar.open('Przywrócono poprzednie zdjęcie', undefined, { duration: 3000 });
                },
                error: () => this.snackBar.open('Nie można już cofnąć tej operacji', undefined, { duration: 3000 }),
            });
        }

        this.undoSnapshot = null;
    }

    /**
     * Computed: full public URL for currentImageUrl
     * Converts storage path to public URL if needed
     */
    private readonly fullCurrentImageUrl = computed(() => {
        const url = this.currentImageUrl(); // Signal input - call as function

        if (!url) {
            return null;
        }

        // If already a full URL, return as is
        if (url.startsWith('http://') || url.startsWith('https://')) {
            return url;
        }

        // Otherwise, construct public URL from storage path
        const { data } = this.supabase.storage
            .from('recipe-images')
            .getPublicUrl(url);

        return data?.publicUrl || null;
    });

    /** Get display URL (preview or current with proper URL conversion) */
    get displayImageUrl(): string | null {
        return this.previewUrl() || this.fullCurrentImageUrl();
    }

    /** Check if component has an image */
    get hasImage(): boolean {
        return !!(this.previewUrl() || this.fullCurrentImageUrl());
    }

    /** Check if component is in uploading state */
    get isUploading(): boolean {
        return this.uiState() === 'uploading';
    }

    /** Check if component is in dragover state */
    get isDragover(): boolean {
        return this.uiState() === 'dragover';
    }

    /** Przycisk schowka — disabled gdy brak API, upload lub formularz zablokowany */
    get isClipboardPasteDisabled(): boolean {
        return this.disabled || this.isUploading || !this.clipboardSupported;
    }

    /**
     * Apply an external file (e.g., from AI image generation).
     * Uses the same processing and upload flow as paste/drop.
     *
     * @param file The file to apply (must pass validation)
     */
    public applyExternalFile(file: File): void {
        if (this.disabled) {
            return;
        }

        this.pendingUploadSource = 'generator';
        this.selectedOrigin.set('full_visualization');
        void this.processFile(file);
    }
}
