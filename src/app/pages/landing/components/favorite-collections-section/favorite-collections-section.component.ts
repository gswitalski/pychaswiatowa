import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionListItemDto } from '../../../../../../shared/contracts/types';
import { CollectionCookbookCardComponent } from '../../../../shared/components/collection-cookbook-card/collection-cookbook-card.component';
import { CollectionCoverComponent } from '../../../../shared/components/collection-cover/collection-cover.component';

@Component({
    selector: 'pych-favorite-collections-section',
    standalone: true,
    imports: [RouterLink, CollectionCoverComponent, CollectionCookbookCardComponent],
    templateUrl: './favorite-collections-section.component.html',
    styleUrl: './favorite-collections-section.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FavoriteCollectionsSectionComponent {
    readonly collections = input.required<CollectionListItemDto[]>();
}
