import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import type { SubscriptionPlanId, SubscriptionStatus } from '../../../../../../shared/contracts/types';
import { BillingService } from '../../../../core/services/billing.service';
import { AuthService } from '../../../../core/services/auth.service';
import { SubscriptionStateService } from '../../../../core/services/subscription-state.service';
import { SubscriptionCancelDialogComponent } from './subscription-cancel-dialog.component';

@Component({
    selector: 'pych-subscription-settings-section',
    standalone: true,
    imports: [
        DatePipe,
        MatButtonModule,
        MatCardModule,
        MatChipsModule,
        MatDialogModule,
        MatIconModule,
        MatProgressBarModule,
        MatSnackBarModule,
    ],
    templateUrl: './subscription-settings-section.component.html',
    styleUrl: './subscription-settings-section.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscriptionSettingsSectionComponent {
    private readonly billing = inject(BillingService);
    private readonly subscription = inject(SubscriptionStateService);
    readonly auth = inject(AuthService);
    private readonly dialog = inject(MatDialog);
    private readonly snackBar = inject(MatSnackBar);
    private readonly destroyRef = inject(DestroyRef);

    readonly snapshot = this.subscription.snapshot;
    readonly loadError = this.subscription.refreshErrorStatus;
    readonly loading = signal(true);
    readonly actionLoading = signal(false);
    readonly actionError = signal<string | null>(null);

    constructor() {
        void this.load();
    }

    async retry(): Promise<void> {
        await this.load();
    }

    openCancelDialog(): void {
        if (!this.canCancel()) {
            return;
        }

        this.dialog
            .open(SubscriptionCancelDialogComponent, {
                width: '460px',
                maxWidth: '95vw',
                data: { endDate: this.snapshot()?.currentPeriodEnd ?? null },
            })
            .afterClosed()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((confirmed: boolean) => {
                if (confirmed) {
                    this.cancel();
                }
            });
    }

    resume(): void {
        if (!this.canResume()) {
            return;
        }
        this.mutate(this.billing.resumeSubscription(), 'Subskrypcja została wznowiona.');
    }

    openCustomerPortal(): void {
        if (!this.canOpenPortal()) {
            return;
        }
        this.actionError.set(null);
        this.actionLoading.set(true);
        this.billing
            .createCustomerPortal()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ({ url }) => {
                    window.location.assign(url);
                },
                error: (error: { message?: string }) => {
                    this.actionError.set(error.message ?? 'Nie udało się otworzyć portalu płatności.');
                    this.actionLoading.set(false);
                },
            });
    }

    canCancel(): boolean {
        const state = this.snapshot();
        return state?.status === 'active' && state.autoRenew === true;
    }

    canResume(): boolean {
        const state = this.snapshot();
        return (
            state?.status === 'canceled' &&
            state.autoRenew === false &&
            !!state.currentPeriodEnd &&
            state.currentPeriodEnd.getTime() > Date.now()
        );
    }

    canOpenPortal(): boolean {
        const status = this.snapshot()?.status;
        return (
            !!this.snapshot()?.paymentMethodType &&
            (status === 'active' || status === 'canceled' || status === 'past_due')
        );
    }

    statusLabel(status: SubscriptionStatus): string {
        return {
            active: 'Aktywna',
            trialing: 'Okres próbny',
            past_due: 'Zaległa płatność',
            canceled: 'Anulowana',
            expired: 'Wygasła',
        }[status];
    }

    planLabel(plan: SubscriptionPlanId | null): string {
        return plan === 'premium_yearly' ? 'Premium — roczny' : 'Premium — miesięczny';
    }

    private cancel(): void {
        this.mutate(this.billing.cancelSubscription(), 'Odnowienie subskrypcji zostało anulowane.');
    }

    private mutate(request: ReturnType<BillingService['cancelSubscription']>, success: string): void {
        this.actionError.set(null);
        this.actionLoading.set(true);
        request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.actionLoading.set(false);
                this.snackBar.open(success, 'Zamknij', { duration: 3500 });
                void this.subscription.refresh();
            },
            error: (error: { message?: string }) => {
                this.actionError.set(error.message ?? 'Nie udało się zmienić subskrypcji.');
                this.actionLoading.set(false);
            },
        });
    }

    private async load(): Promise<void> {
        this.loading.set(true);
        await this.subscription.ensureLoaded();
        this.loading.set(false);
    }
}
