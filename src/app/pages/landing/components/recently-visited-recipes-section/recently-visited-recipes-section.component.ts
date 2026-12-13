import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
    RecipeCardComponent,
    RecipeCardData,
    RecipeCardRouteType,
} from '../../../../shared/components/recipe-card/recipe-card';
import { mapRecipeListItemToCardData } from '../../../../shared/components/recipe-card/recipe-card.mapper';
import {
    RecentlyVisitedRecipeDto,
    RecipeVisibility,
} from '../../../../../../shared/contracts/types';

/**
 * Model karty w sekcji: dane karty oraz sposób jej routingu i oznaczenia.
 */
export interface RecentlyVisitedCardViewModel {
    card: RecipeCardData;
    routeType: RecipeCardRouteType;
    isOwner: boolean;
    visibility: RecipeVisibility | null;
}

/**
 * Sekcja „Ostatnio odwiedzone” na stronie głównej zalogowanego użytkownika.
 * Komponent czysto prezentacyjny: stan ładowania i ponowienia trzyma strona nadrzędna.
 */
@Component({
    selector: 'pych-recently-visited-recipes-section',
    standalone: true,
    imports: [MatButtonModule, RecipeCardComponent],
    templateUrl: './recently-visited-recipes-section.component.html',
    styleUrl: './recently-visited-recipes-section.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentlyVisitedRecipesSectionComponent {
    /** Ostatnio odwiedzone przepisy (0–4). */
    readonly recent = input<RecentlyVisitedRecipeDto[]>([]);

    /** Najczęściej odwiedzane przepisy (0–4), bez powtórzeń z `recent`. */
    readonly frequent = input<RecentlyVisitedRecipeDto[]>([]);

    /** Komunikat błędu odczytu (null = brak błędu). */
    readonly errorMessage = input<string | null>(null);

    /** Czy trwa ponowienie odczytu po błędzie. */
    readonly isRetrying = input<boolean>(false);

    /** Emitowane po kliknięciu „Spróbuj ponownie”. */
    readonly retry = output<void>();

    protected readonly recentItems = computed(() => this.recent().map((dto) => this.toViewModel(dto)));
    protected readonly frequentItems = computed(() =>
        this.frequent().map((dto) => this.toViewModel(dto)),
    );

    protected onRetry(): void {
        this.retry.emit();
    }

    private toViewModel(dto: RecentlyVisitedRecipeDto): RecentlyVisitedCardViewModel {
        return {
            card: mapRecipeListItemToCardData(dto),
            routeType: dto.is_owner ? 'private' : 'public',
            isOwner: dto.is_owner,
            visibility: dto.is_owner ? dto.visibility : null,
        };
    }
}
