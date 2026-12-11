import {
    ChangeDetectionStrategy,
    Component,
    OnInit,
    computed,
    inject,
    signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbookRecipeTargetDto } from '../../../../../shared/contracts/types';

export interface AddToCookbookDialogData {
    recipeId: number;
}

export interface AddToCookbookDialogResult {
    action: 'saved';
}

@Component({
    selector: 'pych-add-to-cookbook-dialog',
    standalone: true,
    imports: [
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
        MatCheckboxModule,
        MatIconModule,
        MatProgressSpinnerModule,
    ],
    templateUrl: './add-to-cookbook-dialog.component.html',
    styleUrl: './add-to-cookbook-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddToCookbookDialogComponent implements OnInit {
    readonly data = inject<AddToCookbookDialogData>(MAT_DIALOG_DATA);
    private readonly dialogRef = inject(MatDialogRef<AddToCookbookDialogComponent>);
    private readonly api = inject(AdminApiService);

    readonly books = signal<AdminCookbookRecipeTargetDto[]>([]);
    readonly isLoading = signal(true);
    readonly loadError = signal<string | null>(null);
    readonly query = signal('');
    readonly selectedIds = signal<Set<number>>(new Set());
    readonly isSaving = signal(false);

    private normalize(value: string): string {
        return value
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .replace(/[łŁ]/g, 'l')
            .toLocaleLowerCase('pl-PL');
    }

    readonly filteredBooks = computed(() => {
        const query = this.normalize(this.query().trim());
        if (!query) return this.books();
        return this.books().filter((book) => this.normalize(book.title).includes(query));
    });

    readonly newSelectedIds = computed(() =>
        [...this.selectedIds()].filter((id) => !this.books().find((book) => book.id === id)?.in_cookbook)
    );

    ngOnInit(): void {
        this.loadBooks();
    }

    loadBooks(): void {
        this.isLoading.set(true);
        this.loadError.set(null);
        this.api.getRecipeCookbookTargets(this.data.recipeId).subscribe({
            next: (response) => {
                this.books.set(response.data);
                this.isLoading.set(false);
            },
            error: (error: Error) => {
                this.loadError.set(error.message || 'Nie udało się wczytać książek.');
                this.isLoading.set(false);
            },
        });
    }

    toggle(book: AdminCookbookRecipeTargetDto, checked: boolean): void {
        if (book.in_cookbook || this.isSaving()) return;
        const selected = new Set(this.selectedIds());
        if (checked) {
            selected.add(book.id);
        } else {
            selected.delete(book.id);
        }
        this.selectedIds.set(selected);
    }

    isSelected(id: number): boolean {
        return this.selectedIds().has(id);
    }

    onCancel(): void {
        if (!this.isSaving()) this.dialogRef.close();
    }

    onSave(): void {
        const cookbookIds = this.newSelectedIds();
        if (!cookbookIds.length || this.isSaving()) return;
        this.isSaving.set(true);
        this.dialogRef.disableClose = true;
        this.api.addRecipeToCookbooks(this.data.recipeId, { cookbook_ids: cookbookIds }).subscribe({
            next: () => {
                this.isSaving.set(false);
                this.dialogRef.disableClose = false;
                this.dialogRef.close({ action: 'saved' } satisfies AddToCookbookDialogResult);
            },
            error: (error: { status?: number; message?: string }) => {
                this.isSaving.set(false);
                this.dialogRef.disableClose = false;
                if (error.status === 409) {
                    this.loadError.set(
                        error.message ||
                            'Nie można dodać przepisu, ponieważ co najmniej jedna z wybranych książek zawiera już ten przepis.'
                    );
                    return;
                }
                this.loadError.set('Nie udało się dodać przepisu.');
            },
        });
    }
}
