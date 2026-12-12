import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import {
    CreateAdminCookbookCommand,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';

@Component({
    selector: 'pych-admin-cookbook-dialog',
    standalone: true,
    imports: [
        FormsModule,
        ReactiveFormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
    ],
    templateUrl: './admin-cookbook-dialog.component.html',
    styleUrl: './admin-cookbook-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookDialogComponent {
    private readonly adminApi = inject(AdminApiService);
    private readonly dialogRef = inject(MatDialogRef<AdminCookbookDialogComponent>);
    private readonly router = inject(Router, { optional: true });
    readonly form = new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100)],
    });
    readonly isSaving = signal(false);
    readonly errorMessage = signal<string | null>(null);

    cancel(): void {
        if (!this.isSaving()) {
            this.dialogRef.close();
        }
    }

    save(): void {
        if (this.isSaving()) {
            return;
        }

        const title = this.form.value.trim();
        this.form.setValue(title);
        this.form.markAsTouched();
        if (!title) {
            this.form.setErrors({ required: true });
        }
        if (title.length > 100) {
            this.form.setErrors({ maxlength: true });
        }
        if (this.form.invalid) {
            return;
        }

        const command: CreateAdminCookbookCommand = { title };
        this.errorMessage.set(null);
        this.isSaving.set(true);
        this.form.disable({ emitEvent: false });
        this.adminApi.createCookbook(command).subscribe({
            next: (response) => {
                this.dialogRef.close(response.data.id);
            },
            error: (error: Error & { status?: number }) => {
                this.isSaving.set(false);
                this.form.enable({ emitEvent: false });
                if (error.status === 401) {
                    this.router?.navigate(['/login'], {
                        queryParams: { returnUrl: '/admin/cookbooks' },
                    });
                    return;
                }
                if (error.status === 403) {
                    this.router?.navigate(['/forbidden']);
                    return;
                }
                this.errorMessage.set(
                    error.status === 409
                        ? 'Książka o tym tytule już istnieje.'
                        : 'Nie udało się zapisać książki.'
                );
            },
        });
    }
}
