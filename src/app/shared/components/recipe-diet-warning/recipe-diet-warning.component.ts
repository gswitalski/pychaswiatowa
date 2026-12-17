import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'pych-recipe-diet-warning',
    standalone: true,
    template: `
        @if (dietWarning()) {
            <p class="diet-warning" role="note">
                Sprawdź skład produktu. To nie jest gwarancja przy celiakii, alergii, laktozie ani diecie cukrzycowej.
            </p>
        }
    `,
    styles: `
        .diet-warning { margin: .25rem 0 0; color: var(--mat-sys-error); font-size: .8125rem; }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeDietWarningComponent {
    readonly dietWarning = input(false);
}
