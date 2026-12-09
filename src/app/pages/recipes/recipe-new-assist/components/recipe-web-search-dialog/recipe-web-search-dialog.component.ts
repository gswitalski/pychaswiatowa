import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AiAdminWebRecipeSearchResponseDto } from '../../../../../../../shared/contracts/types';
import { AiRecipeDraftService } from '../../../services/ai-recipe-draft.service';

@Component({
    selector: 'pych-recipe-web-search-dialog',
    standalone: true,
    imports: [
        ReactiveFormsModule,
        MatDialogModule,
        MatButtonModule,
        MatFormFieldModule,
        MatInputModule,
        MatProgressSpinnerModule,
    ],
    templateUrl: './recipe-web-search-dialog.component.html',
    styleUrl: './recipe-web-search-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeWebSearchDialogComponent {
    private readonly dialogRef = inject(
        MatDialogRef<RecipeWebSearchDialogComponent, AiAdminWebRecipeSearchResponseDto>,
    );
    private readonly draftService = inject(AiRecipeDraftService);
    readonly instruction = new FormControl('', {
        nonNullable: true,
        validators: [
            Validators.required,
            Validators.minLength(3),
            Validators.maxLength(500),
            Validators.pattern(/[^\W\d_]/u),
        ],
    });
    readonly isLoading = signal(false);
    readonly error = signal<string | null>(null);

    submit(): void {
        if (this.isLoading()) {
            return;
        }
        const value = this.instruction.value.trim();
        this.instruction.setValue(this.instruction.value.slice(0, 500));
        if (value.length < 3 || value.length > 500 || !/[^\W\d_]/u.test(value)) {
            this.instruction.markAsTouched();
            return;
        }

        this.isLoading.set(true);
        this.error.set(null);
        this.draftService.searchWebRecipe(value).then(
            (response) => this.dialogRef.close(response),
            (error: unknown) => {
                this.error.set(
                    error instanceof Error
                        ? error.message
                        : 'Nie udało się wyszukać przepisu. Spróbuj ponownie.',
                );
                this.isLoading.set(false);
            },
        );
    }

    cancel(): void {
        if (!this.isLoading()) {
            this.dialogRef.close();
        }
    }
}
