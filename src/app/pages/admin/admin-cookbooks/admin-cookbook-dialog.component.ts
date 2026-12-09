import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import {
    AdminCookbookDto,
    CreateAdminCookbookCommand,
    UpdateAdminCookbookCommand,
    UpdateAdminCookbookResponseDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';

interface CookbookForm {
    title: FormControl<string>;
    subtitle: FormControl<string>;
    description: FormControl<string>;
    isPublished: FormControl<boolean>;
    isPromoted: FormControl<boolean>;
}

export interface AdminCookbookDialogData {
    cookbook?: AdminCookbookDto;
}

export type AdminCookbookDialogResult =
    | true
    | { cookbook: AdminCookbookDto }
    | { notFound: true };

@Component({
    selector: 'pych-admin-cookbook-dialog',
    standalone: true,
    imports: [
        ReactiveFormsModule,
        MatButtonModule,
        MatCheckboxModule,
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
    private readonly data = inject<AdminCookbookDialogData | undefined>(MAT_DIALOG_DATA, {
        optional: true,
    });
    readonly form = new FormGroup<CookbookForm>({
        title: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, Validators.maxLength(100)],
        }),
        subtitle: new FormControl('', {
            nonNullable: true,
            validators: [Validators.maxLength(150)],
        }),
        description: new FormControl('', {
            nonNullable: true,
            validators: [Validators.maxLength(500)],
        }),
        isPublished: new FormControl(false, { nonNullable: true }),
        isPromoted: new FormControl(false, { nonNullable: true }),
    });
    readonly isSaving = signal(false);
    readonly errorMessage = signal<string | null>(null);
    readonly isEditMode = Boolean(this.data?.cookbook);

    constructor() {
        const cookbook = this.data?.cookbook;
        if (!cookbook) {
            return;
        }

        this.form.patchValue({
            title: cookbook.title,
            subtitle: cookbook.subtitle ?? '',
            description: cookbook.description,
            isPublished: cookbook.is_published,
            isPromoted: cookbook.is_promoted,
        });
    }

    cancel(): void {
        if (!this.isSaving()) {
            this.dialogRef.close();
        }
    }

    save(): void {
        if (this.isSaving()) {
            return;
        }

        const title = this.form.controls.title.value.trim();
        const subtitle = this.form.controls.subtitle.value.trim();
        const description = this.form.controls.description.value.trim();
        this.form.controls.title.setValue(title);
        this.form.controls.subtitle.setValue(subtitle);
        this.form.controls.description.setValue(description);
        this.form.markAllAsTouched();

        if (!title) {
            this.form.controls.title.setErrors({ required: true });
        }
        if (title.length > 100) {
            this.form.controls.title.setErrors({ maxlength: true });
        }
        if (subtitle.length > 150) {
            this.form.controls.subtitle.setErrors({ maxlength: true });
        }
        if (description.length > 500) {
            this.form.controls.description.setErrors({ maxlength: true });
        }
        if (this.form.invalid) {
            return;
        }

        const command: CreateAdminCookbookCommand | UpdateAdminCookbookCommand = {
            title,
            subtitle,
            description,
            is_published: this.form.controls.isPublished.value,
            is_promoted: this.form.controls.isPromoted.value,
        };
        this.errorMessage.set(null);
        this.isSaving.set(true);
        this.form.disable({ emitEvent: false });
        const request$ = this.isEditMode
            ? this.adminApi.updateCookbook(this.data!.cookbook!.id, command as UpdateAdminCookbookCommand)
            : this.adminApi.createCookbook(command as CreateAdminCookbookCommand);
        request$.subscribe({
            next: (response) => {
                if (this.isEditMode) {
                    this.dialogRef.close({
                        cookbook: (response as UpdateAdminCookbookResponseDto).data,
                    } satisfies AdminCookbookDialogResult);
                    return;
                }
                this.dialogRef.close(true);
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
                if (error.status === 404 && this.isEditMode) {
                    this.dialogRef.close({ notFound: true } satisfies AdminCookbookDialogResult);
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
