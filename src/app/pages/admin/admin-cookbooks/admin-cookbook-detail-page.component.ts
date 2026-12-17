import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
    AdminCookbookDetailsDto,
    AdminCookbookRecipeDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { SlugService } from '../../../shared/services/slug.service';
import {
    RecipeImageAiLabelComponent,
    recipeImageAiLabelText,
} from '../../../shared/components/recipe-image-ai-label/recipe-image-ai-label.component';
import { RecipeTextAiLabelComponent } from '../../../shared/components/recipe-text-ai-label/recipe-text-ai-label.component';
import {
    AdminCookbookRecipeDialogComponent,
    AdminCookbookRecipeDialogResult,
} from './admin-cookbook-recipe-dialog.component';
import {
    AdminCookbookAiCoverDialogComponent,
    AdminCookbookAiCoverDialogResult,
} from './admin-cookbook-ai-cover-dialog.component';
import {
    AdminCookbookAiTextDialogComponent,
    AdminCookbookAiTextDialogResult,
} from './admin-cookbook-ai-text-dialog.component';

type PageState = 'loading' | 'ready' | 'error' | 'not-found';

@Component({
    selector: 'pych-admin-cookbook-detail-page',
    standalone: true,
    imports: [
        RecipeImageAiLabelComponent,
        RecipeTextAiLabelComponent,
        DragDropModule,
        MatButtonModule,
        MatDialogModule,
        MatIconModule,
        MatProgressSpinnerModule,
        MatSlideToggleModule,
        MatTooltipModule,
        RouterLink,
    ],
    templateUrl: './admin-cookbook-detail-page.component.html',
    styleUrl: './admin-cookbook-detail-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookDetailPageComponent implements OnInit {
    private readonly api = inject(AdminApiService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly dialog = inject(MatDialog);
    private readonly supabase = inject(SupabaseService);
    private readonly slugService = inject(SlugService);
    private readonly destroyRef = inject(DestroyRef);
    private requestId = 0;

    readonly cookbook = signal<(AdminCookbookDetailsDto['cookbook']) | null>(null);
    readonly recipes = signal<AdminCookbookRecipeDto[]>([]);
    readonly pageState = signal<PageState>('loading');
    readonly isReordering = signal(false);
    readonly deletingRecipeId = signal<number | null>(null);
    readonly message = signal<string | null>(null);
    readonly cookbookId = signal(0);
    readonly imageLoadErrors = signal<Set<number>>(new Set());
    readonly coverImageLoadError = signal(false);
    readonly coverAiLabel = computed(() =>
        recipeImageAiLabelText(this.cookbook()?.cover_image_origin ?? null)
    );
    readonly savingCoverRecipeId = signal<number | null>(null);
    readonly isSavingTitleColor = signal(false);
    readonly isGeneratingAiCover = signal(false);
    readonly isSavingAiCover = signal(false);
    readonly aiCoverError = signal<string | null>(null);
    readonly isGeneratingAiText = signal(false);
    readonly editingField = signal<'title' | 'subtitle' | 'description' | null>(null);
    readonly draftValue = signal('');
    readonly isSavingField = signal(false);
    readonly fieldError = signal<string | null>(null);
    private fieldRequestVersion = 0;
    private readonly savingFlags = new Set<'is_published' | 'is_promoted'>();
    private readonly flagRequestVersions = new Map<string, number>();

    ngOnInit(): void {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        if (!Number.isInteger(id) || id <= 0) {
            this.pageState.set('not-found');
            return;
        }
        this.cookbookId.set(id);
        this.load();
    }

    load(successMessage: string | null = null): void {
        const id = this.cookbookId();
        if (!id) return;
        const requestId = ++this.requestId;
        this.pageState.set('loading');
        this.message.set(null);
        this.api.getCookbookDetails(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (response) => {
                if (requestId !== this.requestId) return;
                this.cookbook.set(response.data.cookbook);
                this.recipes.set(response.data.recipes);
                this.imageLoadErrors.set(new Set());
                this.coverImageLoadError.set(false);
                this.pageState.set('ready');
                this.message.set(successMessage);
            },
            error: (error: Error & { status?: number }) => {
                if (requestId !== this.requestId) return;
                if (error.status === 401) {
                    this.router.navigate(['/login'], {
                        queryParams: { returnUrl: `/admin/cookbooks/${id}` },
                    });
                    return;
                }
                if (error.status === 403) {
                    this.router.navigate(['/forbidden']);
                    return;
                }
                this.pageState.set(error.status === 404 ? 'not-found' : 'error');
            },
        });
    }

    openAddDialog(trigger: { focus: () => void }): void {
        if (this.pageState() !== 'ready') return;
        this.cancelEditing();
        const ref = this.dialog.open(AdminCookbookRecipeDialogComponent, {
            width: 'min(720px, calc(100vw - 32px))',
            maxWidth: '100vw',
            data: { cookbookId: this.cookbookId(), existingIds: this.recipes().map((r) => r.recipe_id) },
        });
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: AdminCookbookRecipeDialogResult | undefined) => {
            trigger.focus();
            if (result?.added) {
                this.load('Dodano przepisy.');
            }
        });
    }

    openAiCoverDialog(trigger: { focus: () => void }): void {
        if (this.pageState() !== 'ready' || !this.cookbook() || this.isGeneratingAiCover() || this.isSavingAiCover()) {
            return;
        }
        this.cancelEditing();
        this.aiCoverError.set(null);
        this.isGeneratingAiCover.set(true);
        const ref = this.dialog.open(AdminCookbookAiCoverDialogComponent, {
            width: 'min(960px, calc(100vw - 32px))',
            maxWidth: '100vw',
            maxHeight: 'calc(100vh - 32px)',
            disableClose: false,
            data: { cookbookId: this.cookbookId(), cookbook: this.cookbook() },
        });
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: AdminCookbookAiCoverDialogResult | undefined) => {
            setTimeout(() => trigger.focus());
            this.isGeneratingAiCover.set(false);
            this.isSavingAiCover.set(false);
            if (!result?.cookbook) return;
            this.cookbook.set(result.cookbook.cookbook);
            this.recipes.set(result.cookbook.recipes);
            this.imageLoadErrors.set(new Set());
            this.coverImageLoadError.set(false);
            this.message.set('Ustawiono okładkę książki.');
        });
    }

    openAiTextDialog(trigger: { focus: () => void }): void {
        const cookbook = this.cookbook();
        if (
            this.pageState() !== 'ready'
            || !cookbook
            || this.editingField() !== null
            || this.isSavingField()
            || this.isGeneratingAiText()
        ) {
            return;
        }
        this.isGeneratingAiText.set(true);
        const ref = this.dialog.open(AdminCookbookAiTextDialogComponent, {
            width: 'min(680px, calc(100vw - 32px))',
            maxWidth: '100vw',
            maxHeight: 'calc(100vh - 32px)',
            data: {
                cookbookId: this.cookbookId(),
                title: cookbook.title,
                subtitle: cookbook.subtitle,
                description: cookbook.description,
            },
        });
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: AdminCookbookAiTextDialogResult | undefined) => {
            setTimeout(() => trigger.focus());
            this.isGeneratingAiText.set(false);
            if (!result?.cookbook) return;
            this.cookbook.set(result.cookbook.cookbook);
            this.recipes.set(result.cookbook.recipes);
            this.imageLoadErrors.set(new Set());
            this.coverImageLoadError.set(false);
            this.message.set('Zapisano podtytuł i opis książki.');
        });
    }

    remove(recipe: AdminCookbookRecipeDto): void {
        if (this.deletingRecipeId() !== null) return;
        this.cancelEditing();
        const ref = this.dialog.open(AdminCookbookConfirmDialogComponent, {
            width: 'min(480px, calc(100vw - 32px))',
            data: {
                title: 'Usuń z książki',
                message: `Czy na pewno chcesz usunąć „${recipe.title ?? 'Przepis'} · ${recipe.variant_name ?? 'Podstawowa'}” z tej książki?`,
            },
        });
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmed) => {
            if (!confirmed) return;
            this.deletingRecipeId.set(recipe.recipe_id);
            this.api.removeCookbookRecipe(this.cookbookId(), recipe.recipe_id)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe({
                    next: () => {
                        this.recipes.update((items) => items.filter((item) => item.recipe_id !== recipe.recipe_id));
                        this.deletingRecipeId.set(null);
                        this.message.set('Przepis został usunięty z książki.');
                    },
                    error: () => {
                        this.deletingRecipeId.set(null);
                        this.message.set('Nie udało się usunąć przepisu z książki.');
                    },
                });
        });
    }

    move(recipe: AdminCookbookRecipeDto, direction: -1 | 1): void {
        this.cancelEditing();
        const current = this.recipes();
        const index = current.indexOf(recipe);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= current.length || this.isReordering()) return;
        const next = [...current];
        moveItemInArray(next, index, target);
        this.saveOrder(next, current);
    }

    drop(event: CdkDragDrop<AdminCookbookRecipeDto[]>): void {
        this.cancelEditing();
        if (event.previousIndex === event.currentIndex || this.isReordering()) return;
        const previous = this.recipes();
        const next = [...previous];
        moveItemInArray(next, event.previousIndex, event.currentIndex);
        this.saveOrder(next, previous);
    }

    recipeLink(recipe: AdminCookbookRecipeDto): string {
        return `/explore/recipes/${recipe.recipe_id}-${this.slugService.slugify(recipe.title ?? 'przepis')}`;
    }

    recipeImageUrl(recipe: AdminCookbookRecipeDto): string | null {
        if (this.imageLoadErrors().has(recipe.recipe_id)) {
            return null;
        }

        const path = recipe.image_path?.trim() ?? '';
        if (!path) {
            return null;
        }
        if (path.startsWith('http://') || path.startsWith('https://')) {
            return path;
        }

        const { data } = this.supabase.storage
            .from('recipe-images')
            .getPublicUrl(path);
        return data?.publicUrl || null;
    }

    onRecipeImageError(recipeId: number): void {
        this.imageLoadErrors.update((errors) => {
            const next = new Set(errors);
            next.add(recipeId);
            return next;
        });
    }

    coverImageUrl(): string | null {
        if (this.coverImageLoadError()) return null;
        const path = this.cookbook()?.cover_image_path?.trim() ?? '';
        if (!path) return null;
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        const { data } = this.supabase.storage.from('recipe-images').getPublicUrl(path);
        return data?.publicUrl || null;
    }

    hasCoverImage(): boolean {
        return !!this.cookbook()?.cover_image_path?.trim();
    }

    onCoverImageError(): void {
        this.coverImageLoadError.set(true);
    }

    updateTitleColor(event: Event): void {
        if (this.isSavingTitleColor() || this.pageState() !== 'ready') return;
        const input = event.target as HTMLInputElement;
        const color = input.value.toUpperCase();
        const previousColor = this.cookbook()?.title_color ?? '#000000';
        if (!/^#[0-9A-F]{6}$/.test(color)) {
            input.value = previousColor;
            this.message.set('Nie udało się zapisać koloru.');
            return;
        }

        this.isSavingTitleColor.set(true);
        this.message.set(null);
        this.api.updateCookbookTitleColor(this.cookbookId(), { title_color: color })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    this.cookbook.set(response.data.cookbook);
                    this.recipes.set(response.data.recipes);
                    this.isSavingTitleColor.set(false);
                },
                error: (error: Error & { status?: number }) => {
                    this.isSavingTitleColor.set(false);
                    if (error.status === 401) {
                        this.router.navigate(['/login'], {
                            queryParams: { returnUrl: `/admin/cookbooks/${this.cookbookId()}` },
                        });
                        return;
                    }
                    if (error.status === 403) {
                        this.router.navigate(['/forbidden']);
                        return;
                    }
                    input.value = previousColor;
                    this.message.set('Nie udało się zapisać koloru.');
                },
            });
    }

    startEditing(field: 'title' | 'subtitle' | 'description'): void {
        const cookbook = this.cookbook();
        if (this.pageState() !== 'ready' || !cookbook) return;
        this.editingField.set(field);
        this.draftValue.set(cookbook[field] ?? '');
        this.fieldError.set(null);
    }

    cancelEditing(): void {
        this.editingField.set(null);
        this.draftValue.set('');
        this.fieldError.set(null);
    }

    onDraftInput(event: Event): void {
        this.draftValue.set((event.target as HTMLInputElement | HTMLTextAreaElement).value);
    }

    saveField(): void {
        const field = this.editingField();
        const cookbook = this.cookbook();
        if (!field || !cookbook || this.isSavingField()) return;

        const value = this.draftValue().trim();
        const limit = field === 'title' ? 100 : field === 'subtitle' ? 150 : 500;
        if (field === 'title' && !value) {
            this.fieldError.set('Podaj tytuł.');
            return;
        }
        if (value.length > limit) {
            this.fieldError.set(
                field === 'title'
                    ? 'Tytuł może mieć najwyżej 100 znaków.'
                    : field === 'subtitle'
                        ? 'Podtytuł może mieć najwyżej 150 znaków.'
                        : 'Opis może mieć najwyżej 500 znaków.'
            );
            return;
        }

        const version = ++this.fieldRequestVersion;
        this.isSavingField.set(true);
        this.fieldError.set(null);
        this.api.updateCookbookField(this.cookbookId(), { field, value })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (version !== this.fieldRequestVersion) return;
                    this.cookbook.update((current) => current ? { ...current, [field]: response.data[field] } : current);
                    this.isSavingField.set(false);
                    this.cancelEditing();
                },
                error: (error: Error & { status?: number }) => {
                    if (version !== this.fieldRequestVersion) return;
                    this.isSavingField.set(false);
                    if (error.status === 401) {
                        this.router.navigate(['/login'], {
                            queryParams: { returnUrl: `/admin/cookbooks/${this.cookbookId()}` },
                        });
                        return;
                    }
                    if (error.status === 403) {
                        this.router.navigate(['/forbidden']);
                        return;
                    }
                    this.fieldError.set(error.status === 409
                        ? 'Książka o tym tytule już istnieje.'
                        : error.status === 404
                            ? 'Nie znaleziono książki.'
                            : 'Nie udało się zapisać książki.');
                },
            });
    }

    isFlagSaving(flag: 'is_published' | 'is_promoted'): boolean {
        return this.savingFlags.has(flag);
    }

    toggleFlag(flag: 'is_published' | 'is_promoted'): void {
        const cookbook = this.cookbook();
        if (!cookbook || this.savingFlags.has(flag)) return;
        const previousValue = cookbook[flag];
        const version = (this.flagRequestVersions.get(flag) ?? 0) + 1;
        this.flagRequestVersions.set(flag, version);
        this.savingFlags.add(flag);
        this.cookbook.update((current) => current ? { ...current, [flag]: !previousValue } : current);
        this.api.updateCookbookFlag(this.cookbookId(), { flag, value: !previousValue })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (this.flagRequestVersions.get(flag) !== version) return;
                    this.savingFlags.delete(flag);
                    this.cookbook.update((current) => current ? { ...current, [flag]: response.data.value } : current);
                },
                error: (error: Error & { status?: number }) => {
                    if (this.flagRequestVersions.get(flag) !== version) return;
                    this.savingFlags.delete(flag);
                    if (error.status === 401) {
                        this.router.navigate(['/login'], {
                            queryParams: { returnUrl: `/admin/cookbooks/${this.cookbookId()}` },
                        });
                        return;
                    }
                    if (error.status === 403) {
                        this.router.navigate(['/forbidden']);
                        return;
                    }
                    this.cookbook.update((current) => current ? { ...current, [flag]: previousValue } : current);
                    this.message.set(error.status === 404
                        ? 'Nie znaleziono książki.'
                        : 'Nie udało się zmienić flagi.');
                },
            });
    }

    canSetCover(recipe: AdminCookbookRecipeDto): boolean {
        return !recipe.is_deleted && recipe.is_public && !!recipe.image_path?.trim();
    }

    coverActionLabel(recipe: AdminCookbookRecipeDto): string {
        return this.isCoverSource(recipe) && this.canSetCover(recipe)
            ? 'Odśwież okładkę'
            : 'Ustaw jako okładkę';
    }

    coverUnavailableReason(recipe: AdminCookbookRecipeDto): string | null {
        if (recipe.is_deleted) return 'Przepis został usunięty';
        if (!recipe.is_public) return 'Przepis nie jest już publiczny';
        if (!recipe.image_path?.trim()) return 'Przepis nie ma zdjęcia';
        return null;
    }

    isCoverSource(recipe: AdminCookbookRecipeDto): boolean {
        return recipe.recipe_id === this.cookbook()?.cover_recipe_id;
    }

    setCover(recipe: AdminCookbookRecipeDto): void {
        if (!this.canSetCover(recipe) || this.savingCoverRecipeId() !== null) return;
        this.cancelEditing();
        this.savingCoverRecipeId.set(recipe.recipe_id);
        this.message.set(null);
        this.api.setCookbookCover(this.cookbookId(), { recipe_id: recipe.recipe_id })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    this.cookbook.set(response.data.cookbook);
                    this.recipes.set(response.data.recipes);
                    this.imageLoadErrors.set(new Set());
                    this.coverImageLoadError.set(false);
                    this.savingCoverRecipeId.set(null);
                    this.message.set('Ustawiono okładkę książki.');
                },
                error: (error: Error & { status?: number }) => {
                    this.savingCoverRecipeId.set(null);
                    if (error.status === 401) {
                        this.router.navigate(['/login'], {
                            queryParams: { returnUrl: `/admin/cookbooks/${this.cookbookId()}` },
                        });
                        return;
                    }
                    if (error.status === 403) {
                        this.router.navigate(['/forbidden']);
                        return;
                    }
                    this.message.set('Nie udało się zapisać okładki.');
                },
            });
    }

    private saveOrder(next: AdminCookbookRecipeDto[], previous: AdminCookbookRecipeDto[]): void {
        this.recipes.set(next);
        this.isReordering.set(true);
        this.api.reorderCookbookRecipes(this.cookbookId(), {
            recipe_ids: next.map((recipe) => recipe.recipe_id),
        }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => this.isReordering.set(false),
            error: () => {
                this.recipes.set(previous);
                this.isReordering.set(false);
                this.message.set('Nie udało się zapisać kolejności.');
            },
        });
    }
}

@Component({
    selector: 'pych-admin-cookbook-confirm-dialog',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule],
    template: `
        <h2 mat-dialog-title>{{ data.title }}</h2>
        <mat-dialog-content>{{ data.message }}</mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button [mat-dialog-close]="false">Anuluj</button>
            <button mat-flat-button color="warn" [mat-dialog-close]="true">Usuń</button>
        </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookConfirmDialogComponent {
    readonly data = inject<{ title: string; message: string }>(MAT_DIALOG_DATA);
}
