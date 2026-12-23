import 'zone.js';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    WritableSignal,
    computed,
    inject,
    signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { RecipesService } from '../services/recipes.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { SlugService } from '../../../shared/services/slug.service';
import { ApiError, RecipeDetailDto } from '../../../../../shared/contracts/types';
import { parseStepTimes } from './cooking-mode-time-parser';

const MOBILE_VIEWPORT_QUERY = '(max-width: 768px)';
const INGREDIENTS_HIDDEN_STORAGE_KEY = 'pycha:cooking-mode:ingredients-hidden';
const TIMER_LIMIT = 5;
const TIMER_TICK_MS = 250;
const TIMER_LIMIT_MESSAGE = 'Możesz mieć maksymalnie 5 timerów.';
const TIMER_DURATION_ERROR = 'Podaj czas większy od zera.';
const TIMER_VIBRATE_PATTERN = [180, 80, 180];
const TIMER_SOUND_SRC =
    'data:audio/wav;base64,UklGRmQLAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUALAAAAAIMAkgEaAi4BxP7z+3L6nvuM/7QEhgiwCG4EN/1L9jrzFvYy/iUINw+fD3sIjfw18QDs+e/0+8oKkhXTFkoNy/zB7NvkWenX+JoMghs4Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAABmFG8fChzICx32++RB4Bjq/v3PEv4e9BygDQv4HeYQ4Kzo/fslEW8ewB1qDwH6WOcA4FjnAfpqD8Adbx4lEf37rOgQ4B3mC/igDfQc/h7PEv79GOpB4PvkHfbICwocbx9mFAAAmuuR4PbjOPTjCQUbvx/oFQICMe0C4QzjYPL1B+MZ8B9UFwME2+6R4UDilvD/BagYACCoGP8FlvBA4pHh2+4DBFQX8B/jGfUHYPIM4wLhMe0CAugVvx8FG+MJOPT245HgmusAAGYUbx8KHMgLHfb75EHgGOr+/c8S/h70HKANC/gd5hDgrOj9+yURbx7AHWoPAfpY5wDgWOcB+moPwB1vHiUR/fus6BDgHeYL+KAN9Bz+Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAABmFG8fChzICx32++RB4Bjq/v3PEv4e9BygDQv4HeYQ4Kzo/fslEW8ewB1qDwH6WOcA4FjnAfpqD8Adbx4lEf37rOgQ4B3mC/igDfQc/h7PEv79GOpB4PvkHfbICwocbx9mFAAAmuuR4PbjOPTjCQUbvx/oFQICMe0C4QzjYPL1B+MZ8B9UFwME2+6R4UDilvD/BagYACCoGP8FlvBA4pHh2+4DBFQX8B/jGfUHYPIM4wLhMe0CAugVvx8FG+MJOPT245HgmusAAGYUbx8KHMgLHfb75EHgGOr+/c8S/h70HKANC/gd5hDgrOj9+yURbx7AHWoPAfpY5wDgWOcB+moPwB1vHiUR/fus6BDgHeYL+KAN9Bz+Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAABmFG8fChzICx32++RB4Bjq/v3PEv4e9BygDQv4HeYQ4Kzo/fslEW8ewB1qDwH6WOcA4FjnAfpqD8Adbx4lEf37rOgQ4B3mC/igDfQc/h7PEv79GOpB4PvkHfbICwocbx9mFAAAmuuR4PbjOPTjCQUbvx/oFQICMe0C4QzjYPL1B+MZ8B9UFwME2+6R4UDilvD/BagYACCoGP8FlvBA4pHh2+4DBFQX8B/jGfUHYPIM4wLhMe0CAugVvx8FG+MJOPT245HgmusAAGYUbx8KHMgLHfb75EHgGOr+/c8S/h70HKANC/gd5hDgrOj9+yURbx7AHWoPAfpY5wDgWOcB+moPwB1vHiUR/fus6BDgHeYL+KAN9Bz+Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAADjE9wd8BmaCln3CenP5Xrucf4bDngWRBQyCdT60u/X7Jbyy/0ACTcPIg7wBnT9I/YA9F/3Df6gBC8InAfcAzP/6/s2+8T8NP8GAXMBxgA=';

export type CookingTimerStatus = 'running' | 'paused' | 'finished';

interface TimerSuggestion {
    id: string;
    fragment: string;
    timeLabel: string;
    name: WritableSignal<string>;
    duration: WritableSignal<string>;
    error: WritableSignal<string | null>;
}

export interface CookingTimer {
    id: string;
    name: string;
    remainingMs: number;
    status: CookingTimerStatus;
    startedAt: number | null;
    finishedSignalPlayed: boolean;
    soundFailed: boolean;
    vibrationFailed: boolean;
}

declare global {
    interface Window {
        gtag?: (...args: unknown[]) => void;
    }
}

@Component({
    selector: 'pych-cooking-exit-dialog',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule],
    template: `
        <h2 mat-dialog-title id="cooking-exit-title">Wyjść z trybu gotowania?</h2>
        <mat-dialog-content>
            Na liście są timery. Po wyjściu zostaną usunięte.
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-stroked-button type="button" (click)="dialogRef.close(false)">Anuluj</button>
            <button mat-flat-button type="button" (click)="dialogRef.close(true)">Wyjdź</button>
        </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookingExitDialogComponent {
    readonly dialogRef = inject(MatDialogRef<CookingExitDialogComponent, boolean>);
}

@Component({
    selector: 'pych-cooking-mode-page',
    standalone: true,
    imports: [
        NgTemplateOutlet,
        MatButtonModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule,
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
    private readonly destroyRef = inject(DestroyRef);
    private readonly dialog = inject(MatDialog);
    private requestId = 0;
    private recipePath = '';
    private variant: number | undefined;
    private sessionId = '';
    private readonly hasDetailOrigin = history.state?.cookingOrigin === true;
    private historyInitialized = false;
    private wakeLockSentinel: WakeLockSentinel | null = null;
    private wakeLockRequestInFlight = false;
    private wakeLockRequestId = 0;
    private wakeLockSessionActive = false;
    private wakeLockDestroyed = false;
    private timerSeq = 0;
    private timerTickHandle: ReturnType<typeof setInterval> | null = null;
    private timerDestroyed = false;
    private exitDialogRef: MatDialogRef<CookingExitDialogComponent, boolean> | null = null;
    private suppressFinishSignals = false;
    readonly isExplore = signal(false);
    readonly isAuthenticated = signal(false);
    readonly wakeLockUnavailable = signal(false);

    readonly recipe = signal<RecipeDetailDto | null>(null);
    readonly isLoading = signal(true);
    readonly error = signal<ApiError | null>(null);
    readonly currentItemIndex = signal(0);
    readonly tipsExpanded = signal(false);
    readonly ingredientsExpanded = signal(false);
    readonly ingredientsHidden = signal(this.readIngredientsHidden());
    readonly isMobileViewport = signal(this.readMobileViewport());
    readonly timers = signal<CookingTimer[]>([]);
    readonly timerName = signal('');
    readonly timerDuration = signal('');
    readonly timerDurationError = signal<string | null>(null);
    readonly timerLimitMessage = signal<string | null>(null);
    readonly clockMs = signal(Date.now());
    readonly timerLimitReached = computed(() => this.timers().length >= TIMER_LIMIT);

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
            name: signal(fragment),
            duration: signal(String(seconds)),
            error: signal<string | null>(null),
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

    ngOnInit(): void {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        const slug = this.route.snapshot.paramMap.get('slug');
        this.variant = this.parseVariant(this.route.snapshot.queryParamMap.get('variant'));
        const isExplore = this.route.snapshot.data['cookingContext'] === 'explore';
        this.isExplore.set(isExplore);
        this.sessionId = `${Date.now()}-${Math.random()}`;
        this.recipePath = `${isExplore ? '/explore/recipes' : '/recipes'}/${id}-${slug ?? 'przepis'}`;
        if (!Number.isInteger(id) || id <= 0) {
            this.setError({ status: 400, message: 'Nieprawidłowy adres' });
            return;
        }

        void this.checkAuthStatus();
        this.bindViewport();
        this.bindIngredientsStorage();
        this.bindWakeLock();
        this.bindTimers();
        this.loadRecipe(id, isExplore, slug);
        this.destroyRef.onDestroy(() => window.removeEventListener('popstate', this.onPopState));
        window.addEventListener('popstate', this.onPopState);
    }

    private loadRecipe(id: number, isExplore: boolean, slug: string | null): void {
        const requestId = ++this.requestId;
        const request = isExplore
            ? this.exploreRecipesService.getExploreRecipeById(id, this.variant, { recordVisit: false })
            : this.recipesService.getRecipeById(id, this.variant, { recordVisit: false });
        request.subscribe({
            next: (recipe) => {
                if (requestId !== this.requestId) return;
                const resolvedId =
                    recipe.variant_resolution?.reason === 'VARIANT_DELETED' && recipe.id !== id
                        ? recipe.id
                        : id;
                const expectedSlug = this.slugService.slugify(recipe.name ?? 'przepis');
                const effectiveVariant = recipe.variant_resolution ? undefined : this.variant;
                this.variant = effectiveVariant;
                this.recipePath = `${isExplore ? '/explore/recipes' : '/recipes'}/${resolvedId}-${expectedSlug}`;
                if (slug !== expectedSlug || resolvedId !== id) {
                    void this.router.navigateByUrl(`${this.recipePath}/cooking${this.toQuery(
                        effectiveVariant ? { variant: effectiveVariant } : {},
                    )}`, { replaceUrl: true });
                    return;
                }
                this.recipe.set(recipe);
                this.isLoading.set(false);
                this.initializeHistory();
                if (!this.hasItems()) {
                    this.releaseWakeLock();
                    this.exit();
                    return;
                }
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

    private readonly onPopState = (event: PopStateEvent): void => {
        const index = event.state?.cookingIndex;
        if (
            event.state?.cookingSession !== this.sessionId ||
            event.state?.cookingSentinel === true ||
            !Number.isInteger(index) ||
            index < 0 ||
            index >= this.totalItems()
        ) {
            if (this.timers().length > 0) {
                this.restoreCookingHistory();
                this.openExitConfirm();
                return;
            }
            window.setTimeout(() => this.exit(), 0);
            return;
        }
        this.currentItemIndex.set(index);
        this.tipsExpanded.set(false);
    };

    private initializeHistory(): void {
        if (this.historyInitialized) return;
        this.historyInitialized = true;
        const initialState = {
            ...history.state,
            cookingSession: this.sessionId,
            cookingIndex: 0,
            cookingSentinel: false,
        };
        if (this.hasDetailOrigin) {
            history.replaceState(initialState, '', window.location.href);
            return;
        }
        history.replaceState(
            { cookingSession: this.sessionId, cookingIndex: -1, cookingSentinel: true },
            '',
            window.location.href,
        );
        history.pushState(initialState, '', window.location.href);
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
        this.retryWakeLockAfterInteraction();
        if (this.timers().length === 0) {
            this.exit();
            return;
        }
        this.openExitConfirm();
    }

    exit(): void {
        this.closeExitConfirm(false);
        this.clearTimers();
        this.releaseWakeLock();
        const queryParams = this.variant ? { variant: this.variant } : {};
        void this.router.navigateByUrl(`${this.recipePath}${this.toQuery(queryParams)}`);
    }

    onTimerNameInput(event: Event): void {
        this.timerName.set((event.target as HTMLInputElement).value);
    }

    onTimerDurationInput(event: Event): void {
        this.timerDuration.set((event.target as HTMLInputElement).value);
        this.timerDurationError.set(null);
    }

    addTimer(): void {
        if (!this.startTimer(this.timerName(), this.timerDuration(), this.timerDurationError)) return;
        this.timerName.set('');
        this.timerDuration.set('');
    }

    startSuggestedTimer(card: TimerSuggestion): void {
        this.startTimer(card.name(), card.duration(), card.error);
    }

    private startTimer(name: string, duration: string, error: WritableSignal<string | null>): boolean {
        this.retryWakeLockAfterInteraction();
        this.unlockTimerAudio();
        if (this.timerLimitReached()) {
            this.timerLimitMessage.set(TIMER_LIMIT_MESSAGE);
            return false;
        }
        const remainingMs = Math.round(Number(duration) * 1000);
        if (!Number.isSafeInteger(remainingMs) || remainingMs <= 0) {
            error.set(TIMER_DURATION_ERROR);
            return false;
        }
        error.set(null);
        this.timerLimitMessage.set(null);
        const now = Date.now();
        const timer: CookingTimer = {
            id: `timer-${++this.timerSeq}`,
            name: name.trim() || `Krok ${this.currentNumber()}`,
            remainingMs,
            status: 'running',
            startedAt: now,
            finishedSignalPlayed: false,
            soundFailed: false,
            vibrationFailed: false,
        };
        this.timers.update((list) => [...list, timer]);
        this.clockMs.set(now);
        this.ensureTimerTick();
        return true;
    }

    pauseTimer(id: string): void {
        this.retryWakeLockAfterInteraction();
        const now = Date.now();
        this.timers.update((list) =>
            list.map((timer) => {
                if (timer.id !== id || timer.status !== 'running') return timer;
                return {
                    ...timer,
                    status: 'paused',
                    remainingMs: this.remainingOf(timer, now),
                    startedAt: null,
                };
            }),
        );
        this.clockMs.set(now);
        this.ensureTimerTick();
    }

    resumeTimer(id: string): void {
        this.retryWakeLockAfterInteraction();
        const now = Date.now();
        this.timers.update((list) =>
            list.map((timer) => {
                if (timer.id !== id || timer.status !== 'paused') return timer;
                return { ...timer, status: 'running', startedAt: now };
            }),
        );
        this.clockMs.set(now);
        this.ensureTimerTick();
    }

    stopTimer(id: string): void {
        this.retryWakeLockAfterInteraction();
        this.timers.update((list) => list.filter((timer) => timer.id !== id));
        if (this.timers().length < TIMER_LIMIT) {
            this.timerLimitMessage.set(null);
        }
        this.ensureTimerTick();
    }

    remainingLabel(timer: CookingTimer): string {
        return this.formatRemaining(this.remainingOf(timer, this.clockMs()));
    }

    statusLabel(timer: CookingTimer): string {
        if (timer.status === 'paused') return 'Wstrzymany';
        if (timer.status === 'finished') return 'Zakończony';
        return 'Działa';
    }

    private setStep(index: number): void {
        this.currentItemIndex.set(index);
        this.tipsExpanded.set(false);
        history.pushState({ cookingSession: this.sessionId, cookingIndex: index }, '', window.location.href);
    }

    private setError(error: ApiError): void {
        this.releaseWakeLock();
        this.isLoading.set(false);
        this.error.set(error);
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

    private toQuery(params: Record<string, number | undefined>): string {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined) query.set(key, String(value));
        }
        const encoded = query.toString();
        return encoded ? `?${encoded}` : '';
    }

    private bindTimers(): void {
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', this.onTimerVisibilityChange);
        }
        this.destroyRef.onDestroy(() => {
            this.timerDestroyed = true;
            this.stopTimerTick();
            this.closeExitConfirm(false);
            if (typeof document !== 'undefined') {
                document.removeEventListener('visibilitychange', this.onTimerVisibilityChange);
            }
        });
    }

    private readonly onTimerVisibilityChange = (): void => {
        if (this.timerDestroyed) return;
        if (typeof document === 'undefined') return;
        if (document.visibilityState !== 'visible') {
            this.syncRunningTimers();
            return;
        }
        this.suppressFinishSignals = true;
        this.syncRunningTimers();
        this.suppressFinishSignals = false;
        this.clockMs.set(Date.now());
        this.ensureTimerTick();
    };

    private readonly onTimerTick = (): void => {
        if (this.timerDestroyed) return;
        this.clockMs.set(Date.now());
        this.syncRunningTimers();
    };

    private ensureTimerTick(): void {
        const hasRunning = this.timers().some((timer) => timer.status === 'running');
        if (!hasRunning || this.timerDestroyed) {
            this.stopTimerTick();
            return;
        }
        if (this.timerTickHandle !== null) return;
        this.timerTickHandle = setInterval(this.onTimerTick, TIMER_TICK_MS);
    }

    private stopTimerTick(): void {
        if (this.timerTickHandle === null) return;
        clearInterval(this.timerTickHandle);
        this.timerTickHandle = null;
    }

    private remainingOf(timer: CookingTimer, now: number): number {
        if (timer.status !== 'running' || timer.startedAt === null) {
            return Math.max(0, timer.remainingMs);
        }
        return Math.max(0, timer.remainingMs - (now - timer.startedAt));
    }

    private syncRunningTimers(): void {
        const now = Date.now();
        const allowSignals = this.canPlayFinishSignals();
        let changed = false;
        const finishedIds: string[] = [];
        const next = this.timers().map((timer) => {
            if (timer.status !== 'running') return timer;
            if (this.remainingOf(timer, now) > 0) return timer;
            changed = true;
            if (allowSignals && !timer.finishedSignalPlayed) {
                finishedIds.push(timer.id);
            }
            return {
                ...timer,
                remainingMs: 0,
                status: 'finished' as const,
                startedAt: null,
                finishedSignalPlayed: true,
            };
        });
        this.clockMs.set(now);
        if (!changed) return;
        this.timers.set(next);
        for (const id of finishedIds) {
            this.playFinishSignals(id);
        }
        this.ensureTimerTick();
    }

    private canPlayFinishSignals(): boolean {
        if (this.suppressFinishSignals) return false;
        if (typeof document === 'undefined') return true;
        return document.visibilityState === 'visible';
    }

    private playFinishSignals(timerId: string): void {
        if (!this.tryStartFinishSound(timerId)) {
            this.markSignalFailure(timerId, 'sound');
        }
        if (!this.tryVibrate()) {
            this.markSignalFailure(timerId, 'vibration');
        }
    }

    private tryStartFinishSound(timerId: string): boolean {
        try {
            if (typeof Audio !== 'function') return false;
            const audio = new Audio(TIMER_SOUND_SRC);
            const playResult = audio.play();
            if (playResult && typeof playResult.then === 'function') {
                void playResult.catch(() => this.markSignalFailure(timerId, 'sound'));
            }
            return true;
        } catch {
            return false;
        }
    }

    private tryVibrate(): boolean {
        try {
            if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
                return false;
            }
            return navigator.vibrate(TIMER_VIBRATE_PATTERN) === true;
        } catch {
            return false;
        }
    }

    private markSignalFailure(timerId: string, kind: 'sound' | 'vibration'): void {
        this.timers.update((list) =>
            list.map((timer) => {
                if (timer.id !== timerId || timer.status !== 'finished') return timer;
                if (kind === 'sound') return { ...timer, soundFailed: true };
                return { ...timer, vibrationFailed: true };
            }),
        );
    }

    private unlockTimerAudio(): void {
        try {
            if (typeof Audio !== 'function') return;
            const audio = new Audio(TIMER_SOUND_SRC);
            audio.muted = true;
            const playResult = audio.play();
            if (playResult && typeof playResult.then === 'function') {
                void playResult
                    .then(() => {
                        audio.pause();
                    })
                    .catch(() => undefined);
            }
        } catch {
            // Gest dodania tylko odblokowuje późniejszy sygnał.
        }
    }

    private formatRemaining(ms: number): string {
        const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    private openExitConfirm(): void {
        if (this.exitDialogRef) return;
        this.exitDialogRef = this.dialog.open(CookingExitDialogComponent, {
            disableClose: true,
            autoFocus: 'dialog',
            ariaLabelledBy: 'cooking-exit-title',
        });
        this.exitDialogRef.afterClosed().subscribe((confirmed) => {
            this.exitDialogRef = null;
            if (confirmed === true) {
                this.exit();
                return;
            }
        });
    }

    private closeExitConfirm(confirmed: boolean): void {
        if (!this.exitDialogRef) return;
        const dialogRef = this.exitDialogRef;
        this.exitDialogRef = null;
        dialogRef.close(confirmed);
    }

    private restoreCookingHistory(): void {
        history.pushState(
            {
                cookingSession: this.sessionId,
                cookingIndex: this.currentItemIndex(),
                cookingSentinel: false,
            },
            '',
            window.location.href,
        );
    }

    private clearTimers(): void {
        this.timers.set([]);
        this.timerName.set('');
        this.timerDuration.set('');
        this.timerDurationError.set(null);
        this.timerLimitMessage.set(null);
        this.stopTimerTick();
    }
}
