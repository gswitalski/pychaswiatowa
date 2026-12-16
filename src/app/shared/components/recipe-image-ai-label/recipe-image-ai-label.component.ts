import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RecipeImageOrigin } from '../../../../../shared/contracts/types';

@Component({
    selector: 'pych-recipe-image-ai-label',
    standalone: true,
    template: `
        @if (label(); as text) {
            <span class="recipe-image-ai-label" [attr.aria-label]="text">
                <img src="/icons/eu-ai-label.svg" alt="" aria-hidden="true" />
                <span>{{ text }}</span>
            </span>
        }
    `,
    styles: `
        :host {
            display: block;
        }

        .recipe-image-ai-label {
            display: inline-flex;
            align-items: flex-start;
            gap: 0.35rem;
            max-width: 100%;
            color: var(--mat-sys-on-surface-variant);
            font-size: 0.75rem;
            line-height: 1.3;
            overflow-wrap: anywhere;
        }

        .recipe-image-ai-label img {
            width: 1rem;
            height: 1rem;
            flex: 0 0 1rem;
            object-fit: contain;
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeImageAiLabelComponent {
    readonly origin = input<RecipeImageOrigin | null>(null);

    readonly label = computed(() => {
        switch (this.origin()) {
            case 'significant_modification':
                return 'Zdjęcie zmodyfikowane z wykorzystaniem AI';
            case 'full_visualization':
                return 'Wizualizacja potrawy wygenerowana przez AI';
            default:
                return null;
        }
    });
}
