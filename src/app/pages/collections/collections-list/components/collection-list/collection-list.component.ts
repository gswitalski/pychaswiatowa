import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { CollectionListItemDto } from '../../../../../../../shared/contracts/types';
import { CollectionCookbookCardComponent } from '../../../../../shared/components/collection-cookbook-card/collection-cookbook-card.component';

@Component({
    selector: 'pych-collection-list',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, MatTooltipModule, CollectionCookbookCardComponent],
    templateUrl: './collection-list.component.html',
    styleUrl: './collection-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionListComponent {
    /** Lista kolekcji do wyświetlenia */
    readonly collections = input.required<CollectionListItemDto[]>();

    /** Zdarzenie edycji kolekcji */
    readonly edit = output<CollectionListItemDto>();

    /** Zdarzenie usunięcia kolekcji */
    readonly delete = output<CollectionListItemDto>();

    /** Zdarzenie zmiany oznaczenia ulubionej kolekcji */
    readonly toggleFavorite = output<{
        collection: CollectionListItemDto;
        nextValue: boolean;
    }>();

    readonly savingFavoriteIds = input<ReadonlySet<number>>(new Set<number>());

    /**
     * Emituje zdarzenie edycji
     */
    onEdit(collection: CollectionListItemDto, event: Event): void {
        event.stopPropagation();
        event.preventDefault();
        this.edit.emit(collection);
    }

    /**
     * Emituje zdarzenie usunięcia
     */
    onDelete(collection: CollectionListItemDto, event: Event): void {
        event.stopPropagation();
        event.preventDefault();
        this.delete.emit(collection);
    }

    onToggleFavorite(collection: CollectionListItemDto, event: Event): void {
        event.stopPropagation();
        event.preventDefault();

        if (this.savingFavoriteIds().has(collection.id)) {
            return;
        }

        this.toggleFavorite.emit({
            collection,
            nextValue: !collection.is_favorite,
        });
    }
}
