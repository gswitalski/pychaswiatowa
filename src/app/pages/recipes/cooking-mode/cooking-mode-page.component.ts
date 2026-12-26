import 'zone.js';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DOCUMENT,
    DestroyRef,
    ElementRef,
    Injector,
    OnInit,
    afterNextRender,
    computed,
    effect,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { BrowserTabTitleService } from '../../../core/services/browser-tab-title.service';
import { CookingProgressService, CookingTimer, CookingTimerStatus, TIMER_LIMIT } from '../../../core/services/cooking-progress.service';
import { RecipesService } from '../services/recipes.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { SlugService } from '../../../shared/services/slug.service';
import { ApiError, RecipeDetailDto } from '../../../../../shared/contracts/types';
import { parseStepTimes } from './cooking-mode-time-parser';
import {
    CookingTimerSetupComponent,
    CookingTimerSetupPlay,
} from './cooking-timer-setup.component';

const MOBILE_VIEWPORT_QUERY = '(max-width: 768px)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const INGREDIENTS_HIDDEN_STORAGE_KEY = 'pycha:cooking-mode:ingredients-hidden';
const INGREDIENTS_SYMBOLS_URL =
    'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&icon_names=left_panel_close,left_panel_open&display=block';
const TIMER_LIMIT_MESSAGE = 'Możesz mieć maksymalnie 5 timerów.';
const DEFAULT_TIMER_MS = 300_000;
// Ograniczenie liczby pushState przy bardzo długich przepisach.
const HISTORY_BATCH_SIZE = 20;

interface TimerSuggestion {
    id: string;
    fragment: string;
    timeLabel: string;
    seconds: number;
}

interface TimerOverlay {
    mode: 'new' | 'existing';
    timerId: string | null;
    initialMs: number;
    name: string;
    live: boolean;
}

declare global {
    interface Window {
        gtag?: (...args: unknown[]) => void;
    }
}

@Component({
    selector: 'pych-cooking-reset-dialog',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule],
    template: `
        <h2 mat-dialog-title id="cooking-reset-title">Zacząć od nowa?</h2>
        <mat-dialog-content id="cooking-reset-description">
            Wrócisz do pierwszego kroku i usuniesz wszystkie timery tego wariantu przepisu.
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-stroked-button type="button" (click)="dialogRef.close(false)">Anuluj</button>
            <button mat-flat-button type="button" (click)="dialogRef.close(true)">Zacznij od nowa</button>
        </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookingResetDialogComponent {
    readonly dialogRef = inject(MatDialogRef<CookingResetDialogComponent, boolean>);
}

@Component({
    selector: 'pych-cooking-mode-page',
    standalone: true,
    imports: [
        NgTemplateOutlet,
        MatButtonModule,
        MatIconModule,
        MatProgressSpinnerModule,
        MatTooltipModule,
        CookingTimerSetupComponent,
    ],
    templateUrl: './cooking-mode-page.component.html',
    styleUrl: './cooking-mode-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookingModePageComponent implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly recipesService = inject(RecipesService);
    private readonly exploreRecipesService = inject(ExploreRecipesService);
    private readonly supabase = inject(SupabaseService);
    private readonly slugService = inject(SlugService);
    private readonly browserTabTitleService = inject(BrowserTabTitleService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly dialog = inject(MatDialog);
    private readonly progress = inject(CookingProgressService);
    private readonly document = inject(DOCUMENT);
    private readonly injector = inject(Injector);
    private readonly scrollArea = viewChild<ElementRef<HTMLDivElement>>('scrollArea');
    private readonly ingredientsButton = viewChild('ingredientsButton', { read: ElementRef<HTMLButtonElement> });
    private requestId = 0;
    private recipePath = '';
    private variant: number | undefined;
    private sessionId = '';
    private readonly hasDetailOrigin = history.state?.cookingOrigin === true;
    private historyIndex: number | null = null;
    private overlayHistoryActive = false;
    private overlayClosingFromUi = false;
    private wakeLockSentinel: WakeLockSentinel | null = null;
    private wakeLockRequestInFlight = false;
    private wakeLockRequestId = 0;
    private wakeLockSessionActive = false;
    private wakeLockDestroyed = false;
    private resetDialog: MatDialogRef<CookingResetDialogComponent, boolean> | null = null;
    readonly isExplore = signal(false);
    readonly isAuthenticated = signal(false);
    readonly wakeLockUnavailable = signal(false);

    readonly recipe = signal<(RecipeDetailDto & { id: number }) | null>(null);
    readonly isLoading = signal(true);
    readonly error = signal<ApiError | null>(null);
    private readonly saved = computed(() => this.progress.state(this.recipe()?.id ?? 0, this.totalItems()));
    readonly currentItemIndex = computed(() => this.saved().item - 1);
    readonly tipsExpanded = signal(false);
    readonly ingredientsExpanded = signal(false);
    readonly ingredientsHidden = signal(this.readIngredientsHidden());
    readonly isMobileViewport = signal(this.readMobileViewport());
    readonly prefersReducedMotion = signal(this.readPrefersReducedMotion());
    readonly timers = computed(() => this.saved().timers);
    readonly timerLimitReached = computed(() => this.timers().length >= TIMER_LIMIT);
    readonly timerLimitMessage = computed(() => this.timerLimitReached() ? TIMER_LIMIT_MESSAGE : null);
    readonly timerOverlay = signal<TimerOverlay | null>(null);
    readonly overlayLiveMs = computed(() => {
        const overlay = this.timerOverlay();
        if (!overlay?.timerId) return null;
        const timer = this.timers().find((entry) => entry.id === overlay.timerId);
        if (!timer) return overlay.initialMs;
        return this.progress.remaining(timer);
    });
    readonly overlayTimerStatus = computed((): CookingTimerStatus | null => {
        const overlay = this.timerOverlay();
        if (!overlay?.timerId) return null;
        return this.timers().find((entry) => entry.id === overlay.timerId)?.status ?? null;
    });
    readonly overlayTimerName = computed(() => this.timerOverlay()?.name ?? '');

    readonly items = computed(() =>
        (this.recipe()?.steps ?? []).filter((step) => step.type === 'item'),
    );
    readonly ingredients = computed(() => this.recipe()?.ingredients ?? []);
    readonly hasIngredients = computed(() => this.ingredients().length > 0);
    readonly ingredientSections = computed(() => {
        const sections: { header: string | null; items: string[] }[] = [];
        let header: string | null = null;
        let items: string[] = [];
        const flush = (): void => {
            if (header === null && items.length === 0) return;
            sections.push({ header, items });
            header = null;
            items = [];
        };
        for (const entry of this.ingredients()) {
            if (entry.type === 'header') {
                flush();
                header = entry.content;
                continue;
            }
            items.push(entry.content);
        }
        flush();
        return sections;
    });
    readonly currentItem = computed(() => this.items()[this.currentItemIndex()]?.content ?? '');
    readonly timerSuggestions = computed<TimerSuggestion[]>(() => {
        // Dwa kolejne kroki mogą mieć identyczną treść, ale osobne edycje.
        const step = this.currentItemIndex();
        return parseStepTimes(this.currentItem()).map(({ offset, fragment, seconds }) => ({
            id: `suggestion-${step}-${offset}`,
            fragment,
            timeLabel: this.formatRemaining(seconds * 1000),
            seconds,
        }));
    });
    readonly totalItems = computed(() => this.items().length);
    readonly currentNumber = computed(() => this.currentItemIndex() + 1);
    readonly isFirst = computed(() => this.currentItemIndex() === 0);
    readonly isLast = computed(() => this.currentItemIndex() >= this.totalItems() - 1);
    readonly hasItems = computed(() => this.totalItems() > 0);
    readonly hasTips = computed(() => (this.recipe()?.tips ?? []).some((tip) => tip.type === 'item'));
    readonly currentSection = computed(() => {
        const steps = this.recipe()?.steps ?? [];
        let section = '';
        let itemIndex = -1;
        for (const step of steps) {
            if (step.type === 'header') {
                section = step.content;
                continue;
            }
            itemIndex += 1;
            if (itemIndex >= this.currentItemIndex()) break;
        }
        return section;
    });

    constructor() {
        effect(() => {
            const index = this.currentItemIndex();
            // Zmiana lub reset w innej karcie unieważnia poprzednią historię kroków.
            if (this.historyIndex === null || index === this.historyIndex) return;
            this.tipsExpanded.set(false);
            if (index === this.historyIndex + 1) {
                this.historyIndex = index;
                this.pushStep(index);
                return;
            }
            this.initializeHistory();
        });
    }

    ngOnInit(): void {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        const slug = this.route.snapshot.paramMap.get('slug');
        this.variant = this.parseVariant(this.route.snapshot.queryParamMap.get('variant'));
        const isExplore = this.route.snapshot.data['cookingContext'] === 'explore';
        this.isExplore.set(isExplore);
        this.recipePath = `${isExplore ? '/explore/recipes' : '/recipes'}/${id}-${slug ?? 'przepis'}`;
        if (!Number.isInteger(id) || id <= 0) {
            this.setError({ status: 400, message: 'Nieprawidłowy adres' });
            return;
        }

        void this.checkAuthStatus();
        this.loadIngredientsSymbols();
        this.bindViewport();
        this.bindReducedMotion();
        this.bindIngredientsStorage();
        this.bindWakeLock();
        this.loadRecipe(id, isExplore, slug);
        this.destroyRef.onDestroy(() => {
            this.resetDialog?.close(false);
            window.removeEventListener('popstate', this.onPopState);
            document.removeEventListener('keydown', this.onOverlayKeydown);
        });
        window.addEventListener('popstate', this.onPopState);
        document.addEventListener('keydown', this.onOverlayKeydown);
    }

    private loadRecipe(id: number, isExplore: boolean, slug: string | null): void {
        const requestId = ++this.requestId;
        const request = isExplore
            ? this.exploreRecipesService.getExploreRecipeById(id, this.variant, { recordVisit: false })
            : this.recipesService.getRecipeById(id, this.variant, { recordVisit: false });
        request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (recipe) => {
                if (requestId !== this.requestId) return;
                if (!recipe.id || !Number.isSafeInteger(recipe.id) || recipe.id < 1) {
                    this.setError({ status: 500, message: 'Nie udało się ustalić wariantu przepisu.' });
                    return;
                }
                const resolvedId =
                    recipe.variant_resolution?.reason === 'VARIANT_DELETED' && recipe.id !== id
                        ? recipe.id
                        : id;
                const expectedSlug = this.slugService.slugify(recipe.name ?? 'przepis');
                const effectiveVariant = recipe.variant_resolution ? undefined : this.variant;
                this.variant = effectiveVariant;
                this.recipePath = `${isExplore ? '/explore/recipes' : '/recipes'}/${resolvedId}-${expectedSlug}`;
                this.browserTabTitleService.setRecipeTitle(recipe.name);
                if (slug !== expectedSlug || resolvedId !== id) {
                    void this.router.navigateByUrl(`${this.recipePath}/cooking${this.toQuery(
                        effectiveVariant ? { variant: effectiveVariant } : {},
                    )}`, { replaceUrl: true });
                    return;
                }
                this.recipe.set({ ...recipe, id: recipe.id });
                this.isLoading.set(false);
                if (!this.hasItems()) {
                    this.exit();
                    return;
                }
                this.progress.load(recipe.id, this.totalItems());
                this.initializeHistory();
                this.wakeLockSessionActive = true;
                void this.requestWakeLock();
                this.sendAnalytics(recipe);
            },
            error: (err: ApiError) => {
                if (requestId !== this.requestId) return;
                this.setError(this.toDetailError(err));
            },
        });
    }

    private readonly onOverlayKeydown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape' || !this.timerOverlay()) return;
        event.preventDefault();
        this.closeTimerOverlay();
    };

    private readonly onPopState = (event: PopStateEvent): void => {
        if (!this.hasItems()) return;
        if (this.overlayClosingFromUi || this.timerOverlay()) {
            this.overlayClosingFromUi = false;
            this.overlayHistoryActive = false;
            this.timerOverlay.set(null);
            return;
        }
        const index = event.state?.cookingIndex;
        if (event.state?.cookingSession === this.sessionId && event.state.cookingSentinel && !this.isFirst()) {
            this.setStep(this.currentItemIndex() - 1, false);
            this.initializeHistory();
            return;
        }
        if (
            event.state?.cookingSession !== this.sessionId ||
            event.state?.cookingSentinel === true ||
            !Number.isInteger(index) ||
            index < 0 ||
            index >= this.totalItems()
        ) {
            window.setTimeout(() => this.exit(), 0);
            return;
        }
        this.setStep(index, false);
    };

    private initializeHistory(): void {
        // Po odświeżeniu zachowaj wpisy utworzone gestami użytkownika. Chromium
        // może pominąć syntetyczne wpisy dodane przed pierwszą interakcją.
        const entry = history.state;
        if (this.historyIndex === null && entry?.cookingSession && entry.cookingIndex === this.currentItemIndex()) {
            this.sessionId = entry.cookingSession;
            this.historyIndex = entry.cookingIndex;
            return;
        }
        const fromDetail = this.historyIndex === null && this.hasDetailOrigin;
        this.sessionId = `${Date.now()}-${Math.random()}`;
        this.historyIndex = this.currentItemIndex();
        let start = Math.max(0, this.historyIndex - HISTORY_BATCH_SIZE + 1);
        if (fromDetail && start === 0) {
            history.replaceState({ ...entry, cookingSession: this.sessionId, cookingIndex: 0 }, '', window.location.href);
            start = 1;
        } else {
            history.replaceState(
                { cookingSession: this.sessionId, cookingIndex: -1, cookingSentinel: true },
                '',
                window.location.href,
            );
        }
        // Kolejne Wstecz muszą trafiać w gotowe wpisy, bez pushState podczas popstate.
        for (let index = start; index <= this.historyIndex; index++) {
            this.pushStep(index);
        }
    }

    private pushStep(index: number): void {
        history.pushState(
            { cookingSession: this.sessionId, cookingIndex: index, cookingSentinel: false },
            '',
            window.location.href,
        );
    }

    goBack(): void {
        this.retryWakeLockAfterInteraction();
        if (this.isFirst()) return;
        history.back();
    }

    goNext(): void {
        this.retryWakeLockAfterInteraction();
        if (this.isLast()) return;
        this.setStep(this.currentItemIndex() + 1);
    }

    onTipsToggle(event: Event): void {
        this.retryWakeLockAfterInteraction();
        this.tipsExpanded.set((event.target as HTMLDetailsElement).open);
    }

    onIngredientsToggle(event: Event): void {
        this.retryWakeLockAfterInteraction();
        this.ingredientsExpanded.set((event.target as HTMLDetailsElement).open);
    }

    hideIngredients(): void {
        this.retryWakeLockAfterInteraction();
        this.applyIngredientsHidden(true);
        this.writeIngredientsHidden(true);
    }

    showIngredients(): void {
        this.retryWakeLockAfterInteraction();
        this.applyIngredientsHidden(false);
        this.writeIngredientsHidden(false);
    }

    requestExit(): void {
        this.exit();
    }

    requestReset(): void {
        const recipe = this.recipe();
        if (!recipe || !this.hasItems() || this.resetDialog) return;
        this.retryWakeLockAfterInteraction();
        this.resetDialog = this.dialog.open(CookingResetDialogComponent, {
            disableClose: true,
            autoFocus: 'first-tabbable',
            ariaLabelledBy: 'cooking-reset-title',
            ariaDescribedBy: 'cooking-reset-description',
        });
        this.resetDialog.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmed => {
            this.resetDialog = null;
            if (!confirmed || this.recipe()?.id !== recipe.id) return;
            this.progress.reset(recipe.id);
            this.tipsExpanded.set(false);
            this.dismissTimerOverlay(false);
            this.initializeHistory();
            this.scrollToTopAfterRender();
        });
    }

    exit(): void {
        this.resetDialog?.close(false);
        this.dismissTimerOverlay(false);
        this.releaseWakeLock();
        const queryParams = this.variant ? { variant: this.variant } : {};
        void this.router.navigateByUrl(`${this.recipePath}${this.toQuery(queryParams)}`);
    }

    openNewTimer(): void {
        this.retryWakeLockAfterInteraction();
        if (this.timerOverlay() || this.timerLimitReached()) return;
        this.openTimerOverlay({
            mode: 'new',
            timerId: null,
            initialMs: DEFAULT_TIMER_MS,
            name: `Krok ${this.currentNumber()}`,
            live: false,
        });
    }

    suggestedTimerAriaLabel(card: TimerSuggestion): string {
        const stepName = `Krok ${this.currentNumber()}`;
        if (this.timerSuggestions().length <= 1) {
            return `Ustaw timer: ${stepName}`;
        }
        return `Ustaw timer: ${stepName}, ${card.timeLabel}`;
    }

    openSuggestedTimer(card: TimerSuggestion): void {
        this.retryWakeLockAfterInteraction();
        if (this.timerOverlay() || this.timerLimitReached()) return;
        const remainingMs = card.seconds * 1000;
        if (!Number.isSafeInteger(remainingMs) || remainingMs <= 0) return;
        this.openTimerOverlay({
            mode: 'new',
            timerId: null,
            initialMs: remainingMs,
            name: `Krok ${this.currentNumber()}`,
            live: false,
        });
    }

    openExistingTimer(timer: CookingTimer): void {
        this.retryWakeLockAfterInteraction();
        if (this.timerOverlay()) return;
        this.openTimerOverlay({
            mode: 'existing',
            timerId: timer.id,
            initialMs: this.progress.remaining(timer),
            name: timer.name,
            live: timer.status === 'running',
        });
    }

    onTimerSetupPlay(event: CookingTimerSetupPlay): void {
        this.retryWakeLockAfterInteraction();
        const overlay = this.timerOverlay();
        const recipe = this.recipe();
        if (!overlay || !recipe) return;
        if (overlay.mode === 'new') {
            if (this.timerLimitReached()) {
                this.closeTimerOverlay();
                return;
            }
            this.progress.addTimer(recipe.id, overlay.name, event.remainingMs);
            this.closeTimerOverlay();
            return;
        }
        if (!overlay.timerId) {
            this.closeTimerOverlay();
            return;
        }
        if (!event.keepRunning) {
            this.progress.setTimerRemaining(recipe.id, overlay.timerId, event.remainingMs);
        }
        this.closeTimerOverlay();
    }

    closeTimerOverlay(): void {
        this.dismissTimerOverlay(true);
    }

    onTimerSetupPause(): void {
        const timerId = this.timerOverlay()?.timerId;
        if (!timerId) return;
        this.pauseTimer(timerId);
    }

    onTimerSetupResume(): void {
        const timerId = this.timerOverlay()?.timerId;
        if (!timerId) return;
        this.resumeTimer(timerId);
    }

    onTimerSetupReset(): void {
        const timerId = this.timerOverlay()?.timerId;
        if (!timerId) return;
        this.resetTimerDuration(timerId);
    }

    onTimerSetupCloseTimer(): void {
        const timerId = this.timerOverlay()?.timerId;
        if (timerId) this.resetTimer(timerId);
        this.closeTimerOverlay();
    }

    pauseTimer(id: string): void {
        this.retryWakeLockAfterInteraction();
        this.progress.pauseTimer(this.recipe()!.id, id);
    }

    resumeTimer(id: string): void {
        this.retryWakeLockAfterInteraction();
        this.progress.resumeTimer(this.recipe()!.id, id);
    }

    resetTimer(id: string): void {
        this.retryWakeLockAfterInteraction();
        this.progress.removeTimer(this.recipe()!.id, id);
    }

    resetTimerDuration(id: string): void {
        this.retryWakeLockAfterInteraction();
        this.progress.resetTimerDuration(this.recipe()!.id, id);
    }

    private openTimerOverlay(overlay: TimerOverlay): void {
        this.timerOverlay.set(overlay);
        this.overlayHistoryActive = true;
        this.overlayClosingFromUi = false;
        history.pushState(
            {
                cookingSession: this.sessionId,
                cookingIndex: this.currentItemIndex(),
                cookingSentinel: false,
                cookingTimerOverlay: true,
            },
            '',
            window.location.href,
        );
    }

    private dismissTimerOverlay(fromUi: boolean): void {
        if (!this.timerOverlay() && !this.overlayHistoryActive) return;
        this.timerOverlay.set(null);
        if (!this.overlayHistoryActive) return;
        if (!fromUi) {
            this.overlayHistoryActive = false;
            this.overlayClosingFromUi = false;
            return;
        }
        this.overlayClosingFromUi = true;
        history.back();
    }

    remainingLabel(timer: CookingTimer): string {
        return this.formatRemaining(this.progress.remaining(timer));
    }

    statusLabel(timer: CookingTimer): string {
        if (timer.status === 'paused') return 'Wstrzymany';
        if (timer.status === 'finished') return 'Zakończony';
        return 'Działa';
    }

    private setStep(index: number, push = true): void {
        this.historyIndex = index;
        this.progress.setItem(this.recipe()!.id, index + 1);
        this.tipsExpanded.set(false);
        if (push) this.pushStep(index);
        this.scrollToTopAfterRender();
    }

    private scrollToTopAfterRender(): void {
        afterNextRender({
            write: () => {
                const area = this.scrollArea()?.nativeElement;
                if (area) area.scrollTop = 0;
            },
        }, { injector: this.injector });
    }

    private setError(error: ApiError): void {
        this.releaseWakeLock();
        this.isLoading.set(false);
        this.error.set(error);
        this.browserTabTitleService.setBrandTitle();
    }

    private toDetailError(error: ApiError): ApiError {
        const status = error.status ?? 500;
        if (this.isExplore() && status === 404) {
            return {
                status,
                message: this.isAuthenticated()
                    ? 'Przepis nie został znaleziony lub nie masz do niego dostępu.'
                    : 'Ten przepis nie został znaleziony lub jest prywatny. Zaloguj się, aby uzyskać dostęp.',
            };
        }
        if (!this.isExplore() && (status === 403 || status === 404)) {
            return { status, message: 'Nie masz dostępu do tego przepisu lub nie istnieje.' };
        }
        return { status, message: error.message || 'Wystąpił nieoczekiwany błąd' };
    }

    private sendAnalytics(recipe: RecipeDetailDto): void {
        window.gtag?.('event', 'recipe_cooking_mode_open', {
            recipe_id: recipe.id,
            variant_id: recipe.id,
        });
    }

    private parseVariant(value: string | null): number | undefined {
        const parsed = Number(value);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
    }

    private async checkAuthStatus(): Promise<void> {
        try {
            const { data } = await this.supabase.auth.getSession();
            this.isAuthenticated.set(Boolean(data.session?.user));
        } catch {
            this.isAuthenticated.set(false);
        }
        const currentError = this.error();
        if (currentError?.status === 404) {
            this.error.set(this.toDetailError(currentError));
        }
    }

    onLogin(): void {
        void this.router.navigate(['/login'], {
            queryParams: { returnUrl: window.location.pathname + window.location.search },
        });
    }

    onRegister(): void {
        void this.router.navigate(['/register'], {
            queryParams: { returnUrl: window.location.pathname + window.location.search },
        });
    }

    private bindWakeLock(): void {
        if (typeof document === 'undefined') return;
        document.addEventListener('visibilitychange', this.onWakeLockVisibilityChange);
        this.destroyRef.onDestroy(() => {
            this.wakeLockDestroyed = true;
            document.removeEventListener('visibilitychange', this.onWakeLockVisibilityChange);
            this.releaseWakeLock();
        });
    }

    private readonly onWakeLockVisibilityChange = (): void => {
        if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
        if (!this.canHoldWakeLock()) return;
        void this.requestWakeLock();
    };

    private readonly onWakeLockSentinelRelease = (): void => {
        if (!this.wakeLockSessionActive || this.wakeLockDestroyed) return;
        this.detachWakeLockSentinel();
        this.wakeLockSentinel = null;
        this.wakeLockUnavailable.set(true);
    };

    private retryWakeLockAfterInteraction(): void {
        if (!this.canHoldWakeLock()) return;
        if (this.hasActiveWakeLock()) return;
        void this.requestWakeLock();
    }

    private canHoldWakeLock(): boolean {
        return (
            this.wakeLockSessionActive &&
            !this.wakeLockDestroyed &&
            !this.isLoading() &&
            !this.error() &&
            this.hasItems()
        );
    }

    private hasActiveWakeLock(): boolean {
        return Boolean(this.wakeLockSentinel && !this.wakeLockSentinel.released);
    }

    private readWakeLockApi(): WakeLock | null {
        if (typeof navigator === 'undefined') return null;
        try {
            const wakeLock = navigator.wakeLock as WakeLock | undefined;
            if (!wakeLock || typeof wakeLock.request !== 'function') return null;
            return wakeLock;
        } catch {
            return null;
        }
    }

    private async requestWakeLock(): Promise<void> {
        if (!this.canHoldWakeLock()) return;
        if (this.hasActiveWakeLock()) {
            this.wakeLockUnavailable.set(false);
            return;
        }
        if (this.wakeLockRequestInFlight) return;

        const wakeLock = this.readWakeLockApi();
        if (!wakeLock) {
            this.wakeLockUnavailable.set(true);
            return;
        }

        const requestId = ++this.wakeLockRequestId;
        this.wakeLockRequestInFlight = true;
        try {
            const sentinel = await wakeLock.request('screen');
            if (
                requestId !== this.wakeLockRequestId ||
                this.wakeLockDestroyed ||
                !this.canHoldWakeLock()
            ) {
                await this.releaseSentinel(sentinel);
                return;
            }
            if (!sentinel || sentinel.released) {
                this.detachWakeLockSentinel();
                this.wakeLockSentinel = null;
                this.wakeLockUnavailable.set(true);
                return;
            }
            this.attachWakeLockSentinel(sentinel);
            this.wakeLockUnavailable.set(false);
        } catch {
            if (
                requestId === this.wakeLockRequestId &&
                !this.wakeLockDestroyed &&
                this.canHoldWakeLock()
            ) {
                this.wakeLockUnavailable.set(true);
            }
        } finally {
            if (requestId === this.wakeLockRequestId) {
                this.wakeLockRequestInFlight = false;
            }
        }
    }

    private attachWakeLockSentinel(sentinel: WakeLockSentinel): void {
        this.detachWakeLockSentinel();
        this.wakeLockSentinel = sentinel;
        sentinel.addEventListener('release', this.onWakeLockSentinelRelease);
    }

    private detachWakeLockSentinel(): void {
        this.wakeLockSentinel?.removeEventListener('release', this.onWakeLockSentinelRelease);
    }

    private releaseWakeLock(): void {
        this.wakeLockSessionActive = false;
        this.wakeLockRequestId += 1;
        this.wakeLockRequestInFlight = false;
        const sentinel = this.wakeLockSentinel;
        this.detachWakeLockSentinel();
        this.wakeLockSentinel = null;
        this.wakeLockUnavailable.set(false);
        void this.releaseSentinel(sentinel);
    }

    private async releaseSentinel(sentinel: WakeLockSentinel | null): Promise<void> {
        if (!sentinel || sentinel.released) return;
        try {
            await sentinel.release();
        } catch {
            // Zwolnienie nie może blokować wyjścia z trybu.
        }
    }

    private loadIngredientsSymbols(): void {
        const id = 'cooking-ingredients-symbols';
        if (this.document.getElementById(id)) return;
        const link = this.document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = INGREDIENTS_SYMBOLS_URL;
        this.document.head.append(link);
    }

    private preserveIngredientsFocus(): void {
        if (this.document.activeElement !== this.ingredientsButton()?.nativeElement) return;
        afterNextRender(() => this.ingredientsButton()?.nativeElement.focus(), { injector: this.injector });
    }

    private bindIngredientsStorage(): void {
        if (typeof window === 'undefined') return;
        window.addEventListener('storage', this.onIngredientsStorage);
        this.destroyRef.onDestroy(() => {
            window.removeEventListener('storage', this.onIngredientsStorage);
        });
    }

    private readonly onIngredientsStorage = (event: StorageEvent): void => {
        if (event.storageArea && event.storageArea !== window.localStorage) return;
        if (event.key !== null && event.key !== INGREDIENTS_HIDDEN_STORAGE_KEY) return;
        this.applyIngredientsHidden(this.readIngredientsHidden());
    };

    private applyIngredientsHidden(hidden: boolean): void {
        if (!this.isMobileViewport()) this.preserveIngredientsFocus();
        this.ingredientsHidden.set(hidden);
        if (!hidden) {
            this.ingredientsExpanded.set(false);
        }
    }

    private readIngredientsHidden(): boolean {
        try {
            if (typeof localStorage === 'undefined') return false;
            return localStorage.getItem(INGREDIENTS_HIDDEN_STORAGE_KEY) === 'true';
        } catch {
            return false;
        }
    }

    private writeIngredientsHidden(hidden: boolean): void {
        try {
            if (typeof localStorage === 'undefined') return;
            if (hidden) {
                localStorage.setItem(INGREDIENTS_HIDDEN_STORAGE_KEY, 'true');
                return;
            }
            localStorage.removeItem(INGREDIENTS_HIDDEN_STORAGE_KEY);
        } catch {
            // Brak zapisu nie może zepsuć bieżącej sesji trybu.
        }
    }

    private bindViewport(): void {
        if (typeof window.matchMedia !== 'function') {
            this.isMobileViewport.set(false);
            return;
        }
        const mediaQuery = window.matchMedia(MOBILE_VIEWPORT_QUERY);
        this.isMobileViewport.set(mediaQuery.matches);
        const onChange = (event: MediaQueryListEvent): void => {
            this.preserveIngredientsFocus();
            this.isMobileViewport.set(event.matches);
        };
        mediaQuery.addEventListener('change', onChange);
        this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', onChange));
    }

    private readMobileViewport(): boolean {
        return (
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia(MOBILE_VIEWPORT_QUERY).matches
        );
    }

    private bindReducedMotion(): void {
        if (typeof window.matchMedia !== 'function') {
            this.prefersReducedMotion.set(false);
            return;
        }
        const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
        this.prefersReducedMotion.set(mediaQuery.matches);
        const onChange = (event: MediaQueryListEvent): void => {
            this.prefersReducedMotion.set(event.matches);
        };
        mediaQuery.addEventListener('change', onChange);
        this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', onChange));
    }

    private readPrefersReducedMotion(): boolean {
        return (
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia(REDUCED_MOTION_QUERY).matches
        );
    }

    private toQuery(params: Record<string, number | undefined>): string {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined) query.set(key, String(value));
        }
        const encoded = query.toString();
        return encoded ? `?${encoded}` : '';
    }

    private formatRemaining(ms: number): string {
        const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
}
