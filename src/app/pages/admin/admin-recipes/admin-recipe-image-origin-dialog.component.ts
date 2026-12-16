import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RecipeImageOrigin } from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';

export interface AdminRecipeImageOriginDialogData {
    recipeId: number;
    recipeName: string;
}

@Component({
    selector: 'pych-admin-recipe-image-origin-dialog',
    standalone: true,
    imports: [MatDialogModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule],
    templateUrl: './admin-recipe-image-origin-dialog.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRecipeImageOriginDialogComponent {
    readonly data = inject<AdminRecipeImageOriginDialogData>(MAT_DIALOG_DATA);
    private readonly api = inject(AdminApiService);
    private readonly dialogRef = inject(MatDialogRef<AdminRecipeImageOriginDialogComponent>);
    private readonly snackBar = inject(MatSnackBar);
    readonly selected = signal<RecipeImageOrigin>('photography');
    readonly saving = signal(false);
    readonly error = signal<string | null>(null);
    readonly options: readonly { value: RecipeImageOrigin; label: string }[] = [
        { value: 'photography', label: 'Moja fotografia' },
        { value: 'significant_modification', label: 'Zdjęcie istotnie zmienione przez AI' },
        { value: 'full_visualization', label: 'Obraz wygenerowany przez AI' },
    ];

    select(origin: RecipeImageOrigin): void {
        if (!this.saving()) this.selected.set(origin);
    }

    save(): void {
        if (this.saving()) return;
        this.saving.set(true);
        this.error.set(null);
        this.api.setRecipeImageOrigin(this.data.recipeId, this.selected()).subscribe({
            next: () => this.dialogRef.close(true),
            error: (error: Error & { status?: number }) => {
                this.saving.set(false);
                this.error.set(error.status === 403 || error.status === 409
                    ? 'Nie można zmienić klasyfikacji tego przepisu.'
                    : 'Nie udało się zmienić klasyfikacji. Spróbuj ponownie.');
                this.snackBar.open(this.error()!, undefined, { duration: 4000 });
            },
        });
    }
}
