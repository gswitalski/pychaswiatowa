import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { CookingProgressService, CookingTimer, CookingTimerStatus } from '../../../core/services/cooking-progress.service';

@Component({
    selector: 'pych-recipe-detail-timer-bar',
    standalone: true,
    imports: [MatButtonModule],
    templateUrl: './recipe-detail-timer-bar.component.html',
    styleUrl: './recipe-detail-timer-bar.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeDetailTimerBarComponent {
    private readonly progress = inject(CookingProgressService);

    readonly recipeId = input.required<number | null>();
    readonly hasCookingSteps = input.required<boolean>();
    readonly cook = output<void>();

    protected readonly labels: Record<CookingTimerStatus, string> = {
        running: 'Działa',
        paused: 'Wstrzymany',
        finished: 'Zakończony',
    };

    protected readonly timers = computed(() => {
        const id = this.recipeId();
        return id ? this.progress.state(id).timers : [];
    });

    protected remaining(timer: CookingTimer): string {
        const ms = timer.status === 'running' ? this.progress.remaining(timer) : timer.remainingMs;
        const seconds = Math.ceil(ms / 1000);
        return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    }
}
