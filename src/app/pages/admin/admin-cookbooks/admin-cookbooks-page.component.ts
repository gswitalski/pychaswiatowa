import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import {
    AdminCookbookListItemDto,
    UpdateAdminCookbookFlagCommand,
    UpdateAdminCookbookFlagResponseDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AdminCookbookDialogComponent } from './admin-cookbook-dialog.component';
import { AdminCookbookDeleteDialogComponent } from './admin-cookbook-delete-dialog.component';
import {
    RecipeImageAiLabelComponent,
    recipeImageAiLabelText,
} from '../../../shared/components/recipe-image-ai-label/recipe-image-ai-label.component';

@Component({
    selector: 'pych-admin-cookbooks-page',
    standalone: true,
    imports: [
        MatButtonModule,
        MatDialogModule,
        MatIconModule,
        MatSlideToggleModule,
        MatTooltipModule,
        RecipeImageAiLabelComponent,
    ],
    templateUrl: './admin-cookbooks-page.component.html',
    styleUrl: './admin-cookbooks-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbooksPageComponent implements OnInit {
    private readonly adminApi = inject(AdminApiService);
    private readonly supabase = inject(SupabaseService);
    private readonly dialog = inject(MatDialog);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    private latestRequestId = 0;
    private readonly savingFlags = new Set<string>();
    private readonly flagRequestVersions = new Map<string, number>();
    private readonly deletingIds = new Set<number>();
    private readonly deleteRequestVersions = new Map<number, number>();
    private readonly imageLoadErrors = signal<Set<number>>(new Set());

    readonly rows = signal<AdminCookbookListItemDto[]>([]);
    readonly isInitialLoading = signal(true);
    readonly isRefreshing = signal(false);
    readonly errorMessage = signal<string | null>(null);
    readonly saveErrorMessage = signal<string | null>(null);
    readonly title = 'Książki kucharskie';

    ngOnInit(): void {
        this.loadCookbooks();
    }

    openCreateDialog(trigger: { focus: () => void }): void {
        const dialogRef = this.dialog.open(AdminCookbookDialogComponent, {
            width: 'min(560px, calc(100vw - 32px))',
            maxWidth: '100vw',
            panelClass: 'admin-cookbook-dialog',
            ariaLabel: 'Nowa książka',
        });

        dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((created) => {
            trigger.focus();
            if (typeof created === 'number') {
                void this.router.navigate(['/admin/cookbooks', created]);
            }
        });
    }

    openCookbook(row: AdminCookbookListItemDto): void {
        void this.router.navigate(['/admin/cookbooks', row.id]);
    }

    openDeleteDialog(row: AdminCookbookListItemDto, trigger: { focus: () => void }): void {
        if (this.deletingIds.has(row.id)) {
            return;
        }

        this.deletingIds.add(row.id);
        const dialogRef = this.dialog.open(AdminCookbookDeleteDialogComponent, {
            width: 'min(560px, calc(100vw - 32px))',
            maxWidth: '100vw',
            data: { title: row.title },
            ariaLabel: 'Usuń książkę',
        });

        dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmed) => {
            if (!confirmed) {
                this.deletingIds.delete(row.id);
                trigger.focus();
                return;
            }

            const version = (this.deleteRequestVersions.get(row.id) ?? 0) + 1;
            this.deleteRequestVersions.set(row.id, version);
            this.adminApi.deleteCookbook(row.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
                next: () => this.handleDeleteSuccess(row.id, version, trigger),
                error: (error: Error & { status?: number }) =>
                    this.handleDeleteError(error, row.id, version, trigger),
            });
        });
    }

    isDeleting(id: number): boolean {
        return this.deletingIds.has(id);
    }

    retry(): void {
        this.loadCookbooks();
    }

    isFlagSaving(id: number, flag: UpdateAdminCookbookFlagCommand['flag']): boolean {
        return this.savingFlags.has(this.flagKey(id, flag));
    }

    cookbookImageUrl(row: AdminCookbookListItemDto): string | null {
        if (this.imageLoadErrors().has(row.id)) {
            return null;
        }

        const path = row.cover_image_path?.trim() ?? '';
        if (!path) {
            return null;
        }
        if (path.startsWith('http://') || path.startsWith('https://')) {
            return path;
        }

        const { data } = this.supabase.storage.from('recipe-images').getPublicUrl(path);
        return data?.publicUrl || null;
    }

    coverAiLabel(origin: AdminCookbookListItemDto['cover_image_origin']): string | null {
        return recipeImageAiLabelText(origin);
    }

    onCookbookImageError(id: number): void {
        this.imageLoadErrors.update((errors) => {
            const next = new Set(errors);
            next.add(id);
            return next;
        });
    }

    toggleFlag(
        row: AdminCookbookListItemDto,
        flag: UpdateAdminCookbookFlagCommand['flag']
    ): void {
        const key = this.flagKey(row.id, flag);
        if (this.savingFlags.has(key)) {
            return;
        }

        const previousValue = row[flag];
        const version = (this.flagRequestVersions.get(key) ?? 0) + 1;
        this.flagRequestVersions.set(key, version);
        this.savingFlags.add(key);
        this.rows.update((rows) =>
            rows.map((currentRow) =>
                currentRow.id === row.id ? { ...currentRow, [flag]: !previousValue } : currentRow
            )
        );

        this.adminApi
            .updateCookbookFlag(row.id, { flag, value: !previousValue })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => this.handleFlagSuccess(response, key, version),
                error: (error: Error & { status?: number }) =>
                    this.handleFlagError(error, row.id, flag, key, version, previousValue),
            });
    }

    private loadCookbooks(): void {
        const requestId = ++this.latestRequestId;
        const hasExistingContent = this.rows().length > 0;
        this.errorMessage.set(null);
        this.isInitialLoading.set(!hasExistingContent);
        this.isRefreshing.set(hasExistingContent);

        this.adminApi
            .getCookbooks()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (requestId !== this.latestRequestId) {
                        return;
                    }

                    this.imageLoadErrors.set(new Set());
                    this.rows.set(response.data);
                    this.isInitialLoading.set(false);
                    this.isRefreshing.set(false);
                },
                error: (error: Error & { status?: number }) => {
                    if (requestId !== this.latestRequestId) {
                        return;
                    }

                    this.isInitialLoading.set(false);
                    this.isRefreshing.set(false);
                    if (error.status === 401) {
                        this.router.navigate(['/login'], {
                            queryParams: { returnUrl: '/admin/cookbooks' },
                        });
                        return;
                    }
                    if (error.status === 403) {
                        this.router.navigate(['/forbidden']);
                        return;
                    }
                    this.errorMessage.set('Nie udało się wczytać książek.');
                },
            });
    }

    private handleFlagSuccess(
        response: UpdateAdminCookbookFlagResponseDto,
        key: string,
        version: number
    ): void {
        if (this.flagRequestVersions.get(key) !== version) {
            return;
        }

        this.savingFlags.delete(key);
        this.rows.update((rows) =>
            rows.map((row) =>
                row.id === response.data.id && response.data.flag === this.flagFromKey(key)
                    ? { ...row, [response.data.flag]: response.data.value }
                    : row
            )
        );
    }

    private handleFlagError(
        error: Error & { status?: number },
        id: number,
        flag: UpdateAdminCookbookFlagCommand['flag'],
        key: string,
        version: number,
        previousValue: boolean
    ): void {
        if (this.flagRequestVersions.get(key) !== version) {
            return;
        }

        this.savingFlags.delete(key);
        if (error.status === 401) {
            this.router.navigate(['/login'], {
                queryParams: { returnUrl: '/admin/cookbooks' },
            });
            return;
        }
        if (error.status === 403) {
            this.router.navigate(['/forbidden']);
            return;
        }

        this.rows.update((rows) =>
            rows.map((row) => (row.id === id ? { ...row, [flag]: previousValue } : row))
        );
        if (error.status === 404) {
            this.saveErrorMessage.set('Nie znaleziono książki.');
            this.loadCookbooks();
            return;
        }

        this.saveErrorMessage.set('Nie udało się zmienić flagi.');
    }

    private handleDeleteSuccess(id: number, version: number, trigger: { focus: () => void }): void {
        if (this.deleteRequestVersions.get(id) !== version) {
            return;
        }

        this.rows.update((rows) => rows.filter((row) => row.id !== id));
        this.deletingIds.delete(id);
        trigger.focus();
    }

    private handleDeleteError(
        error: Error & { status?: number },
        id: number,
        version: number,
        trigger: { focus: () => void }
    ): void {
        if (this.deleteRequestVersions.get(id) !== version) {
            return;
        }

        this.deletingIds.delete(id);
        trigger.focus();
        if (error.status === 401) {
            this.router.navigate(['/login'], {
                queryParams: { returnUrl: '/admin/cookbooks' },
            });
            return;
        }
        if (error.status === 403) {
            this.router.navigate(['/forbidden']);
            return;
        }
        if (error.status === 404) {
            this.saveErrorMessage.set('Nie znaleziono książki.');
            this.loadCookbooks();
            return;
        }
        this.saveErrorMessage.set('Nie udało się usunąć książki.');
    }

    private flagKey(id: number, flag: UpdateAdminCookbookFlagCommand['flag']): string {
        return `${id}:${flag}`;
    }

    private flagFromKey(key: string): UpdateAdminCookbookFlagCommand['flag'] {
        return key.endsWith(':is_promoted') ? 'is_promoted' : 'is_published';
    }
}
