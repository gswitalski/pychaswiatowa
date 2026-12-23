import 'zone.js';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    computed,
    inject,
    signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ExploreRecipesService } from '../../../core/services/explore-recipes.service';
import { RecipesService } from '../services/recipes.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { SlugService } from '../../../shared/services/slug.service';
import { ApiError, RecipeDetailDto } from '../../../../../shared/contracts/types';

const MOBILE_VIEWPORT_QUERY = '(max-width: 768px)';

declare global {
    interface Window {
        gtag?: (...args: unknown[]) => void;
    }
}

@Component({
    selector: 'pych-cooking-mode-page',
    standalone: true,
    imports: [NgTemplateOutlet, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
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
    readonly isExplore = signal(false);
    readonly isAuthenticated = signal(false);
    readonly wakeLockUnavailable = signal(false);

    readonly recipe = signal<RecipeDetailDto | null>(null);
    readonly isLoading = signal(true);
    readonly error = signal<ApiError | null>(null);
    readonly currentItemIndex = signal(0);
    readonly tipsExpanded = signal(false);
    readonly ingredientsExpanded = signal(false);
    readonly isMobileViewport = signal(this.readMobileViewport());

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
        this.bindWakeLock();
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

    exit(): void {
        this.releaseWakeLock();
        const queryParams = this.variant ? { variant: this.variant } : {};
        void this.router.navigateByUrl(`${this.recipePath}${this.toQuery(queryParams)}`);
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
}
