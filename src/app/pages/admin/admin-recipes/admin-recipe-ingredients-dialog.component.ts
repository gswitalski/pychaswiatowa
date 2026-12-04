import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
    AdminRecipeIngredientsStatus,
    GetAdminRecipeIngredientsResponseDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminRecipeIngredientsDialogData } from './admin-recipes.models';

@Component({
    selector: 'pych-admin-recipe-ingredients-dialog',
    standalone: true,
    imports: [MatDialogModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
    templateUrl: './admin-recipe-ingredients-dialog.component.html',
    styleUrl: './admin-recipe-ingredients-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRecipeIngredientsDialogComponent {
    private readonly api = inject(AdminApiService);
    private readonly destroyRef = inject(DestroyRef);
    readonly dialogRef = inject(MatDialogRef<AdminRecipeIngredientsDialogComponent>);
    readonly data = inject<AdminRecipeIngredientsDialogData>(MAT_DIALOG_DATA);
    private latestRequestId = 0;

    readonly loading = signal(true);
    readonly error = signal(false);
    readonly response = signal<GetAdminRecipeIngredientsResponseDto | null>(null);

    readonly title = `${this.data.recipeName}${this.data.variantName?.trim() ? ` — ${this.data.variantName.trim()}` : ''}`;

    readonly items = () =>
        (this.response()?.ingredients ?? [])
            .filter((ingredient) => ingredient.type === 'item')
            .map((ingredient) => ingredient.content.trim())
            .filter(Boolean);

    readonly normalizedNames = () =>
        this.response()?.normalized_ingredients_status === 'READY'
            ? (this.response()?.normalized_names ?? []).map((name) => name.trim()).filter(Boolean)
            : [];

    readonly normalizationStatus = (): string | null => {
        const status: AdminRecipeIngredientsStatus | undefined =
            this.response()?.normalized_ingredients_status;
        if (status === 'PENDING') return 'Normalizacja w toku.';
        if (status === 'FAILED') return 'Normalizacja nie powiodła się.';
        return null;
    };

    constructor() {
        this.load();
    }

    load(): void {
        const requestId = ++this.latestRequestId;
        this.loading.set(true);
        this.error.set(false);
        this.api
            .getRecipeIngredients(this.data.recipeId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (requestId !== this.latestRequestId) return;
                    if (!this.isValidResponse(response)) {
                        this.error.set(true);
                        this.loading.set(false);
                        return;
                    }
                    this.response.set(response);
                    this.loading.set(false);
                },
                error: () => {
                    if (requestId !== this.latestRequestId) return;
                    this.error.set(true);
                    this.loading.set(false);
                },
            });
    }

    close(): void {
        this.dialogRef.close();
    }

    private isValidResponse(response: GetAdminRecipeIngredientsResponseDto): boolean {
        return (
            response.recipe_id === this.data.recipeId &&
            Array.isArray(response.ingredients) &&
            Array.isArray(response.normalized_names) &&
            ['PENDING', 'READY', 'FAILED'].includes(response.normalized_ingredients_status)
        );
    }
}
