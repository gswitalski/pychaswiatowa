import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RecipeTextOrigin } from '../../../../../shared/contracts/types';

@Component({
    selector: 'pych-recipe-text-ai-label',
    standalone: true,
    template: `
        @if (textOrigin() === 'ai') {
            <span class="text-ai-label" [class.compact]="compact()" role="note">
                <span>Wariant przygotowany przez AI</span>
                @if (!compact()) {
                    <span class="text-ai-label__hint">Skład, proporcje i parametry mogą być nietrafione.</span>
                }
            </span>
        }
    `,
    styles: `
        .text-ai-label { display: inline-flex; flex-wrap: wrap; gap: .25rem .5rem; align-items: baseline; color: var(--mat-sys-primary); font-size: .875rem; font-weight: 600; }
        .text-ai-label__hint { color: var(--mat-sys-on-surface-variant); font-size: .8125rem; font-weight: 400; }
        .compact { font-size: .75rem; }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeTextAiLabelComponent {
    readonly textOrigin = input<RecipeTextOrigin | null | undefined>(null);
    readonly compact = input(false);
}
