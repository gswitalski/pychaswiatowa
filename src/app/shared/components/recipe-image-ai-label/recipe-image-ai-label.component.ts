import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RecipeImageOrigin } from '../../../../../shared/contracts/types';

export function recipeImageAiLabelText(origin: RecipeImageOrigin | null | undefined): string | null {
    switch (origin) {
        case 'significant_modification':
            return 'Zdjęcie zmodyfikowane z wykorzystaniem AI';
        case 'full_visualization':
            return 'Wizualizacja potrawy wygenerowana przez AI';
        default:
            return null;
    }
}

@Component({
    selector: 'pych-recipe-image-ai-label',
    standalone: true,
    template: `
        @if (label(); as text) {
            <span class="recipe-image-ai-label" [attr.aria-label]="iconOnly() ? null : text">
                <img src="/icons/ai-label.svg" alt="" aria-hidden="true" />
                @if (!iconOnly()) {
                    <span>{{ text }}</span>
                }
            </span>
        }
    `,
    styles: `
        :host {
            display: block;
        }

        .recipe-image-ai-label {
            display: inline-flex;
            align-items: center;
            gap: 0.35rem;
            max-width: 100%;
            color: var(--mat-sys-on-surface-variant);
            font-size: 0.75rem;
            line-height: 1.3;
            overflow-wrap: anywhere;
        }

        .recipe-image-ai-label img {
            height: 1.5rem;
            width: auto;
            flex: 0 0 auto;
            object-fit: contain;
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeImageAiLabelComponent {
    readonly origin = input<RecipeImageOrigin | null>(null);
    readonly iconOnly = input(false);

    readonly label = computed(() => recipeImageAiLabelText(this.origin()));
}
