import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subject, Subscription, timer } from 'rxjs';
import { switchMap, takeUntil } from 'rxjs/operators';
import {
    AdminRecipeIngredientsNormalizationResponseDto,
    AdminRecipeIngredientsStatus,
    GetAdminRecipeIngredientsResponseDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminRecipeIngredientsDialogData } from './admin-recipes.models';

@Component({
    selector: 'pych-admin-recipe-ingredients-dialog',
    standalone: true,
    imports: [MatDialogModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
    templateUrl: './admin-recipe-ingredients-dialog.component.html',
    styleUrl: './admin-recipe-ingredients-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRecipeIngredientsDialogComponent {
    private readonly api = inject(AdminApiService);
    private readonly destroyRef = inject(DestroyRef);
    readonly dialogRef = inject(MatDialogRef<AdminRecipeIngredientsDialogComponent>);
    readonly data = inject<AdminRecipeIngredientsDialogData>(MAT_DIALOG_DATA);
    private latestRequestId = 0;
    private pollingSubscription?: Subscription;
    private timeoutSubscription?: Subscription;
    private readonly stopPolling$ = new Subject<void>();
    private readonly actionButton = inject(ElementRef<HTMLElement>);

    readonly loading = signal(true);
    readonly error = signal(false);
    readonly response = signal<GetAdminRecipeIngredientsResponseDto | null>(null);
    readonly confirmationOpen = signal(false);
    readonly refreshing = signal(false);
    readonly polling = signal(false);
    readonly timeoutReached = signal(false);
    readonly actionMessage = signal<string | null>(null);
    readonly actionError = signal<string | null>(null);

    readonly title = `${this.data.recipeName}${this.data.variantName?.trim() ? ` — ${this.data.variantName.trim()}` : ''}`;

    readonly items = () =>
        (this.response()?.ingredients ?? [])
            .filter((ingredient) => ingredient.type === 'item')
            .map((ingredient) => ingredient.content.trim())
            .filter(Boolean);

    readonly normalizedNames = () =>
        this.response()?.normalized_ingredients_status === 'READY'
            ? (this.response()?.normalized_names ?? []).map((name) => name.trim()).filter(Boolean)
            : [];

    readonly normalizationStatus = (): string | null => {
        const status: AdminRecipeIngredientsStatus | undefined =
            this.response()?.normalized_ingredients_status;
        if (status === 'PENDING') return 'Normalizacja w toku.';
        if (status === 'FAILED') return 'Normalizacja nie powiodła się.';
        return null;
    };

    readonly hasNormalizableItems = (): boolean => this.items().length > 0;

    readonly canNormalize = (): boolean => {
        const status = this.response()?.normalized_ingredients_status;
        return (
            !this.error() &&
            !this.refreshing() &&
            (status === 'READY' || status === 'FAILED' || status === 'PENDING') &&
            this.hasNormalizableItems()
        );
    };

    readonly confirmationText = (): string =>
        this.response()?.normalized_ingredients_status === 'PENDING'
            ? 'Normalizacja już trwa. Uruchomienie jej od nowa zastąpi bieżące zadanie. Kontynuować?'
            : 'Ponowna normalizacja zastąpi obecne nazwy. Kontynuować?';

    readonly normalizeButtonLabel = (): string => {
        if (!this.hasNormalizableItems()) {
            return 'Brak składników do normalizacji.';
        }
        return 'Normalizuj ponownie';
    };

    constructor() {
        this.load();
    }

    load(): void {
        const requestId = ++this.latestRequestId;
        this.stopPolling();
        this.loading.set(true);
        this.error.set(false);
        this.actionError.set(null);
        this.api
            .getRecipeIngredients(this.data.recipeId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (requestId !== this.latestRequestId) return;
                    if (!this.isValidResponse(response)) {
                        this.error.set(true);
                        this.loading.set(false);
                        return;
                    }
                    this.response.set(response);
                    this.loading.set(false);
                    this.refreshing.set(false);
                },
                error: () => {
                    if (requestId !== this.latestRequestId) return;
                    this.error.set(true);
                    this.loading.set(false);
                    this.refreshing.set(false);
                },
            });
    }

    openConfirmation(): void {
        if (!this.canNormalize()) return;
        this.confirmationOpen.set(true);
        queueMicrotask(() => this.focusConfirmation());
    }

    cancelConfirmation(): void {
        this.confirmationOpen.set(false);
        queueMicrotask(() => this.focusNormalizeButton());
    }

    normalize(): void {
        if (!this.canNormalize()) return;
        const previous = this.response();
        if (!previous) return;

        const requestId = ++this.latestRequestId;
        this.stopPolling();
        this.confirmationOpen.set(false);
        this.refreshing.set(true);
        this.actionError.set(null);
        this.actionMessage.set(null);
        this.response.set({
            ...previous,
            normalized_ingredients_status: 'PENDING',
            normalized_names: [],
        });

        this.api
            .normalizeRecipeIngredients(this.data.recipeId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (result) => {
                    if (requestId !== this.latestRequestId || !this.isValidNormalizationResponse(result)) {
                        return;
                    }
                    this.refreshing.set(false);
                    this.actionMessage.set('Normalizacja w toku.');
                    this.startPolling();
                },
                error: () => {
                    if (requestId !== this.latestRequestId) return;
                    this.response.set(previous);
                    this.refreshing.set(false);
                    this.actionError.set('Nie udało się uruchomić normalizacji.');
                },
            });
    }

    refreshStatus(): void {
        if (this.refreshing()) return;
        const requestId = ++this.latestRequestId;
        this.refreshing.set(true);
        this.actionError.set(null);
        this.api
            .getRecipeIngredients(this.data.recipeId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (requestId !== this.latestRequestId) return;
                    if (!this.isValidResponse(response)) {
                        this.refreshing.set(false);
                        this.actionError.set('Nie udało się odświeżyć statusu.');
                        return;
                    }
                    this.response.set(response);
                    this.refreshing.set(false);
                    this.timeoutReached.set(false);
                    this.actionMessage.set(
                        response.normalized_ingredients_status === 'READY'
                            ? 'Normalizacja zakończona.'
                            : response.normalized_ingredients_status === 'FAILED'
                              ? 'Normalizacja nie powiodła się.'
                              : null
                    );
                },
                error: () => {
                    if (requestId !== this.latestRequestId) return;
                    this.refreshing.set(false);
                    this.actionError.set('Nie udało się odświeżyć statusu.');
                },
            });
    }

    private startPolling(): void {
        this.stopPolling();
        this.polling.set(true);
        this.timeoutReached.set(false);
        this.pollingSubscription = timer(5000, 5000)
            .pipe(
                takeUntil(this.stopPolling$),
                switchMap(() => this.api.getRecipeIngredients(this.data.recipeId)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: (response) => this.applyPolledResponse(response),
                error: () => {
                    this.stopPolling();
                    this.actionError.set('Nie udało się odświeżyć statusu.');
                },
            });
        this.timeoutSubscription = timer(120000)
            .pipe(takeUntil(this.stopPolling$), takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.stopPolling();
                this.timeoutReached.set(true);
                this.actionMessage.set('Normalizacja trwa dłużej niż zwykle.');
            });
    }

    private applyPolledResponse(response: GetAdminRecipeIngredientsResponseDto): void {
        if (!this.isValidResponse(response)) {
            this.stopPolling();
            this.actionError.set('Nie udało się odświeżyć statusu.');
            return;
        }
        this.response.set(response);
        if (response.normalized_ingredients_status === 'READY') {
            this.stopPolling();
            this.actionMessage.set('Normalizacja zakończona.');
        } else if (response.normalized_ingredients_status === 'FAILED') {
            this.stopPolling();
            this.actionMessage.set('Normalizacja nie powiodła się.');
        }
    }

    private stopPolling(): void {
        this.stopPolling$.next();
        this.pollingSubscription?.unsubscribe();
        this.timeoutSubscription?.unsubscribe();
        this.pollingSubscription = undefined;
        this.timeoutSubscription = undefined;
        this.polling.set(false);
    }

    close(): void {
        this.stopPolling();
        this.latestRequestId++;
        this.dialogRef.close();
    }

    private focusConfirmation(): void {
        const host = this.actionButton.nativeElement as HTMLElement;
        host.querySelector<HTMLElement>('[data-confirm-action]')?.focus();
    }

    private focusNormalizeButton(): void {
        const host = this.actionButton.nativeElement as HTMLElement;
        host.querySelector<HTMLElement>('[data-normalize-action]')?.focus();
    }

    private isValidResponse(response: GetAdminRecipeIngredientsResponseDto): boolean {
        return (
            response.recipe_id === this.data.recipeId &&
            Array.isArray(response.ingredients) &&
            Array.isArray(response.normalized_names) &&
            ['PENDING', 'READY', 'FAILED'].includes(response.normalized_ingredients_status)
        );
    }

    private isValidNormalizationResponse(
        response: AdminRecipeIngredientsNormalizationResponseDto
    ): boolean {
        return response.recipe_id === this.data.recipeId && response.status === 'PENDING';
    }
}
