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
import { PublicPromotedCookbookDto } from '../../../../../../shared/contracts/types';
import { PublicCookbookCardComponent } from '../../../../shared/components/public-cookbook-card/public-cookbook-card.component';

@Component({
    selector: 'pych-promoted-cookbooks-section',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, PublicCookbookCardComponent],
    templateUrl: './promoted-cookbooks-section.component.html',
    styleUrl: './promoted-cookbooks-section.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(window:resize)': 'updateScrollState()',
    },
})
export class PromotedCookbooksSectionComponent implements AfterViewInit {
    private readonly scrollOverlapPx = 48;
    private readonly scrollEdgePx = 2;
    private readonly wideScroller = viewChild<ElementRef<HTMLElement>>('wideScroller');

    readonly cookbooks = input.required<PublicPromotedCookbookDto[]>();
    readonly canScrollLeft = signal(false);
    readonly canScrollRight = signal(false);

    constructor() {
        effect(() => {
            this.cookbooks();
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

        element.scrollBy({
            left: direction === 'left' ? -distance : distance,
            behavior: 'smooth',
        });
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
