import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { CollectionListItemDto } from '../../../../../../../shared/contracts/types';
import { SupabaseService } from '../../../../../core/services/supabase.service';

@Component({
    selector: 'pych-collection-list',
    standalone: true,
    imports: [RouterLink, MatButtonModule, MatIconModule, MatTooltipModule],
    templateUrl: './collection-list.component.html',
    styleUrl: './collection-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionListComponent {
    private readonly supabase = inject(SupabaseService);
    readonly failedCoverIds = signal<ReadonlySet<number>>(new Set<number>());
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

    private readonly canvasPaletteSize = 6;

    getCoverUrl(collection: CollectionListItemDto): string | null {
        if (!collection.cover || this.failedCoverIds().has(collection.id)) {
            return null;
        }
        if (
            collection.cover.image_path.startsWith('http://') ||
            collection.cover.image_path.startsWith('https://')
        ) {
            return collection.cover.image_path;
        }
        return this.supabase.storage.from('recipe-images').getPublicUrl(collection.cover.image_path)
            .data.publicUrl;
    }

    onCoverError(collectionId: number): void {
        this.failedCoverIds.update((ids) => new Set(ids).add(collectionId));
    }

    getCanvasPaletteIndex(name: string): number {
        let hash = 0;

        for (const character of name) {
            hash = (hash * 31 + character.charCodeAt(0)) | 0;
        }

        return Math.abs(hash) % this.canvasPaletteSize;
    }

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
