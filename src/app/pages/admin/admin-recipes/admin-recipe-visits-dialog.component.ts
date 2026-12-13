import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AdminRecipeDetailVisitDto } from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminRecipeVisitsDialogData, AdminRecipeVisitsResponse } from './admin-recipes.models';

@Component({
    selector: 'pych-admin-recipe-visits-dialog',
    standalone: true,
    imports: [MatDialogModule, MatButtonModule, MatIconModule, MatPaginatorModule, MatProgressSpinnerModule],
    templateUrl: './admin-recipe-visits-dialog.component.html',
    styleUrl: './admin-recipe-visits-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRecipeVisitsDialogComponent {
    private readonly api = inject(AdminApiService);
    private readonly destroyRef = inject(DestroyRef);
    readonly dialogRef = inject(MatDialogRef<AdminRecipeVisitsDialogComponent>);
    readonly data = inject<AdminRecipeVisitsDialogData>(MAT_DIALOG_DATA);
    private latestRequestId = 0;

    readonly loading = signal(true);
    readonly error = signal<string | null>(null);
    readonly response = signal<AdminRecipeVisitsResponse | null>(null);

    constructor() {
        this.load(1, 25);
    }

    load(page = 1, pageSize = this.response()?.pagination.pageSize ?? 25): void {
        const requestId = ++this.latestRequestId;
        this.loading.set(true);
        this.error.set(null);
        this.api.getRecipeVisits(this.data.recipeId, { page, page_size: pageSize })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (requestId !== this.latestRequestId) return;
                    this.response.set(response);
                    this.loading.set(false);
                },
                error: (error: Error & { status?: number }) => {
                    if (requestId !== this.latestRequestId) return;
                    this.loading.set(false);
                    this.error.set(error.status === 404
                        ? 'Ten przepis nie jest już publiczny.'
                        : 'Nie udało się pobrać wejść.');
                },
            });
    }

    onPageChange(event: PageEvent): void {
        this.load(event.pageIndex + 1, event.pageSize);
    }

    trackById(_: number, visit: AdminRecipeDetailVisitDto): number {
        return visit.id;
    }

    visitorLabel(visit: AdminRecipeDetailVisitDto): string {
        return visit.visitor.label;
    }

    visitorEmail(visit: AdminRecipeDetailVisitDto): string | null {
        return visit.visitor.kind === 'user' ? visit.visitor.email : null;
    }

    variantLabel(visit: AdminRecipeDetailVisitDto): string {
        return visit.variant_exists ? (visit.variant_name || 'Wariant bez nazwy') : 'Wariant usunięty';
    }

    dateLabel(value: string): string {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? 'Brak daty'
            : date.toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });
    }
}
