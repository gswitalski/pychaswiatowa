import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { catchError, debounceTime, distinctUntilChanged, of } from 'rxjs';
import {
    AdminCookbookRecipeSearchDto,
    SearchAdminCookbookRecipesResponseDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';

export interface AdminCookbookRecipeDialogData {
    cookbookId: number;
}

export interface AdminCookbookRecipeDialogResult {
    added: boolean;
}

@Component({
    selector: 'pych-admin-cookbook-recipe-dialog',
    standalone: true,
    imports: [
        ReactiveFormsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
    ],
    templateUrl: './admin-cookbook-recipe-dialog.component.html',
    styleUrl: './admin-cookbook-recipe-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookRecipeDialogComponent {
    private readonly api = inject(AdminApiService);
    private readonly dialogRef = inject(MatDialogRef<AdminCookbookRecipeDialogComponent>);
    private readonly data = inject<AdminCookbookRecipeDialogData>(MAT_DIALOG_DATA);
    private readonly destroyRef = inject(DestroyRef);

    readonly titleControl = new FormControl('', { nonNullable: true });
    readonly form = new FormGroup({ title: this.titleControl });
    readonly results = signal<AdminCookbookRecipeSearchDto[]>([]);
    readonly hasMore = signal(false);
    readonly isSearching = signal(false);
    readonly isSaving = signal(false);
    readonly errorMessage = signal<string | null>(null);
    readonly selectedIds = signal<number[]>([]);
    private searchRequestId = 0;

    constructor() {
        this.titleControl.valueChanges.pipe(
            debounceTime(250),
            distinctUntilChanged(),
            takeUntilDestroyed(this.destroyRef),
        ).subscribe((value) => this.search(value));
    }

    search(rawTitle: string): void {
        const title = rawTitle.trim();
        this.selectedIds.set([]);
        this.errorMessage.set(null);
        const requestId = ++this.searchRequestId;
        if (title.length < 2) {
            this.results.set([]);
            this.hasMore.set(false);
            this.isSearching.set(false);
            return;
        }
        this.isSearching.set(true);
        this.api.searchCookbookRecipes(this.data.cookbookId, title).pipe(
            catchError(() => of<SearchAdminCookbookRecipesResponseDto | null>(null)),
            takeUntilDestroyed(this.destroyRef),
        ).subscribe((response) => {
            if (requestId !== this.searchRequestId) return;
            this.isSearching.set(false);
            if (!response) {
                this.errorMessage.set('Nie udało się wyszukać przepisów.');
                this.results.set([]);
                return;
            }
            this.results.set(response.data.slice(0, 25));
            this.hasMore.set(response.has_more || response.data.length > 25);
        });
    }

    toggle(recipe: AdminCookbookRecipeSearchDto, checked: boolean): void {
        if (recipe.in_cookbook || this.isSaving()) return;
        this.selectedIds.update((ids) =>
            checked ? [...ids, recipe.id] : ids.filter((id) => id !== recipe.id)
        );
    }

    isSelected(id: number): boolean {
        return this.selectedIds().includes(id);
    }

    cancel(): void {
        if (!this.isSaving()) this.dialogRef.close();
    }

    add(): void {
        const recipeIds = this.selectedIds();
        if (!recipeIds.length || this.isSaving()) return;
        this.isSaving.set(true);
        this.errorMessage.set(null);
        this.api.addCookbookRecipes(this.data.cookbookId, { recipe_ids: recipeIds })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => this.dialogRef.close({ added: true }),
                error: (error: Error & { status?: number }) => {
                    this.isSaving.set(false);
                    this.errorMessage.set(
                        error.status === 409
                            ? 'Nie udało się dodać przepisów. Część zaznaczonych nie jest już dostępna albo jest już w książce.'
                            : 'Nie udało się dodać przepisów.'
                    );
                },
            });
    }
}
