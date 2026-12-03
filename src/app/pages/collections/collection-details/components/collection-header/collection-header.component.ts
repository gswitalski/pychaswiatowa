import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SupabaseService } from '../../../../../core/services/supabase.service';

/**
 * Typ danych przekazywanych do nagłówka kolekcji
 */
export interface CollectionHeaderData {
    name: string;
    description: string | null;
    isFavorite: boolean;
    cover: { recipeId: number; imagePath: string } | null;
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
    private readonly supabase = inject(SupabaseService);
    /** Dane kolekcji do wyświetlenia */
    readonly collectionData = input.required<CollectionHeaderData>();
    readonly savingFavorite = input(false);
    readonly toggleFavorite = output<boolean>();
    readonly failedCoverPath = signal<string | null>(null);

    imageUrl(): string | null {
        const cover = this.collectionData().cover;
        if (!cover || this.failedCoverPath() === cover.imagePath) {
            return null;
        }
        if (cover.imagePath.startsWith('http://') || cover.imagePath.startsWith('https://')) {
            return cover.imagePath;
        }
        return this.supabase.storage.from('recipe-images').getPublicUrl(cover.imagePath).data.publicUrl;
    }

    onCoverError(): void {
        this.failedCoverPath.set(this.collectionData().cover?.imagePath ?? null);
    }

    onToggleFavorite(event: Event): void {
        event.stopPropagation();
        if (this.savingFavorite()) {
            return;
        }
        this.toggleFavorite.emit(!this.collectionData().isFavorite);
    }
}


