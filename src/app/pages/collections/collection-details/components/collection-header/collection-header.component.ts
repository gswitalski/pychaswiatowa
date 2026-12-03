import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';

/**
 * Typ danych przekazywanych do nagłówka kolekcji
 */
export interface CollectionHeaderData {
    name: string;
    description: string | null;
    isFavorite: boolean;
}

@Component({
    selector: 'pych-collection-header',
    standalone: true,
    imports: [MatIconModule, MatButtonModule, MatTooltipModule],
    templateUrl: './collection-header.component.html',
    styleUrl: './collection-header.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionHeaderComponent {
    /** Dane kolekcji do wyświetlenia */
    readonly collectionData = input.required<CollectionHeaderData>();
    readonly savingFavorite = input(false);
    readonly toggleFavorite = output<boolean>();

    onToggleFavorite(event: Event): void {
        event.stopPropagation();
        if (this.savingFavorite()) {
            return;
        }
        this.toggleFavorite.emit(!this.collectionData().isFavorite);
    }
}


