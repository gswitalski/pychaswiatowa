import {
    ChangeDetectionStrategy,
    Component,
    OnInit,
    computed,
    input,
    output,
    signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CookingTimerStatus } from '../../../core/services/cooking-progress.service';

const INCREMENTS = [
    { label: '+0:30', ms: 30_000 },
    { label: '+1:00', ms: 60_000 },
    { label: '+5:00', ms: 300_000 },
] as const;
const DECREMENTS = [
    { label: '-0:30', ms: 30_000 },
    { label: '-1:00', ms: 60_000 },
    { label: '-5:00', ms: 300_000 },
] as const;
const TIME_ERROR = 'Podaj czas większy od zera.';
const SECONDS_ERROR = 'Sekundy muszą być w zakresie 0–59.';

export interface CookingTimerSetupPlay {
    remainingMs: number;
    keepRunning: boolean;
}

@Component({
    selector: 'pych-cooking-timer-setup',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, MatTooltipModule],
    templateUrl: './cooking-timer-setup.component.html',
    styleUrl: './cooking-timer-setup.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookingTimerSetupComponent implements OnInit {
    readonly initialMs = input.required<number>();
    readonly liveMs = input<number | null>(null);
    readonly status = input<CookingTimerStatus | null>(null);
    readonly timerName = input('');
    readonly started = output<CookingTimerSetupPlay>();
    readonly dismissed = output<void>();
    readonly pauseRequested = output<void>();
    readonly resumeRequested = output<void>();
    readonly resetRequested = output<void>();
    readonly closeTimer = output<void>();

    readonly increments = INCREMENTS;
    readonly decrements = DECREMENTS;
    readonly draftEdited = signal(false);
    readonly editing = signal(false);
    readonly draftMs = signal(0);
    readonly minutesInput = signal('');
    readonly secondsInput = signal('');
    readonly error = signal<string | null>(null);
    private readonly ready = signal(false);

    readonly displayedMs = computed(() => {
        if (!this.ready()) return this.initialMs();
        if (!this.draftEdited() && this.liveMs() !== null) return this.liveMs()!;
        return this.draftMs();
    });
    readonly displayedLabel = computed(() => this.formatOverlay(this.displayedMs()));
    readonly showPlay = computed(() => this.status() === null || this.draftEdited() || this.editing());
    readonly pauseLabel = computed(() => `Pauza: ${this.timerName()}`);
    readonly resumeLabel = computed(() => `Wznów: ${this.timerName()}`);
    readonly resetLabel = computed(() => `Resetuj: ${this.timerName()}`);
    readonly closeTimerLabel = computed(() => `Usuń: ${this.timerName()}`);

    ngOnInit(): void {
        this.ensureInitialized();
    }

    addTime(ms: number): void {
        this.ensureInitialized();
        const next = this.displayedMs() + ms;
        if (!Number.isSafeInteger(next) || next <= 0) return;
        this.commitDraft(next);
        this.error.set(null);
        if (this.editing()) this.syncInputs(next);
    }

    subtractTime(ms: number): void {
        this.ensureInitialized();
        const next = Math.max(0, this.displayedMs() - ms);
        if (!Number.isSafeInteger(next)) return;
        this.commitDraft(next);
        this.error.set(null);
        if (this.editing()) this.syncInputs(next);
    }

    startEditing(): void {
        this.ensureInitialized();
        this.syncInputs(this.displayedMs());
        this.editing.set(true);
        this.error.set(null);
    }

    onMinutesInput(event: Event): void {
        this.minutesInput.set((event.target as HTMLInputElement).value);
        this.applyEditedFields();
    }

    onSecondsInput(event: Event): void {
        this.secondsInput.set((event.target as HTMLInputElement).value);
        this.applyEditedFields();
    }

    requestPlay(): void {
        this.ensureInitialized();
        const parsed = this.editing() ? this.parseFields() : this.parseDisplayed();
        if (!parsed.ok) {
            this.error.set(parsed.error);
            return;
        }
        const unchangedLive = !this.draftEdited() && this.liveMs() !== null && parsed.ms > 0;
        this.started.emit({
            remainingMs: unchangedLive ? this.liveMs()! : parsed.ms,
            keepRunning: unchangedLive,
        });
    }

    requestClose(): void {
        this.dismissed.emit();
    }

    requestPause(): void {
        this.pauseRequested.emit();
    }

    requestResume(): void {
        this.resumeRequested.emit();
    }

    requestReset(): void {
        this.resetRequested.emit();
    }

    requestCloseTimer(): void {
        this.closeTimer.emit();
    }

    onBackdropClick(event: MouseEvent): void {
        if (event.target !== event.currentTarget) return;
        this.requestClose();
    }

    onSetupKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        this.requestClose();
    }

    private ensureInitialized(): void {
        if (this.ready()) return;
        this.draftMs.set(this.initialMs());
        this.ready.set(true);
    }

    private commitDraft(ms: number): void {
        this.draftEdited.set(true);
        this.draftMs.set(ms);
    }

    private applyEditedFields(): void {
        this.draftEdited.set(true);
        const parsed = this.parseFields();
        if (parsed.ok) {
            this.draftMs.set(parsed.ms);
            this.error.set(null);
            return;
        }
        this.error.set(parsed.error);
    }

    private parseDisplayed(): { ok: true; ms: number } | { ok: false; error: string } {
        const ms = this.displayedMs();
        if (!Number.isSafeInteger(ms) || ms <= 0) return { ok: false, error: TIME_ERROR };
        return { ok: true, ms };
    }

    private parseFields(): { ok: true; ms: number } | { ok: false; error: string } {
        const minutes = this.parseWholeNumber(this.minutesInput());
        const seconds = this.parseWholeNumber(this.secondsInput());
        if (minutes === null || seconds === null) return { ok: false, error: TIME_ERROR };
        if (seconds < 0 || seconds > 59) return { ok: false, error: SECONDS_ERROR };
        const ms = minutes * 60_000 + seconds * 1000;
        if (!Number.isSafeInteger(ms) || ms <= 0) return { ok: false, error: TIME_ERROR };
        return { ok: true, ms };
    }

    private parseWholeNumber(value: string): number | null {
        const trimmed = value.trim();
        if (!trimmed) return null;
        if (!/^\d+$/.test(trimmed)) return null;
        const parsed = Number(trimmed);
        if (!Number.isSafeInteger(parsed) || parsed < 0) return null;
        return parsed;
    }

    private syncInputs(ms: number): void {
        const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
        this.minutesInput.set(String(Math.floor(totalSeconds / 60)));
        this.secondsInput.set(String(totalSeconds % 60));
    }

    private formatOverlay(ms: number): string {
        const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${String(seconds).padStart(2, '0')}`;
    }
}
