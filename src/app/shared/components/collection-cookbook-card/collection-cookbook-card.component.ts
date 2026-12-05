import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionListItemDto } from '../../../../../shared/contracts/types';
import { CollectionCoverComponent } from '../collection-cover/collection-cover.component';

@Component({
    selector: 'pych-collection-cookbook-card',
    standalone: true,
    imports: [RouterLink, CollectionCoverComponent],
    templateUrl: './collection-cookbook-card.component.html',
    styleUrl: './collection-cookbook-card.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionCookbookCardComponent {
    readonly collection = input.required<CollectionListItemDto>();

    private readonly canvasPaletteSize = 6;

    getCanvasPaletteIndex(name: string): number {
        let hash = 0;

        for (const character of name) {
            hash = (hash * 31 + character.charCodeAt(0)) | 0;
        }

        return Math.abs(hash) % this.canvasPaletteSize;
    }
}
