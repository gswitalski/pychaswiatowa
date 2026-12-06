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
import { Router } from '@angular/router';
import { AdminCookbookDto } from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbookDialogComponent } from './admin-cookbook-dialog.component';

@Component({
    selector: 'pych-admin-cookbooks-page',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule, MatIconModule],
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

    readonly rows = signal<AdminCookbookDto[]>([]);
    readonly isInitialLoading = signal(true);
    readonly isRefreshing = signal(false);
    readonly errorMessage = signal<string | null>(null);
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
}
