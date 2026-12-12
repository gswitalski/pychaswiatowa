import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    effect,
    inject,
    input,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PublicPromotedCookbookDto } from '../../../../../../shared/contracts/types';
import { SupabaseService } from '../../../../core/services/supabase.service';

interface PromotedCookbookCard {
    cookbook: PublicPromotedCookbookDto;
    imageUrl: string | null;
    imageFailed: boolean;
    titleColor: string | null;
}

@Component({
    selector: 'pych-promoted-cookbooks-section',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, RouterLink],
    templateUrl: './promoted-cookbooks-section.component.html',
    styleUrl: './promoted-cookbooks-section.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(window:resize)': 'updateScrollState()',
    },
})
export class PromotedCookbooksSectionComponent implements AfterViewInit {
    private readonly supabase = inject(SupabaseService);
    private readonly scrollOverlapPx = 48;
    private readonly scrollEdgePx = 2;
    private readonly wideScroller = viewChild<ElementRef<HTMLElement>>('wideScroller');

    readonly cookbooks = input.required<PublicPromotedCookbookDto[]>();
    readonly canScrollLeft = signal(false);
    readonly canScrollRight = signal(false);
    readonly cards = signal<PromotedCookbookCard[]>([]);

    constructor() {
        effect(() => {
            const cookbooks = this.cookbooks();
            this.cards.set(cookbooks.map((cookbook) => this.toCard(cookbook)));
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

    public onImageError(index: number): void {
        this.cards.update((cards) =>
            cards.map((card, cardIndex) =>
                cardIndex === index ? { ...card, imageFailed: true } : card,
            ),
        );
    }

    private toCard(cookbook: PublicPromotedCookbookDto): PromotedCookbookCard {
        const path = cookbook.cover_image_path.trim();
        const imageUrl = /^https?:\/\//i.test(path)
            ? path
            : this.supabase.storage.from('recipe-images').getPublicUrl(path).data.publicUrl;

        return {
            cookbook,
            imageUrl,
            imageFailed: false,
            titleColor: /^#[0-9a-f]{3,8}$/i.test(cookbook.title_color.trim())
                ? cookbook.title_color.trim()
                : null,
        };
    }
}
