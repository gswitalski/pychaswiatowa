import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    effect,
    input,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { CollectionListItemDto } from '../../../../../../shared/contracts/types';
import { CollectionCookbookCardComponent } from '../../../../shared/components/collection-cookbook-card/collection-cookbook-card.component';
import { CollectionCoverComponent } from '../../../../shared/components/collection-cover/collection-cover.component';

@Component({
    selector: 'pych-favorite-collections-section',
    standalone: true,
    imports: [
        RouterLink,
        MatButtonModule,
        MatIconModule,
        CollectionCoverComponent,
        CollectionCookbookCardComponent,
    ],
    templateUrl: './favorite-collections-section.component.html',
    styleUrl: './favorite-collections-section.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(window:resize)': 'updateScrollState()',
    },
})
export class FavoriteCollectionsSectionComponent implements AfterViewInit {
    private readonly scrollOverlapPx = 48;
    private readonly scrollEdgePx = 2;
    private readonly wideScroller = viewChild<ElementRef<HTMLElement>>('wideScroller');

    readonly collections = input.required<CollectionListItemDto[]>();
    readonly canScrollLeft = signal(false);
    readonly canScrollRight = signal(false);

    constructor() {
        effect(() => {
            this.collections();
            untracked(() => queueMicrotask(() => this.updateScrollState()));
        });
    }

    public ngAfterViewInit(): void {
        this.updateScrollState();
    }

    public scrollWide(direction: 'left' | 'right'): void {
        const element = this.wideScroller()?.nativeElement;
        if (!element) {
            return;
        }

        const distance = element.clientWidth - this.scrollOverlapPx;
        if (distance <= 0) {
            return;
        }

        const sign = direction === 'left' ? -1 : 1;
        element.scrollBy({ left: sign * distance, behavior: 'smooth' });
    }

    public updateScrollState(): void {
        const element = this.wideScroller()?.nativeElement;
        if (!element) {
            this.canScrollLeft.set(false);
            this.canScrollRight.set(false);
            return;
        }

        const maxScrollLeft = element.scrollWidth - element.clientWidth;
        const hasOverflow = maxScrollLeft > this.scrollEdgePx;
        this.canScrollLeft.set(hasOverflow && element.scrollLeft > this.scrollEdgePx);
        this.canScrollRight.set(hasOverflow && element.scrollLeft < maxScrollLeft - this.scrollEdgePx);
    }
}
