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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import {
    AdminCookbookDto,
    UpdateAdminCookbookFlagCommand,
    UpdateAdminCookbookFlagResponseDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbookDialogComponent } from './admin-cookbook-dialog.component';

@Component({
    selector: 'pych-admin-cookbooks-page',
    standalone: true,
    imports: [MatButtonModule, MatCheckboxModule, MatDialogModule, MatIconModule],
    templateUrl: './admin-cookbooks-page.component.html',
    styleUrl: './admin-cookbooks-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbooksPageComponent implements OnInit {
    private readonly adminApi = inject(AdminApiService);
    private readonly dialog = inject(MatDialog);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    private latestRequestId = 0;
    private readonly savingFlags = new Set<string>();
    private readonly flagRequestVersions = new Map<string, number>();

    readonly rows = signal<AdminCookbookDto[]>([]);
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
            if (created) {
                this.loadCookbooks();
            }
        });
    }

    retry(): void {
        this.loadCookbooks();
    }

    isFlagSaving(id: number, flag: UpdateAdminCookbookFlagCommand['flag']): boolean {
        return this.savingFlags.has(this.flagKey(id, flag));
    }

    toggleFlag(
        row: AdminCookbookDto,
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

    private flagKey(id: number, flag: UpdateAdminCookbookFlagCommand['flag']): string {
        return `${id}:${flag}`;
    }

    private flagFromKey(key: string): UpdateAdminCookbookFlagCommand['flag'] {
        return key.endsWith(':is_promoted') ? 'is_promoted' : 'is_published';
    }
}
