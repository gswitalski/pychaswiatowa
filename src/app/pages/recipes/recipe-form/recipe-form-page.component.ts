import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    inject,
    signal,
    computed,
    ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import {
    FormBuilder,
    FormGroup,
    FormArray,
    FormControl,
    ReactiveFormsModule,
    Validators,
    AbstractControl,
    ValidationErrors,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import {
    ConfirmDialogComponent,
    ConfirmDialogData,
    ConfirmDialogResult,
} from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AiCreditsIndicatorComponent } from '../../../shared/components/ai-credits-indicator/ai-credits-indicator.component';
import {
    AiCreditsExhaustedDialogComponent,
    AiCreditsExhaustedDialogData,
} from '../../../shared/components/ai-credits-exhausted-dialog/ai-credits-exhausted-dialog.component';
import { RecipeBasicInfoFormComponent } from './components/recipe-basic-info-form/recipe-basic-info-form.component';
import {
    RecipeImageUploadComponent,
    RecipeImageEvent,
} from './components/recipe-image-upload/recipe-image-upload.component';
import { RecipeCategorizationFormComponent } from './components/recipe-categorization-form/recipe-categorization-form.component';
import { RecipeVariantsSectionComponent } from './components/recipe-variants-section/recipe-variants-section.component';
import { EditableListComponent } from '../../../shared/components/editable-list/editable-list.component';
import {
    AiRecipeImagePreviewDialogComponent,
    AiRecipeImageDialogData,
    AiRecipeImageDialogResult,
} from './components/ai-recipe-image-preview-dialog/ai-recipe-image-preview-dialog.component';

import { CategoriesService } from '../../../core/services/categories.service';
import { AuthService } from '../../../core/services/auth.service';
import { AiCreditsService } from '../../../core/services/ai-credits.service';
import { AiCreditsExhaustedApiError } from '../../../core/models/ai-credits.model';
import { RecipesService } from '../services/recipes.service';
import { MeApiService } from '../../../core/services/me-api.service';
import { of, switchMap } from 'rxjs';
import {
    RecipeDraftStateService,
    RecipeEditorialCorrectionContext,
    RecipeVariantDraftContext,
    RecipeWebSearchDraftContext,
} from '../services/recipe-draft-state.service';
import { SlugService } from '../../../shared/services/slug.service';
import { ImageCompressionService } from '../../../shared/services/image-compression.service';
import {
    AiRecipeImageService,
    AiImageValidationError,
    AiImageRateLimitError,
    AiImagePremiumRequiredError,
} from '../services/ai-recipe-image.service';
import {
    RecipeDetailDto,
    CreateRecipeCommand,
    UpdateRecipeCommand,
    RecipeVisibility,
    AiRecipeDraftDto,
    AiRecipeDraftMetaDto,
    CategoryDto,
    AiRecipeImageRequestDto,
    AiRecipeImageContentItem,
    RecipeDietType,
    RecipeCuisine,
    RecipeDifficulty,
    AiRecipeDraftImageMimeType,
    AiRecipeDraftSource,
    RecipeVariantSummaryDto,
    RecipeImageOrigin,
} from '../../../../../shared/contracts/types';
import { formatUnreadableImagesMessage } from './draft-image-warnings.messages';
import { RecipeTextAiLabelComponent } from '../../../shared/components/recipe-text-ai-label/recipe-text-ai-label.component';
import { RecipeDietWarningComponent } from '../../../shared/components/recipe-diet-warning/recipe-diet-warning.component';
import { shouldShowRecipeDietWarning } from '../../../shared/services/recipe-diet-warning';

export interface RecipeFormViewModel {
    name: FormControl<string>;
    variantName: FormControl<string>;
    description: FormControl<string>;
    categoryId: FormControl<number | null>;
    visibility: FormControl<RecipeVisibility>;
    tags: FormArray<FormControl<string>>;
    ingredients: FormArray<FormControl<string>>;
    steps: FormArray<FormControl<string>>;
    tips: FormArray<FormControl<string>>;
    servings: FormControl<number | null>;
    isTermorobot: FormControl<boolean>;
    isGrill: FormControl<boolean>;
    isAirFryer: FormControl<boolean>;
    prepTimeMinutes: FormControl<number | null>;
    totalTimeMinutes: FormControl<number | null>;
    dietType: FormControl<RecipeDietType | null>;
    cuisine: FormControl<RecipeCuisine | null>;
    difficulty: FormControl<RecipeDifficulty | null>;
}

export function mapLinesToAiRecipeImageContentItems(lines: string[]): AiRecipeImageContentItem[] {
    return lines.map((line) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('#')) {
            return { type: 'header', content: trimmed.replace(/^#+\s*/, '') };
        }

        return { type: 'item', content: trimmed };
    });
}

@Component({
    selector: 'pych-recipe-form-page',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatCardModule,
        MatButtonModule,
        MatProgressSpinnerModule,
        MatIconModule,
        MatTooltipModule,
        PageHeaderComponent,
        AiCreditsIndicatorComponent,
        RecipeBasicInfoFormComponent,
        RecipeImageUploadComponent,
        RecipeCategorizationFormComponent,
        EditableListComponent,
        RecipeVariantsSectionComponent,
        RecipeTextAiLabelComponent,
        RecipeDietWarningComponent,
    ],
    templateUrl: './recipe-form-page.component.html',
    styleUrl: './recipe-form-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeFormPageComponent implements OnInit {
    private static readonly AI_PROMPT_HINT_MAX_LENGTH = 400;

    private readonly fb = inject(FormBuilder);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly dialog = inject(MatDialog);
    private readonly snackBar = inject(MatSnackBar);
    private readonly categoriesService = inject(CategoriesService);
    private readonly authService = inject(AuthService);
    private readonly recipesService = inject(RecipesService);
    private readonly meApi = inject(MeApiService);
    private readonly draftStateService = inject(RecipeDraftStateService);
    private readonly aiRecipeImageService = inject(AiRecipeImageService);
    private readonly creditsService = inject(AiCreditsService);
    private readonly slugService = inject(SlugService);
    private readonly imageCompression = inject(ImageCompressionService);
    private readonly destroyRef = inject(DestroyRef);

    /** Reference to RecipeImageUploadComponent for applying AI-generated images */
    @ViewChild(RecipeImageUploadComponent)
    private imageUploadComponent!: RecipeImageUploadComponent;

    /** Signal indicating edit mode vs create mode */
    readonly isEditMode = signal<boolean>(false);

    /** Flag indicating if form was prefilled from AI draft */
    readonly isPrefilledFromDraft = signal<boolean>(false);
    readonly draftImageWarnings = signal<number[]>([]);
    readonly draftImageWarningMessage = computed(() =>
        formatUnreadableImagesMessage(this.draftImageWarnings()),
    );
    readonly webSearchContext = signal<RecipeWebSearchDraftContext | null>(null);
    readonly sourceNote = computed(() => {
        const url = this.webSearchContext()?.sourceUrl;
        return url ? `Źródło: ${url}` : null;
    });

    /** Pending draft to apply after categories are loaded */
    private pendingDraft: AiRecipeDraftDto | null = null;

    /** Recipe ID when in edit mode */
    readonly recipeId = signal<number | null>(null);

    /** Loading state for fetching recipe data */
    readonly loading = signal<boolean>(false);

    /** Saving state for form submission */
    readonly saving = signal<boolean>(false);

    /** Image uploading state (for blocking save button) */
    readonly imageUploading = signal<boolean>(false);

    /** AI image generation in progress */
    readonly aiGenerating = signal<boolean>(false);

    /** Error message */
    readonly error = signal<string | null>(null);

    readonly recipeVariantsEnabled = signal(false);
    readonly activeVariantCount = signal(1);
    private readonly savedVariantName = signal<string>('');
    /** Wartość pola „Wariant” — live sync z listą wariantów na dole. */
    readonly liveVariantName = signal<string>('');
    private readonly variantDraftContext = signal<RecipeVariantDraftContext | null>(null);
    private readonly draftChangesSummary = signal<string[]>([]);
    private readonly draftChangesSummaryDismissed = signal(false);
    readonly visibleDraftChangesSummary = computed(() => {
        if (this.draftChangesSummaryDismissed()) {
            return [];
        }
        return this.draftChangesSummary();
    });
    private readonly loadedVariants = signal<RecipeVariantSummaryDto[]>([]);
    readonly isVariantReview = computed(() => this.variantDraftContext() !== null);
    readonly variantReviewHasAiText = computed(
        () => this.isVariantReview() && this.variantDraftContext()?.source === 'variant_instruction',
    );
    readonly variantReviewDietWarning = computed(() =>
        shouldShowRecipeDietWarning(
            this.liveVariantName(),
            this.variantDraftContext()?.instruction,
        ),
    );

    readonly showVariantNameField = computed(
        () => this.recipeVariantsEnabled() &&
            (this.isEditMode() || this.isVariantReview()),
    );

    readonly multiVariantVisibilityHint = computed(() => this.recipeVariantsEnabled());

    /** Categories from service */
    readonly categories = this.categoriesService.categories;

    /** Current image URL (for edit mode) */
    readonly currentImageUrl = signal<string | null>(null);

    /** Current image storage path (for AI reference image) */
    readonly currentImagePath = signal<string | null>(null);
    readonly currentImageOrigin = signal<RecipeImageOrigin | null>(null);
    readonly currentImageOriginLocked = signal(false);

    /** Pending image file (for create mode) */
    readonly pendingImageFile = signal<File | null>(null);
    readonly pendingImageOrigin = signal<RecipeImageOrigin | null>(null);
    readonly pendingImageSource = signal<'manual' | 'generator'>('manual');

    /** Page title computed based on mode */
    readonly pageTitle = computed(() =>
        this.isVariantReview()
            ? 'Przegląd wariantu przepisu'
            : this.isEditMode()
              ? 'Edytuj przepis'
              : 'Nowy przepis',
    );

    /** Signal: track form validity manually */
    private readonly formValid = signal<boolean>(false);

    /** Computed: should save button be disabled */
    readonly isSaveDisabled = computed(() => {
        const formInvalid = !this.formValid();
        const saving = this.saving();
        const imageUploading = this.imageUploading();
        const aiGenerating = this.aiGenerating();

        return formInvalid || saving || imageUploading || aiGenerating;
    });

    /** Computed: is AI image button visible */
    readonly isAiImageButtonVisible = computed(() => {
        return this.authService.isAuthenticated();
    });

    /** Computed: premium feature lock for basic users */
    readonly isAiPremiumFeatureLocked = computed(() => {
        const role = this.authService.appRole();
        return role === 'user';
    });

    readonly isImageCreditsExhausted = computed(() => this.creditsService.isExhausted('image'));

    /** Computed: is AI image button disabled */
    readonly isAiImageButtonDisabled = computed(() => {
        if (this.isImageCreditsExhausted()) {
            return true;
        }

        // Disabled during saving, image uploading, or AI generation
        return this.saving() || this.imageUploading() || this.aiGenerating();
    });

    /** Computed: has reference image for AI generation */
    readonly hasAiReferenceImage = computed(() =>
        this.isEditMode() ? !!this.currentImagePath() : !!this.pendingImageFile(),
    );

    /** Computed: tooltip for AI image button */
    readonly aiImageTooltip = computed(() => {
        if (this.isImageCreditsExhausted()) {
            return 'Brak kredytów AI — przejdź na Premium';
        }

        return this.hasAiReferenceImage() ? 'Generuj z referencją zdjęcia' : 'Generuj z przepisu';
    });

    /** Main form group */
    form!: FormGroup<RecipeFormViewModel>;

    /** Quick access to ingredients FormArray */
    get ingredientsArray(): FormArray<FormControl<string>> {
        return this.form.controls.ingredients;
    }

    /** Quick access to steps FormArray */
    get stepsArray(): FormArray<FormControl<string>> {
        return this.form.controls.steps;
    }

    /** Quick access to tips FormArray */
    get tipsArray(): FormArray<FormControl<string>> {
        return this.form.controls.tips;
    }

    /** Quick access to tags FormArray */
    get tagsArray(): FormArray<FormControl<string>> {
        return this.form.controls.tags;
    }

    /** Quick access to servings FormControl */
    get servingsControl(): FormControl<number | null> {
        return this.form.controls.servings;
    }

    /** Quick access to isTermorobot FormControl */
    get isTermorobotControl(): FormControl<boolean> {
        return this.form.controls.isTermorobot;
    }

    /** Quick access to isGrill FormControl */
    get isGrillControl(): FormControl<boolean> {
        return this.form.controls.isGrill;
    }

    /** Quick access to isAirFryer FormControl */
    get isAirFryerControl(): FormControl<boolean> {
        return this.form.controls.isAirFryer;
    }

    /** Quick access to prepTimeMinutes FormControl */
    get prepTimeMinutesControl(): FormControl<number | null> {
        return this.form.controls.prepTimeMinutes;
    }

    /** Quick access to totalTimeMinutes FormControl */
    get totalTimeMinutesControl(): FormControl<number | null> {
        return this.form.controls.totalTimeMinutes;
    }

    /** Quick access to dietType FormControl */
    get dietTypeControl(): FormControl<RecipeDietType | null> {
        return this.form.controls.dietType;
    }

    /** Quick access to cuisine FormControl */
    get cuisineControl(): FormControl<RecipeCuisine | null> {
        return this.form.controls.cuisine;
    }

    /** Quick access to difficulty FormControl */
    get difficultyControl(): FormControl<RecipeDifficulty | null> {
        return this.form.controls.difficulty;
    }

    ngOnInit(): void {
        this.initForm();
        this.loadCategories();
        this.bindEditRoute();
        this.meApi.getMe().subscribe({
            next: (me) => this.recipeVariantsEnabled.set(me.features.recipe_variants.enabled),
        });

        this.form.controls.variantName.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((value) => this.liveVariantName.set(value));

        // In create mode, check for AI draft to prefill
        if (!this.isEditMode()) {
            this.checkAndApplyDraft();
        }

        // Subscribe to form status changes to update formValid signal
        this.form.statusChanges.subscribe(() => {
            this.formValid.set(this.form.valid);
        });

        // Set initial form validity
        this.formValid.set(this.form.valid);
    }

    private initForm(): void {
        this.form = this.fb.group<RecipeFormViewModel>(
            {
                name: this.fb.control('', {
                    nonNullable: true,
                    validators: [Validators.required, Validators.maxLength(150)],
                }),
                variantName: this.fb.control('', {
                    nonNullable: true,
                    validators: [Validators.maxLength(150)],
                }),
                description: this.fb.control('', { nonNullable: true }),
                categoryId: this.fb.control<number | null>(null),
                visibility: this.fb.control<RecipeVisibility>('PRIVATE', {
                    nonNullable: true,
                    validators: [Validators.required],
                }),
                tags: this.fb.array<FormControl<string>>([]),
                ingredients: this.fb.array<FormControl<string>>([], {
                    validators: [Validators.required, this.minArrayLength(1)],
                }),
                steps: this.fb.array<FormControl<string>>([], {
                    validators: [Validators.required, this.minArrayLength(1)],
                }),
                tips: this.fb.array<FormControl<string>>([]),
                servings: this.fb.control<number | null>(null, {
                    validators: [Validators.min(1), Validators.max(99), this.integerValidator()],
                }),
                isTermorobot: this.fb.control<boolean>(false, { nonNullable: true }),
                isGrill: this.fb.control<boolean>(false, { nonNullable: true }),
                isAirFryer: this.fb.control<boolean>(false, { nonNullable: true }),
                prepTimeMinutes: this.fb.control<number | null>(null, {
                    validators: [Validators.min(0), Validators.max(999), this.integerValidator()],
                }),
                totalTimeMinutes: this.fb.control<number | null>(null, {
                    validators: [Validators.min(0), Validators.max(999), this.integerValidator()],
                }),
                dietType: this.fb.control<RecipeDietType | null>(null),
                cuisine: this.fb.control<RecipeCuisine | null>(null),
                difficulty: this.fb.control<RecipeDifficulty | null>(null),
            },
            {
                validators: [this.timeRelationValidator()],
            },
        );
    }

    private loadCategories(): void {
        this.categoriesService.loadCategories().subscribe({
            next: () => {
                // If there's a pending draft waiting for categories, apply it now
                if (this.pendingDraft) {
                    this.applyDraftCategoryMapping(this.pendingDraft);
                    this.pendingDraft = null;
                }
            },
        });
    }

    private bindEditRoute(): void {
        this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const idParam = params.get('id');
            if (!idParam) {
                return;
            }
            const id = parseInt(idParam, 10);
            if (isNaN(id)) {
                return;
            }
            const previousId = this.recipeId();
            this.isEditMode.set(true);
            this.recipeId.set(id);
            if (previousId !== id) {
                this.loadRecipe(id);
            }
        });
    }

    onEditVariantRequest(variant: RecipeVariantSummaryDto): void {
        const targetId = variant.recipe_id;
        const currentId = this.recipeId();
        if (currentId == null || targetId === currentId) {
            return;
        }
        if (!this.form.dirty) {
            this.navigateToVariantEdit(targetId);
            return;
        }
        this.openUnsavedVariantSwitchDialog(targetId);
    }

    onAiVariantRequest(): void {
        const id = this.recipeId();
        if (id == null || this.isVariantReview()) {
            return;
        }
        if (this.form.dirty) {
            this.openUnsavedAiVariantDialog();
            return;
        }
        void this.router.navigate(['/recipes', id, 'edit', 'assist']);
    }

    private openUnsavedAiVariantDialog(): void {
        const data: ConfirmDialogData = {
            title: 'Niezapisane zmiany',
            message:
                'Masz niezapisane zmiany w tym wariancie. Co chcesz zrobić przed dodaniem wariantu przez AI?',
            confirmText: 'Zapisz zmiany',
            secondaryConfirmText: 'Odrzuć',
            cancelText: 'Anuluj',
            secondaryConfirmColor: 'warn',
        };
        this.dialog
            .open<ConfirmDialogComponent, ConfirmDialogData, ConfirmDialogResult>(ConfirmDialogComponent, {
                width: '420px',
                disableClose: true,
                data,
            })
            .afterClosed()
            .subscribe((result) => {
                if (result === 'secondary') {
                    this.navigateToAiVariantAssist();
                    return;
                }
                if (result === true) {
                    this.saveAndNavigateToAiVariant();
                }
            });
    }

    private saveAndNavigateToAiVariant(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        if (this.imageUploading() || this.recipeId() == null) {
            return;
        }
        this.saving.set(true);
        this.error.set(null);
        this.updateRecipe(this.recipeId()!, this.mapFormToCommand(this.form.getRawValue()), () => {
            this.navigateToAiVariantAssist();
        });
    }

    private navigateToAiVariantAssist(): void {
        const id = this.recipeId();
        if (id == null) {
            return;
        }
        void this.router.navigate(['/recipes', id, 'edit', 'assist']);
    }

    private openUnsavedVariantSwitchDialog(targetRecipeId: number): void {
        const data: ConfirmDialogData = {
            title: 'Niezapisane zmiany',
            message:
                'Masz niezapisane zmiany w tym wariancie. Co chcesz zrobić przed przejściem do innego wariantu?',
            confirmText: 'Zapisz zmiany',
            secondaryConfirmText: 'Odrzuć',
            cancelText: 'Anuluj',
            secondaryConfirmColor: 'warn',
        };
        this.dialog
            .open<ConfirmDialogComponent, ConfirmDialogData, ConfirmDialogResult>(ConfirmDialogComponent, {
                width: '420px',
                disableClose: true,
                data,
            })
            .afterClosed()
            .subscribe((result) => {
                if (result !== true && result !== 'secondary') {
                    return;
                }
                if (result === 'secondary') {
                    this.navigateToVariantEdit(targetRecipeId);
                    return;
                }
                this.saveAndNavigateToVariantEdit(targetRecipeId);
            });
    }

    private saveAndNavigateToVariantEdit(targetRecipeId: number): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        if (this.imageUploading()) {
            return;
        }
        if (this.pendingImageFile() && !this.pendingImageOrigin()) {
            this.error.set('Wybierz pochodzenie zdjęcia przed zapisaniem.');
            return;
        }
        const currentId = this.recipeId();
        if (currentId == null) {
            return;
        }
        this.saving.set(true);
        this.error.set(null);
        const command = this.mapFormToCommand(this.form.getRawValue());
        this.updateRecipe(currentId, command, () => this.navigateToVariantEdit(targetRecipeId));
    }

    private navigateToVariantEdit(recipeId: number): void {
        void this.router.navigate(['/recipes', recipeId, 'edit']);
    }

    /**
     * Check if there's an AI draft available and apply it to the form.
     * Only called in create mode.
     */
    private checkAndApplyDraft(): void {
        const draftData = this.draftStateService.consumeDraft();

        if (!draftData) {
            return;
        }

        if (draftData.correctionContext) {
            this.applyEditorialCorrectionDraft(draftData.draft, draftData.meta, draftData.correctionContext);
            return;
        }

        this.variantDraftContext.set(
            draftData.variantContext
                ? {
                      ...draftData.variantContext,
                      familyName:
                          this.variantDraftContext()?.familyName ?? draftData.variantContext.familyName,
                      visibility: this.variantDraftContext()?.visibility ?? draftData.variantContext.visibility,
                  }
                : null,
        );
        this.webSearchContext.set(draftData.webSearchContext);
        this.populateFormFromDraft(draftData.draft);
        this.applyVariantNameFieldState();
        this.setDraftImageWarnings(draftData.meta);
        this.setDraftChangesSummary(draftData.meta, draftData.variantContext?.source);
        this.isPrefilledFromDraft.set(true);
    }

    private applyEditorialCorrectionDraft(
        draft: AiRecipeDraftDto,
        meta: AiRecipeDraftMetaDto,
        correctionContext: RecipeEditorialCorrectionContext,
    ): void {
        if (!this.isEditMode() || this.recipeId() !== correctionContext.recipeId) {
            return;
        }

        this.variantDraftContext.set(null);
        this.form.patchValue({
            description: draft.description || '',
        });

        this.replaceFormArrayLines(this.ingredientsArray, draft.ingredients_raw);
        this.replaceFormArrayLines(this.stepsArray, draft.steps_raw);
        this.replaceFormArrayLines(this.tipsArray, draft.tips_raw ?? '');

        if (this.form.controls.servings.value == null && draft.servings != null) {
            this.form.controls.servings.setValue(draft.servings);
        }
        if (this.form.controls.prepTimeMinutes.value == null && draft.prep_time_minutes != null) {
            this.form.controls.prepTimeMinutes.setValue(draft.prep_time_minutes);
        }
        if (this.form.controls.totalTimeMinutes.value == null && draft.total_time_minutes != null) {
            this.form.controls.totalTimeMinutes.setValue(draft.total_time_minutes);
        }
        if (this.form.controls.dietType.value == null && draft.diet_type != null) {
            this.form.controls.dietType.setValue(draft.diet_type);
        }
        if (this.form.controls.cuisine.value == null && draft.cuisine != null) {
            this.form.controls.cuisine.setValue(draft.cuisine);
        }
        if (this.form.controls.difficulty.value == null && draft.difficulty != null) {
            this.form.controls.difficulty.setValue(draft.difficulty);
        }
        if (this.tagsArray.length === 0 && draft.tags?.length) {
            const uniqueTags = [...new Set(draft.tags)];
            uniqueTags.forEach((tag) => {
                this.tagsArray.push(this.fb.control(tag, { nonNullable: true }));
            });
        }
        if (this.form.controls.categoryId.value == null && draft.category_name) {
            const loadedCategories = this.categories();
            if (loadedCategories && loadedCategories.length > 0) {
                this.applyDraftCategoryMapping(draft);
            } else {
                this.pendingDraft = draft;
            }
        }

        this.setDraftChangesSummary(meta, undefined, true);
        this.isPrefilledFromDraft.set(true);
        this.form.markAsDirty();
    }

    private replaceFormArrayLines(
        array: FormArray<FormControl<string>>,
        raw: string | undefined,
    ): void {
        array.clear();
        if (!raw || raw.trim().length === 0) {
            return;
        }
        raw.split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0)
            .forEach((line) => {
                array.push(this.fb.control(line, { nonNullable: true }));
            });
    }

    dismissDraftImageWarnings(): void {
        this.draftImageWarnings.set([]);
    }

    dismissDraftChangesSummary(): void {
        this.draftChangesSummaryDismissed.set(true);
    }

    private setDraftChangesSummary(
        meta: AiRecipeDraftMetaDto,
        source: AiRecipeDraftSource | undefined,
        forceShow = false,
    ): void {
        if (!forceShow && source !== 'variant_instruction') {
            this.draftChangesSummary.set([]);
            return;
        }
        const summary = (meta.changes_summary ?? [])
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .slice(0, 5);
        this.draftChangesSummary.set(summary);
        this.draftChangesSummaryDismissed.set(false);
    }

    private setDraftImageWarnings(meta: AiRecipeDraftMetaDto): void {
        const indices = (meta.image_warnings ?? [])
            .filter(
                (warning) =>
                    warning.code === 'IMAGE_UNREADABLE' &&
                    Number.isInteger(warning.image_index) &&
                    warning.image_index >= 1,
            )
            .map((warning) => warning.image_index);
        this.draftImageWarnings.set([...new Set(indices)].sort((a, b) => a - b));
    }

    /**
     * Populate form fields from AI draft data.
     * Category mapping is deferred until categories are loaded.
     */
    private populateFormFromDraft(draft: AiRecipeDraftDto): void {
        // Set basic fields
        this.form.patchValue({
            name: this.isVariantReview() ? this.form.controls.name.value : draft.name || '',
            variantName: this.isVariantReview() ? draft.name || '' : this.form.controls.variantName.value,
            description: draft.description || '',
            servings: draft.servings ?? null,
            prepTimeMinutes: draft.prep_time_minutes ?? null,
            totalTimeMinutes: draft.total_time_minutes ?? null,
            dietType: draft.diet_type ?? null,
            cuisine: draft.cuisine ?? null,
            difficulty: draft.difficulty ?? null,
            isTermorobot: draft.is_termorobot === true,
            isGrill: draft.is_grill === true,
            isAirFryer: draft.is_air_fryer === true,
        });
        if (this.webSearchContext()) {
            this.form.controls.visibility.setValue('PUBLIC');
            this.pendingImageFile.set(this.webSearchContext()!.sourceImage);
        }

        // Parse and populate ingredients (split by newline)
        this.ingredientsArray.clear();
        if (draft.ingredients_raw && draft.ingredients_raw.trim().length > 0) {
            const ingredients = draft.ingredients_raw
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line.length > 0);

            ingredients.forEach((ingredient) => {
                this.ingredientsArray.push(this.fb.control(ingredient, { nonNullable: true }));
            });
        }

        // Parse and populate steps (split by newline)
        this.stepsArray.clear();
        if (draft.steps_raw && draft.steps_raw.trim().length > 0) {
            const steps = draft.steps_raw
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line.length > 0);

            steps.forEach((step) => {
                this.stepsArray.push(this.fb.control(step, { nonNullable: true }));
            });
        }

        // Parse and populate tips (split by newline)
        this.tipsArray.clear();
        if (draft.tips_raw && draft.tips_raw.trim().length > 0) {
            const tips = draft.tips_raw
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line.length > 0);

            tips.forEach((tip) => {
                this.tipsArray.push(this.fb.control(tip, { nonNullable: true }));
            });
        }

        // Populate tags (deduplicated)
        this.tagsArray.clear();
        if (draft.tags && draft.tags.length > 0) {
            const uniqueTags = [...new Set(draft.tags)];
            uniqueTags.forEach((tag) => {
                this.tagsArray.push(this.fb.control(tag, { nonNullable: true }));
            });
        }

        // Category mapping - defer if categories not yet loaded
        if (draft.category_name) {
            const loadedCategories = this.categories();
            if (loadedCategories && loadedCategories.length > 0) {
                this.applyDraftCategoryMapping(draft);
            } else {
                // Store draft to apply category after categories load
                this.pendingDraft = draft;
            }
        }
    }

    /**
     * Map category_name from draft to category_id.
     * Uses case-insensitive matching.
     */
    private applyDraftCategoryMapping(draft: AiRecipeDraftDto): void {
        if (!draft.category_name) {
            return;
        }

        const categoryName = draft.category_name.trim().toLowerCase();
        const loadedCategories = this.categories();

        if (!loadedCategories || loadedCategories.length === 0) {
            return;
        }

        const matchedCategory = loadedCategories.find(
            (cat: CategoryDto) => cat.name.trim().toLowerCase() === categoryName,
        );

        if (matchedCategory) {
            this.form.patchValue({
                categoryId: matchedCategory.id,
            });
        }
        // If no match found, categoryId remains null - user can select manually
    }

    private loadRecipe(id: number): void {
        this.loading.set(true);
        this.error.set(null);

        this.recipesService.getRecipeById(id, undefined, { recordVisit: false }).subscribe({
            next: (recipe) => {
                this.populateForm(recipe);
                if (this.draftStateService.hasDraft()) {
                    this.checkAndApplyDraft();
                    this.variantDraftContext.update((context) =>
                        context
                            ? { ...context, familyName: recipe.name, visibility: recipe.visibility }
                            : context,
                    );
                }
                this.loading.set(false);
            },
            error: (err) => {
                this.error.set(err.message || 'Nie udało się pobrać przepisu');
                this.loading.set(false);
            },
        });
    }

    onVariantsCountChange(count: number): void {
        this.activeVariantCount.set(count);
        this.applyVariantNameFieldState();
    }

    onVariantsLoaded(variants: RecipeVariantSummaryDto[]): void {
        this.loadedVariants.set(variants);
        this.onVariantsCountChange(variants.length);
        this.syncVariantNameFromList(variants);
        this.form.controls.variantName.updateValueAndValidity({ emitEvent: false });
    }

    private syncVariantNameFromList(variants: RecipeVariantSummaryDto[]): void {
        if (!this.showVariantNameField()) {
            return;
        }
        const currentId = this.recipeId();
        if (currentId == null || this.form.controls.variantName.dirty) {
            return;
        }
        const current = variants.find((variant) => variant.recipe_id === currentId);
        if (!current) {
            return;
        }
        const name = current.variant_name;
        this.savedVariantName.set(name);
        this.liveVariantName.set(name);
        this.form.controls.variantName.setValue(name, { emitEvent: false });
        this.formValid.set(this.form.valid);
    }

    private applyVariantNameFieldState(): void {
        const control = this.form.controls.variantName;
        if (this.showVariantNameField()) {
            control.setValidators([
                Validators.required,
                Validators.maxLength(150),
                this.variantNameConflictValidator(),
            ]);
            if (!control.value.trim() && this.savedVariantName()) {
                control.setValue(this.savedVariantName(), { emitEvent: false });
            }
        } else {
            control.clearValidators();
        }
        control.updateValueAndValidity({ emitEvent: false });
        this.liveVariantName.set(control.value);
        this.formValid.set(this.form.valid);
    }

    private populateForm(recipe: RecipeDetailDto): void {
        const variantName = recipe.variant_name ?? '';
        this.savedVariantName.set(variantName);
        this.liveVariantName.set(variantName);
        this.activeVariantCount.set(recipe.active_variant_count ?? 1);

        this.form.patchValue({
            name: recipe.name ?? '',
            variantName,
            description: recipe.description ?? '',
            categoryId: recipe.category_id,
            visibility: recipe.visibility ?? 'PRIVATE',
            servings: recipe.servings ?? null,
            isTermorobot: recipe.is_termorobot ?? false,
            isGrill: recipe.is_grill ?? false,
            isAirFryer: recipe.is_air_fryer ?? false,
            prepTimeMinutes: recipe.prep_time_minutes ?? null,
            totalTimeMinutes: recipe.total_time_minutes ?? null,
            dietType: recipe.diet_type ?? null,
            cuisine: recipe.cuisine ?? null,
            difficulty: recipe.difficulty ?? null,
        });

        // Set current image URL and path
        if (recipe.image_path) {
            this.currentImageUrl.set(recipe.image_path);
            this.currentImagePath.set(recipe.image_path);
        }
        this.currentImageOrigin.set((recipe.image_origin as RecipeImageOrigin | null | undefined) ?? null);
        this.currentImageOriginLocked.set(recipe.image_origin_locked === true);

        // Clear and populate tags
        this.tagsArray.clear();
        if (recipe.tags) {
            recipe.tags.forEach((tag) => {
                this.tagsArray.push(this.fb.control(tag.name, { nonNullable: true }));
            });
        }

        // Clear and populate ingredients
        this.ingredientsArray.clear();
        if (recipe.ingredients && recipe.ingredients.length > 0) {
            recipe.ingredients.forEach((item) => {
                const value = item.type === 'header' ? `# ${item.content}` : item.content;
                this.ingredientsArray.push(this.fb.control(value, { nonNullable: true }));
            });
        }

        // Clear and populate steps
        this.stepsArray.clear();
        if (recipe.steps && recipe.steps.length > 0) {
            recipe.steps.forEach((item) => {
                const value = item.type === 'header' ? `# ${item.content}` : item.content;
                this.stepsArray.push(this.fb.control(value, { nonNullable: true }));
            });
        }

        // Clear and populate tips
        this.tipsArray.clear();
        if (recipe.tips && recipe.tips.length > 0) {
            recipe.tips.forEach((item) => {
                const value = item.type === 'header' ? `# ${item.content}` : item.content;
                this.tipsArray.push(this.fb.control(value, { nonNullable: true }));
            });
        }

        this.applyVariantNameFieldState();
        this.form.markAsPristine();
    }

    /**
     * Handles image events from RecipeImageUploadComponent
     */
    onImageEvent(event: RecipeImageEvent): void {
        switch (event.type) {
            case 'pendingFileChanged':
                // Create mode - store pending file
                this.pendingImageFile.set(event.file);
                this.pendingImageOrigin.set(event.origin ?? null);
                this.pendingImageSource.set(event.source ?? 'manual');
                break;

            case 'uploaded':
                // Edit mode - update current image URL and path
                this.currentImageUrl.set(event.imageUrl || event.imagePath);
                this.currentImagePath.set(event.imagePath);
                this.currentImageOrigin.set(event.imageOrigin ?? null);
                this.currentImageOriginLocked.set(event.imageOriginLocked === true);
                this.pendingImageFile.set(null);
                this.pendingImageOrigin.set(null);
                break;

            case 'originChanged':
                this.currentImageOrigin.set(event.origin);
                this.currentImageOriginLocked.set(false);
                break;

            case 'deleted':
                // Edit mode - clear current image URL and path
                this.currentImageUrl.set(null);
                this.currentImagePath.set(null);
                this.currentImageOrigin.set(null);
                this.currentImageOriginLocked.set(false);
                break;

            case 'uploadingChanged':
                // Update uploading state to block/unblock save button
                this.imageUploading.set(event.uploading);
                break;
        }
    }

    onSubmit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        // Don't allow submit while image is uploading
        if (this.imageUploading()) {
            return;
        }

        if (
            !this.isEditMode()
            && !this.isVariantReview()
            && this.pendingImageFile()
            && !this.pendingImageOrigin()
        ) {
            this.error.set('Wybierz pochodzenie zdjęcia przed zapisaniem.');
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        const formValue = this.form.getRawValue();
        const command = this.mapFormToCommand(formValue);
        if (this.isEditMode() && this.currentImageOrigin() && !this.currentImageOriginLocked()) {
            (command as UpdateRecipeCommand).image_origin = this.currentImageOrigin();
        }

        if (this.isVariantReview() && this.recipeId()) {
            this.createAiVariant(this.recipeId()!, formValue);
        } else if (this.isEditMode() && this.recipeId()) {
            this.updateRecipe(this.recipeId()!, command);
        } else {
            this.createRecipe(command);
        }
    }

    private mapFormToCommand(
        formValue: ReturnType<FormGroup<RecipeFormViewModel>['getRawValue']>,
    ): CreateRecipeCommand {
        // Normalizacja servings: puste wartości → null, wartości liczbowe → liczba całkowita
        const servings =
            formValue.servings !== null && formValue.servings !== undefined
                ? Math.round(formValue.servings)
                : null;

        // Normalizacja czasów: puste wartości → null, wartości liczbowe → liczba całkowita
        const prepTimeMinutes =
            formValue.prepTimeMinutes !== null && formValue.prepTimeMinutes !== undefined
                ? Math.round(formValue.prepTimeMinutes)
                : null;

        const totalTimeMinutes =
            formValue.totalTimeMinutes !== null && formValue.totalTimeMinutes !== undefined
                ? Math.round(formValue.totalTimeMinutes)
                : null;

        // Normalizacja tips_raw: join z \n, pusty string jeśli brak wskazówek
        const tipsRaw = formValue.tips.length > 0 ? formValue.tips.join('\n') : undefined;

        return {
            name: formValue.name,
            description: formValue.description || null,
            category_id: formValue.categoryId,
            visibility: formValue.visibility,
            ingredients_raw: formValue.ingredients.join('\n'),
            steps_raw: formValue.steps.join('\n'),
            tips_raw: tipsRaw,
            tags: formValue.tags,
            servings: servings,
            is_termorobot: formValue.isTermorobot,
            is_grill: formValue.isGrill,
            is_air_fryer: formValue.isAirFryer,
            prep_time_minutes: prepTimeMinutes,
            total_time_minutes: totalTimeMinutes,
            diet_type: formValue.dietType ?? null,
            cuisine: formValue.cuisine ?? null,
            difficulty: formValue.difficulty ?? null,
        };
    }

    private createAiVariant(
        sourceId: number,
        formValue: ReturnType<FormGroup<RecipeFormViewModel>['getRawValue']>,
    ): void {
        const context = this.variantDraftContext();
        if (!context || !formValue.variantName.trim()) {
            this.form.controls.variantName.markAsTouched();
            this.saving.set(false);
            return;
        }
        const command = this.mapFormToCommand(formValue);
        this.recipesService.createAiRecipeVariant(sourceId, {
            variant_name: formValue.variantName.trim(),
            family_name: formValue.name.trim(),
            visibility: formValue.visibility,
            description: command.description ?? null,
            ingredients_raw: command.ingredients_raw,
            steps_raw: command.steps_raw,
            tips_raw: command.tips_raw,
            tags: command.tags,
            category_id: command.category_id,
            servings: command.servings ?? null,
            prep_time_minutes: command.prep_time_minutes ?? null,
            total_time_minutes: command.total_time_minutes ?? null,
            diet_type: command.diet_type ?? null,
            cuisine: command.cuisine ?? null,
            difficulty: command.difficulty ?? null,
            is_termorobot: command.is_termorobot ?? false,
            is_grill: command.is_grill ?? false,
            is_air_fryer: command.is_air_fryer ?? false,
            instruction: context.instruction ?? null,
        }).subscribe({
            next: (result) => {
                this.saving.set(false);
                this.draftStateService.clearDraft();
                const responseRecipe = result.recipe as (RecipeDetailDto & {
                    slug?: string;
                    id?: number;
                }) | undefined;
                this.navigateToRecipe(
                    responseRecipe?.id ?? result.recipe_id,
                    responseRecipe?.slug ?? context.familyName ?? formValue.name,
                    responseRecipe?.slug,
                );
            },
            error: (err) => {
                this.error.set(err.message || 'Nie udało się utworzyć wariantu');
                this.saving.set(false);
            },
        });
    }

    /**
     * Creates a new recipe
     * If there's a pending image file, uploads it after recipe creation
     */
    private createRecipe(command: CreateRecipeCommand): void {
        this.recipesService.createRecipe(command, null).subscribe({
            next: (recipe) => {
                // If there's a pending image, upload it now
                if (this.pendingImageFile()) {
                    this.uploadPendingImage(recipe.id, command.name);
                } else {
                    // No pending image, navigate immediately
                    this.saving.set(false);
                    this.navigateToRecipe(recipe.id, command.name);
                }
            },
            error: (err) => {
                this.error.set(err.message || 'Nie udało się utworzyć przepisu');
                this.saving.set(false);
            },
        });
    }

    /**
     * Uploads pending image after recipe creation
     */
    private uploadPendingImage(recipeId: number, recipeName: string): void {
        const pendingFile = this.pendingImageFile();
        if (!pendingFile) {
            this.saving.set(false);
            this.navigateToRecipe(recipeId, recipeName);
            return;
        }

        const origin = this.pendingImageOrigin();
        if (!origin) {
            this.saving.set(false);
            this.error.set('Wybierz pochodzenie zdjęcia przed zapisaniem.');
            return;
        }
        this.recipesService.uploadRecipeImage(recipeId, pendingFile, {
            origin,
            source: this.pendingImageSource(),
        }).subscribe({
            next: (response) => {
                this.currentImageOrigin.set(response.image_origin);
                this.currentImageOriginLocked.set(response.image_origin_locked);
                this.saving.set(false);
                this.navigateToRecipe(recipeId, recipeName);
            },
            error: (err) => {
                // Recipe was created, but image upload failed
                console.error('Failed to upload image:', err);
                this.snackBar.open(
                    'Przepis zapisany, ale nie udało się wgrać zdjęcia.',
                    undefined,
                    { duration: 5000 },
                );
                this.saving.set(false);
                this.navigateToRecipe(recipeId, recipeName);
            },
        });
    }

    /**
     * Updates an existing recipe
     * Note: Image is handled separately through RecipeImageUploadComponent's auto-upload
     */
    private updateRecipe(id: number, command: UpdateRecipeCommand, onComplete?: () => void): void {
        const variantName = this.form.controls.variantName.value.trim();
        const shouldRenameVariant =
            this.showVariantNameField() &&
            variantName.length > 0 &&
            variantName !== this.savedVariantName();

        this.recipesService
            .updateRecipe(id, command, null)
            .pipe(
                switchMap(() => {
                    if (!shouldRenameVariant) {
                        return of(undefined);
                    }
                    return this.recipesService.renameRecipeVariant(id, { variant_name: variantName });
                }),
            )
            .subscribe({
                next: () => {
                    this.saving.set(false);
                    if (shouldRenameVariant) {
                        this.savedVariantName.set(variantName);
                        this.liveVariantName.set(variantName);
                    }
                    this.form.markAsPristine();
                    if (onComplete) {
                        onComplete();
                        return;
                    }
                    const recipeName = command.name ?? this.form.get('name')?.value ?? 'przepis';
                    this.navigateToRecipe(id, recipeName);
                },
                error: (err) => {
                    this.error.set(err.message || 'Nie udało się zaktualizować przepisu');
                    this.saving.set(false);
                },
            });
    }

    /**
     * Handle AI image generation button click.
     * Opens dialog and starts image generation.
     * Supports regeneration loop - user can request new image without closing dialog.
     */
    async onGenerateAiImage(): Promise<void> {
        if (this.isImageCreditsExhausted() || this.aiGenerating()) {
            return;
        }

        // Validate minimum form data for AI generation
        const validationError = this.validateFormForAiImage();
        if (validationError) {
            this.snackBar.open(validationError, undefined, { duration: 4000 });
            return;
        }

        this.aiGenerating.set(false);

        const dialogConfig = {
            data: {
                recipeName: this.form.controls.name.value,
                modeLabel: this.hasAiReferenceImage() ? 'Z referencją zdjęcia' : 'Z przepisu',
                isPremium: !this.isAiPremiumFeatureLocked(),
                promptHintMaxLength: RecipeFormPageComponent.AI_PROMPT_HINT_MAX_LENGTH,
            } as AiRecipeImageDialogData,
            disableClose: true,
            width: '560px',
            maxWidth: '95vw',
        };

        const dialogRef = this.dialog.open(AiRecipeImagePreviewDialogComponent, dialogConfig);

        let lastGeneratedImage: { dataBase64: string; mimeType: string } | null = null;
        const generateSubscription = dialogRef.componentInstance.generateRequested.subscribe(
            ({ promptHint }) => {
                void this.generateAiImageInDialog(dialogRef, promptHint, (image) => {
                    lastGeneratedImage = image;
                });
            },
        );

        const result = (await dialogRef.afterClosed().toPromise()) as
            AiRecipeImageDialogResult | undefined;
        generateSubscription.unsubscribe();

        if (result?.action === 'applied') {
            const generatedImage = lastGeneratedImage as {
                dataBase64: string;
                mimeType: string;
            } | null;
            if (generatedImage !== null) {
                this.applyAiGeneratedImage(generatedImage.dataBase64, generatedImage.mimeType);
            }
        }
        this.aiGenerating.set(false);
    }

    /**
     * Validate form has minimum data required for AI image generation.
     * Returns error message if invalid, null if valid.
     */
    private validateFormForAiImage(): string | null {
        const formValue = this.form.getRawValue();

        if (!formValue.name || formValue.name.trim().length === 0) {
            return 'Uzupełnij nazwę przepisu przed wygenerowaniem zdjęcia.';
        }

        if (!formValue.ingredients || formValue.ingredients.length === 0) {
            return 'Dodaj przynajmniej jeden składnik przed wygenerowaniem zdjęcia.';
        }

        if (!formValue.steps || formValue.steps.length === 0) {
            return 'Dodaj przynajmniej jeden krok przed wygenerowaniem zdjęcia.';
        }

        return null;
    }

    /**
     * Build AI image request DTO from current form values.
     */
    private async buildAiImageRequest(promptHint?: string): Promise<AiRecipeImageRequestDto> {
        const formValue = this.form.getRawValue();
        const recipeId = this.recipeId();

        // Map category ID to category name
        let categoryName: string | null = null;
        if (formValue.categoryId) {
            const category = this.categories()?.find((c) => c.id === formValue.categoryId);
            categoryName = category?.name ?? null;
        }

        const ingredients = mapLinesToAiRecipeImageContentItems(formValue.ingredients);
        const steps = mapLinesToAiRecipeImageContentItems(formValue.steps);

        const request: AiRecipeImageRequestDto = {
            recipe: {
                id: recipeId ?? null,
                name: formValue.name,
                description: formValue.description || null,
                servings: formValue.servings ?? null,
                is_termorobot: formValue.isTermorobot,
                is_grill: formValue.isGrill,
                is_air_fryer: formValue.isAirFryer,
                diet_type: formValue.dietType ?? null,
                cuisine: formValue.cuisine ?? null,
                difficulty: formValue.difficulty ?? null,
                category_name: categoryName,
                ingredients,
                steps,
                tags: formValue.tags,
                prep_time_minutes: formValue.prepTimeMinutes ?? null,
                total_time_minutes: formValue.totalTimeMinutes ?? null,
            },
            output: {
                mime_type: 'image/webp',
                width: 1024,
                height: 1024,
            },
            language: 'pl',
            output_format: 'pycha_recipe_image_v1',
            mode: 'auto',
        };

        const normalizedPromptHint = promptHint?.trim();
        if (normalizedPromptHint) {
            request.prompt_hint = normalizedPromptHint;
        }

        // Add reference_image for edit mode
        if (this.isEditMode() && this.currentImagePath()) {
            request.reference_image = {
                source: 'storage_path',
                image_path: this.currentImagePath()!,
            };
        }

        // Add reference_image for create mode from pending file
        if (!this.isEditMode()) {
            const pendingFile = this.pendingImageFile();
            if (pendingFile) {
                const compressedFile = await this.imageCompression.compressToMaxSize(pendingFile);
                const dataBase64 = await this.readFileAsBase64(compressedFile);
                const mimeType = this.toAiDraftImageMimeType(compressedFile.type);
                request.reference_image = {
                    source: 'base64',
                    mime_type: mimeType,
                    data_base64: dataBase64,
                };
            }
        }

        return request;
    }

    private async generateAiImageInDialog(
        dialogRef: MatDialogRef<AiRecipeImagePreviewDialogComponent, AiRecipeImageDialogResult>,
        promptHint: string | undefined,
        onSuccess: (image: { dataBase64: string; mimeType: string }) => void,
    ): Promise<void> {
        if (this.aiGenerating()) {
            return;
        }

        this.aiGenerating.set(true);
        dialogRef.componentInstance.setLoading();

        try {
            const request = await this.buildAiImageRequest(promptHint);
            const response = await this.aiRecipeImageService.generateImage(request);
            const dataUrl = `data:${response.image.mime_type};base64,${response.image.data_base64}`;

            this.creditsService.refreshCredits();
            dialogRef.componentInstance.setSuccess(dataUrl, response.meta.mode);
            onSuccess({
                dataBase64: response.image.data_base64,
                mimeType: response.image.mime_type,
            });
        } catch (error) {
            if (error instanceof AiCreditsExhaustedApiError) {
                this.handleExhaustedImageCredits(error, dialogRef);
                return;
            }

            const { message, reasons } = this.mapAiImageError(error);
            dialogRef.componentInstance.setError(message, reasons);
        } finally {
            this.aiGenerating.set(false);
        }
    }

    private handleExhaustedImageCredits(
        error: AiCreditsExhaustedApiError,
        imageDialogRef: MatDialogRef<
            AiRecipeImagePreviewDialogComponent,
            AiRecipeImageDialogResult
        >,
    ): void {
        const details = error.response.details;
        const dialogData: AiCreditsExhaustedDialogData = {
            creditType: details.credit_type,
            limitType: details.limit_type === 'monthly' ? 'monthly' : 'lifetime',
            nextResetAt: details.next_reset_at ? new Date(details.next_reset_at) : null,
        };

        imageDialogRef.close({ action: 'cancelled' });
        this.dialog.open(AiCreditsExhaustedDialogComponent, {
            data: dialogData,
            width: '480px',
            maxWidth: 'calc(100vw - 32px)',
            panelClass: 'mobile-fullscreen-dialog',
        });
        this.creditsService.refreshCredits();
    }

    /**
     * Convert base64 image to File and apply to image upload component.
     */
    private applyAiGeneratedImage(base64Data: string, mimeType: string): void {
        // Decode base64 to binary
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        // Determine file extension based on MIME type
        let extension: string;
        switch (mimeType) {
            case 'image/webp':
                extension = 'webp';
                break;
            case 'image/png':
                extension = 'png';
                break;
            case 'image/jpeg':
                extension = 'jpg';
                break;
            default:
                extension = 'webp';
        }

        // Create Blob and File
        const blob = new Blob([bytes], { type: mimeType });
        const file = new File([blob], `ai-recipe-image.${extension}`, { type: mimeType });

        // Apply to image upload component
        this.imageUploadComponent.applyExternalFile(file);
    }

    /**
     * Map AI image generation error to user-friendly message.
     */
    private mapAiImageError(error: unknown): { message: string; reasons: string[] } {
        if (error instanceof AiImageValidationError) {
            return {
                message: error.message,
                reasons: error.reasons,
            };
        }

        if (error instanceof AiImageRateLimitError) {
            return {
                message: error.message,
                reasons: [],
            };
        }

        if (error instanceof AiImagePremiumRequiredError) {
            return {
                message: error.message,
                reasons: [],
            };
        }

        if (error instanceof Error) {
            return {
                message: error.message,
                reasons: [],
            };
        }

        return {
            message: 'Nie udało się wygenerować zdjęcia. Spróbuj ponownie.',
            reasons: [],
        };
    }

    private toAiDraftImageMimeType(mimeType: string): AiRecipeDraftImageMimeType {
        if (mimeType === 'image/png' || mimeType === 'image/jpeg' || mimeType === 'image/webp') {
            return mimeType;
        }

        return 'image/webp';
    }

    private readFileAsBase64(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const result = reader.result;
                if (typeof result !== 'string') {
                    reject(new Error('Nieprawidłowy format danych obrazu referencyjnego.'));
                    return;
                }

                const [prefix, data] = result.split(',', 2);
                if (!prefix || !data) {
                    reject(new Error('Nie udało się odczytać obrazu referencyjnego.'));
                    return;
                }

                resolve(data);
            };
            reader.onerror = () =>
                reject(new Error('Nie udało się odczytać obrazu referencyjnego.'));
            reader.readAsDataURL(file);
        });
    }

    onCancel(): void {
        if (this.isVariantReview()) {
            if (!this.form.dirty) {
                this.draftStateService.clearDraft();
                this.navigateToVariantEdit(this.variantDraftContext()!.sourceRecipeId);
                return;
            }
            this.openUnsavedReviewExitDialog();
            return;
        }
        if (this.isEditMode() && this.recipeId()) {
            const recipeName = this.form.get('name')?.value ?? 'przepis';
            this.navigateToRecipe(this.recipeId()!, recipeName);
        } else {
            this.router.navigate(['/my-recipies']);
        }
    }

    /**
     * Nawiguje do szczegółów przepisu w formacie kanonicznym :id-:slug
     */
    private navigateToRecipe(id: number, recipeName: string, responseSlug?: string): void {
        const slug = responseSlug ?? this.slugService.slugify(recipeName);
        const recipeSegment = `${id}-${slug}`;
        this.router.navigate(['/recipes', recipeSegment]);
    }

    private openUnsavedReviewExitDialog(): void {
        const data: ConfirmDialogData = {
            title: 'Niezapisane zmiany',
            message: 'Masz niezapisane zmiany w przeglądzie wariantu. Co chcesz zrobić?',
            confirmText: 'Zapisz zmiany',
            secondaryConfirmText: 'Odrzuć',
            cancelText: 'Anuluj',
            secondaryConfirmColor: 'warn',
        };
        this.dialog
            .open<ConfirmDialogComponent, ConfirmDialogData, ConfirmDialogResult>(ConfirmDialogComponent, {
                width: '420px',
                disableClose: true,
                data,
            })
            .afterClosed()
            .subscribe((result) => {
                if (result === 'secondary') {
                    const sourceId = this.variantDraftContext()?.sourceRecipeId;
                    this.draftStateService.clearDraft();
                    if (sourceId != null) {
                        this.navigateToVariantEdit(sourceId);
                    }
                    return;
                }
                if (result === true) {
                    this.onSubmit();
                }
            });
    }

    private variantNameConflictValidator() {
        return (control: AbstractControl): ValidationErrors | null => {
            const candidate = String(control.value ?? '').trim().toLocaleLowerCase();
            if (!candidate) {
                return null;
            }
            const sourceId = this.recipeId();
            const conflict = this.loadedVariants().some(
                (variant) =>
                    variant.variant_name.trim().toLocaleLowerCase() === candidate &&
                    (this.isVariantReview() || variant.recipe_id !== sourceId),
            );
            return conflict ? { variantNameTaken: true } : null;
        };
    }

    /** Custom validator to check minimum array length */
    private minArrayLength(min: number) {
        return (control: AbstractControl): ValidationErrors | null => {
            const arrayControl = control as FormArray;
            if (arrayControl.length < min) {
                return { minArrayLength: true };
            }
            return null;
        };
    }

    /** Custom validator to check if value is an integer */
    private integerValidator() {
        return (control: AbstractControl): ValidationErrors | null => {
            const value = control.value;

            // Wartość null jest dozwolona (pole opcjonalne)
            if (value === null || value === undefined) {
                return null;
            }

            // Sprawdź czy wartość jest liczbą całkowitą
            if (!Number.isInteger(value)) {
                return { notInteger: true };
            }

            return null;
        };
    }

    /**
     * Cross-field validator for time relation: total_time_minutes >= prep_time_minutes
     * Only validates when both fields are set (not null).
     * Sets error on totalTimeMinutes control for better UX.
     */
    private timeRelationValidator() {
        return (formGroup: AbstractControl): ValidationErrors | null => {
            const prepControl = (formGroup as FormGroup).get('prepTimeMinutes');
            const totalControl = (formGroup as FormGroup).get('totalTimeMinutes');

            if (!prepControl || !totalControl) {
                return null;
            }

            const prepTime = prepControl.value;
            const totalTime = totalControl.value;

            // Jeśli którakolwiek wartość jest null - brak walidacji relacji
            if (
                prepTime === null ||
                prepTime === undefined ||
                totalTime === null ||
                totalTime === undefined
            ) {
                // Usuń błąd relacji jeśli był ustawiony
                const currentErrors = totalControl.errors;
                if (currentErrors && currentErrors['totalLessThanPrep']) {
                    const remainingErrors = { ...currentErrors };
                    delete remainingErrors['totalLessThanPrep'];
                    totalControl.setErrors(
                        Object.keys(remainingErrors).length > 0 ? remainingErrors : null,
                    );
                }
                return null;
            }

            // Sprawdź relację: total >= prep
            if (totalTime < prepTime) {
                // Ustaw błąd na kontrolce totalTimeMinutes
                totalControl.setErrors({
                    ...totalControl.errors,
                    totalLessThanPrep: true,
                });
                return { timeRelationInvalid: true };
            }

            // Relacja OK - usuń błąd totalLessThanPrep jeśli istnieje
            const currentErrors = totalControl.errors;
            if (currentErrors && currentErrors['totalLessThanPrep']) {
                const remainingErrors = { ...currentErrors };
                delete remainingErrors['totalLessThanPrep'];
                totalControl.setErrors(
                    Object.keys(remainingErrors).length > 0 ? remainingErrors : null,
                );
            }

            return null;
        };
    }
}
