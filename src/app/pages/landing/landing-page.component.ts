import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of, take } from 'rxjs';
import { HeroComponent } from './components/hero/hero.component';
import { PublicRecipesSearchComponent } from './components/public-recipes-search/public-recipes-search';
import { PublicRecipesSectionComponent } from './components/public-recipes-section/public-recipes-section';
import { RecipeCardData } from '../../shared/components/recipe-card/recipe-card';
import {
    PublicRecipesService,
    GetPublicRecipesParams,
} from '../../core/services/public-recipes.service';
import { PublicRecipeListItemDto } from '../../../../shared/contracts/types';
import { mapPublicRecipeToCardData } from '../../shared/components/recipe-card/recipe-card.mapper';
import { AuthService } from '../../core/services/auth.service';
import { CollectionsApiService } from '../../core/services/collections-api.service';
import { CollectionListItemDto } from '../../../../shared/contracts/types';
import { FavoriteCollectionsSectionComponent } from './components/favorite-collections-section/favorite-collections-section.component';
import { PromotedCookbooksSectionComponent } from './components/promoted-cookbooks-section/promoted-cookbooks-section.component';
import { PromotedCookbooksService } from '../../core/services/promoted-cookbooks.service';
import { PublicPromotedCookbookDto } from '../../../../shared/contracts/types';
import { RecentlyVisitedRecipeDto } from '../../../../shared/contracts/types';
import { RecentlyVisitedRecipesSectionComponent } from './components/recently-visited-recipes-section/recently-visited-recipes-section.component';
import { RecentlyVisitedRecipesService } from '../../core/services/recently-visited-recipes.service';

const RECENTLY_VISITED_ERROR_MESSAGE = 'Nie udało się pobrać ostatnio odwiedzanych przepisów';

/**
 * Stan sekcji „Ostatnio odwiedzane przepisy”
 */
interface RecentlyVisitedState {
    status: 'idle' | 'loading' | 'ready' | 'error';
    recent: RecentlyVisitedRecipeDto[];
    frequent: RecentlyVisitedRecipeDto[];
    errorMessage: string | null;
    retrying: boolean;
}

/**
 * Klucze sekcji na landing page
 */
type LandingSectionKey = 'newest' | 'tryRandom' | 'featured' | 'seasonal';

/**
 * Stan asynchroniczny dla sekcji
 */
interface AsyncSectionState<T> {
    data: T;
    isLoading: boolean;
    errorMessage: string | null;
}

/**
 * Konfiguracja sekcji na landing page
 */
interface LandingSectionConfig {
    key: LandingSectionKey;
    title: string;
    query: GetPublicRecipesParams;
}

/**
 * Główny komponent landing page.
 * Wyświetla hero, wyszukiwarkę i sekcje z kuratorowanymi listami publicznych przepisów.
 *
 * Na landing page wyszukiwarka nie pokazuje wyników bezpośrednio (showResults=false),
 * ale nawiguje do /explore z parametrem q.
 */
@Component({
    selector: 'pych-landing-page',
    standalone: true,
    imports: [
        HeroComponent,
        PublicRecipesSearchComponent,
        PublicRecipesSectionComponent,
        RouterLink,
        MatButtonModule,
        MatIconModule,
        FavoriteCollectionsSectionComponent,
        PromotedCookbooksSectionComponent,
        RecentlyVisitedRecipesSectionComponent,
    ],
    templateUrl: './landing-page.component.html',
    styleUrl: './landing-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPageComponent implements OnInit {
    private readonly router = inject(Router);
    private readonly publicRecipesService = inject(PublicRecipesService);
    private readonly authService = inject(AuthService);
    private readonly collectionsApiService = inject(CollectionsApiService);
    private readonly promotedCookbooksService = inject(PromotedCookbooksService);
    private readonly recentlyVisitedService = inject(RecentlyVisitedRecipesService);

    readonly isAuthenticated = this.authService.isAuthenticated;
    readonly recentlyVisited = signal<RecentlyVisitedState>({
        status: 'idle',
        recent: [],
        frequent: [],
        errorMessage: null,
        retrying: false,
    });
    /** Sekcja jest widoczna tylko z danymi albo z błędem (bez szkieletu i pustego stanu). */
    readonly showRecentlyVisited = computed(() => {
        const state = this.recentlyVisited();
        return state.status === 'error' || state.recent.length + state.frequent.length > 0;
    });
    readonly favoriteCollections = signal<CollectionListItemDto[] | null>(null);
    readonly promotedCookbooks = signal<{
        data: PublicPromotedCookbookDto[];
        isLoading: boolean;
        errorMessage: string | null;
    }>({
        data: [],
        isLoading: true,
        errorMessage: null,
    });
    readonly showPremiumPromotion = computed(
        () => !this.authService.isAuthenticated() || this.authService.appRole() === 'user',
    );

    /**
     * Konfiguracja sekcji z różnymi sortowaniami
     * (MVP: używamy różnych kombinacji sort/page dla symulacji kuratorowanych list)
     */
    private readonly sectionsConfig: LandingSectionConfig[] = [
        {
            key: 'newest',
            title: 'Najnowsze przepisy',
            query: { page: 1, limit: 16, sort: 'created_at.desc' },
        },
        // {
        //     key: 'featured',
        //     title: 'Polecane',
        //     query: { page: 2, limit: 8, sort: 'created_at.desc' },
        // },
        // {
        //     key: 'seasonal',
        //     title: 'Sezonowe',
        //     query: { page: 1, limit: 8, sort: 'name.asc' },
        // },
    ];

    /**
     * Stan sekcji przechowywany w signal
     */
    sectionsState = signal<Record<LandingSectionKey, AsyncSectionState<RecipeCardData[]>>>({
        newest: { data: [], isLoading: true, errorMessage: null },
        tryRandom: { data: [], isLoading: true, errorMessage: null },
        featured: { data: [], isLoading: true, errorMessage: null },
        seasonal: { data: [], isLoading: true, errorMessage: null },
    });

    private newestRequestId = 0;
    private tryRandomRequestId = 0;
    private recentlyVisitedRequestId = 0;

    ngOnInit(): void {
        this.loadAllSections();
        this.loadRecentlyVisited();
        this.loadFavoriteCollections();
        this.loadPromotedCookbooks();
    }

    /**
     * Ponawia odczyt sekcji „Ostatnio odwiedzane przepisy” (bez wpływu na inne sekcje)
     */
    onRecentlyVisitedRetry(): void {
        this.loadRecentlyVisited(true);
    }

    private loadRecentlyVisited(isRetry = false): void {
        if (!this.authService.isAuthenticated()) {
            return;
        }

        const requestId = ++this.recentlyVisitedRequestId;

        this.recentlyVisited.update((state) => ({
            ...state,
            status: isRetry ? state.status : 'loading',
            retrying: isRetry,
        }));

        this.recentlyVisitedService
            .getRecentlyVisited()
            .pipe(
                take(1),
                catchError(() => {
                    if (requestId !== this.recentlyVisitedRequestId) {
                        return of(null);
                    }

                    this.recentlyVisited.update((state) => ({
                        ...state,
                        status: 'error',
                        errorMessage: RECENTLY_VISITED_ERROR_MESSAGE,
                        retrying: false,
                    }));
                    return of(null);
                }),
            )
            .subscribe((response) => {
                if (!response || requestId !== this.recentlyVisitedRequestId) {
                    return;
                }

                this.recentlyVisited.set({
                    status: 'ready',
                    recent: response.recent ?? [],
                    frequent: response.frequent ?? [],
                    errorMessage: null,
                    retrying: false,
                });
            });
    }

    private loadFavoriteCollections(): void {
        if (!this.authService.isAuthenticated()) {
            return;
        }

        this.collectionsApiService
            .getCollections()
            .pipe(
                take(1),
                catchError(() => {
                    this.favoriteCollections.set([]);
                    return of(null);
                }),
            )
            .subscribe((collections) => {
                if (!collections) {
                    return;
                }

                this.favoriteCollections.set(collections.filter((collection) => collection.is_favorite));
            });
    }

    /**
     * Obsługa submitu wyszukiwania - nawigacja do /explore z parametrem q
     */
    onSearchSubmit(query: string): void {
        // Nawigacja do /explore z parametrem q (jeśli niepuste)
        const queryParams = query ? { q: query } : {};
        this.router.navigate(['/explore'], { queryParams });
    }

    /**
     * Obsługa retry dla konkretnej sekcji
     */
    onSectionRetry(sectionKey: LandingSectionKey): void {
        if (sectionKey === 'tryRandom') {
            this.loadTryRandom(this.getNewestRecipeIds());
            return;
        }

        this.loadSection(sectionKey);
    }

    /**
     * Pobiera tytuł sekcji na podstawie klucza
     */
    getSectionTitle(key: LandingSectionKey): string {
        return this.sectionsConfig.find((s) => s.key === key)?.title ?? '';
    }

    /**
     * Ładuje wszystkie sekcje równolegle
     */
    private loadAllSections(): void {
        this.loadSection('newest');
    }

    private loadPromotedCookbooks(): void {
        this.promotedCookbooksService
            .getPromotedCookbooks()
            .pipe(
                take(1),
                catchError((error) => {
                    this.promotedCookbooks.set({
                        data: [],
                        isLoading: false,
                        errorMessage: error?.message || 'Nie udało się pobrać książek kucharskich',
                    });
                    return of(null);
                }),
            )
            .subscribe((response) => {
                if (!response) {
                    return;
                }

                this.promotedCookbooks.set({
                    data: response.data,
                    isLoading: false,
                    errorMessage: null,
                });
            });
    }

    /**
     * Ładuje dane dla pojedynczej sekcji
     */
    private loadSection(sectionKey: LandingSectionKey): void {
        const config = this.sectionsConfig.find((s) => s.key === sectionKey);
        if (!config) return;

        // Ustaw stan loading, ale zachowaj poprzednie dane (zasada "keep previous data visible")
        this.sectionsState.update((state) => ({
            ...state,
            [sectionKey]: {
                ...state[sectionKey],
                isLoading: true,
                errorMessage: null,
            },
        }));

        // Pobierz dane z API
        const requestId = ++this.newestRequestId;

        this.publicRecipesService
            .getPublicRecipes(config.query)
            .pipe(
                take(1),
                catchError((error) => {
                    if (requestId !== this.newestRequestId) {
                        return of(null);
                    }

                    // Obsługa błędu
                    this.sectionsState.update((state) => ({
                        ...state,
                        [sectionKey]: {
                            data: state[sectionKey].data, // Zachowaj poprzednie dane
                            isLoading: false,
                            errorMessage: error?.message || 'Nie udało się pobrać przepisów',
                        },
                    }));
                    this.loadTryRandom(this.getNewestRecipeIds());
                    return of(null);
                }),
            )
            .subscribe((response) => {
                if (!response || requestId !== this.newestRequestId) return;

                // Mapowanie DTO na RecipeCardData
                const recipes = response.data.map((dto) => this.mapToCardData(dto));

                // Aktualizuj stan z nowymi danymi
                this.sectionsState.update((state) => ({
                    ...state,
                    [sectionKey]: {
                        data: recipes,
                        isLoading: false,
                        errorMessage: null,
                    },
                }));
                this.loadTryRandom(recipes.map((recipe) => recipe.id));
            });
    }

    private loadTryRandom(excludeIds: number[]): void {
        const requestId = ++this.tryRandomRequestId;

        this.sectionsState.update((state) => ({
            ...state,
            tryRandom: {
                ...state.tryRandom,
                isLoading: true,
                errorMessage: null,
            },
        }));

        this.publicRecipesService
            .getTryRandomRecipes(excludeIds)
            .pipe(
                take(1),
                catchError((error) => {
                    if (requestId !== this.tryRandomRequestId) {
                        return of(null);
                    }

                    this.sectionsState.update((state) => ({
                        ...state,
                        tryRandom: {
                            data: state.tryRandom.data,
                            isLoading: false,
                            errorMessage: error?.message || 'Nie udało się pobrać przepisów',
                        },
                    }));
                    return of(null);
                }),
            )
            .subscribe((response) => {
                if (!response || requestId !== this.tryRandomRequestId) return;

                const recipes = response.data.map((dto) => this.mapToCardData(dto));
                this.sectionsState.update((state) => ({
                    ...state,
                    tryRandom: {
                        data: recipes,
                        isLoading: false,
                        errorMessage: null,
                    },
                }));
            });
    }

    private getNewestRecipeIds(): number[] {
        return this.sectionsState().newest.data.map((recipe) => recipe.id);
    }

    shouldRenderSection(sectionKey: LandingSectionKey): boolean {
        const state = this.sectionsState()[sectionKey];
        return state.isLoading || Boolean(state.errorMessage) || state.data.length > 0;
    }

    /**
     * Mapuje DTO na RecipeCardData
     */
    private mapToCardData(dto: PublicRecipeListItemDto): RecipeCardData {
        return {
            ...mapPublicRecipeToCardData(dto, dto.category?.name ?? null, false),
            slug: this.slugify(dto.name),
        };
    }

    /**
     * Generuje slug z nazwy przepisu (prosty variant)
     */
    private slugify(text: string): string {
        return text
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '') // usuń znaki specjalne
            .replace(/[\s_-]+/g, '-') // zamień spacje/podkreślenia na myślniki
            .replace(/^-+|-+$/g, ''); // usuń myślniki z początku/końca
    }
}
