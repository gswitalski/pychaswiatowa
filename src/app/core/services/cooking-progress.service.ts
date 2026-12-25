import { DestroyRef, Injectable, NgZone, inject, signal } from '@angular/core';

export const COOKING_PROGRESS_KEY = 'pycha:cooking-mode:progress:v1';
export const TIMER_LIMIT = 5;
const TIMER_TICK_MS = 250;

const TIMER_VIBRATE_PATTERN = [180, 80, 180];
const TIMER_SOUND_SRC =
    'data:audio/wav;base64,UklGRmQLAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUALAAAAAIMAkgEaAi4BxP7z+3L6nvuM/7QEhgiwCG4EN/1L9jrzFvYy/iUINw+fD3sIjfw18QDs+e/0+8oKkhXTFkoNy/zB7NvkWenX+JoMghs4Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAABmFG8fChzICx32++RB4Bjq/v3PEv4e9BygDQv4HeYQ4Kzo/fslEW8ewB1qDwH6WOcA4FjnAfpqD8Adbx4lEf37rOgQ4B3mC/igDfQc/h7PEv79GOpB4PvkHfbICwocbx9mFAAAmuuR4PbjOPTjCQUbvx/oFQICMe0C4QzjYPL1B+MZ8B9UFwME2+6R4UDilvD/BagYACCoGP8FlvBA4pHh2+4DBFQX8B/jGfUHYPIM4wLhMe0CAugVvx8FG+MJOPT245HgmusAAGYUbx8KHMgLHfb75EHgGOr+/c8S/h70HKANC/gd5hDgrOj9+yURbx7AHWoPAfpY5wDgWOcB+moPwB1vHiUR/fus6BDgHeYL+KAN9Bz+Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAABmFG8fChzICx32++RB4Bjq/v3PEv4e9BygDQv4HeYQ4Kzo/fslEW8ewB1qDwH6WOcA4FjnAfpqD8Adbx4lEf37rOgQ4B3mC/igDfQc/h7PEv79GOpB4PvkHfbICwocbx9mFAAAmuuR4PbjOPTjCQUbvx/oFQICMe0C4QzjYPL1B+MZ8B9UFwME2+6R4UDilvD/BagYACCoGP8FlvBA4pHh2+4DBFQX8B/jGfUHYPIM4wLhMe0CAugVvx8FG+MJOPT245HgmusAAGYUbx8KHMgLHfb75EHgGOr+/c8S/h70HKANC/gd5hDgrOj9+yURbx7AHWoPAfpY5wDgWOcB+moPwB1vHiUR/fus6BDgHeYL+KAN9Bz+Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAABmFG8fChzICx32++RB4Bjq/v3PEv4e9BygDQv4HeYQ4Kzo/fslEW8ewB1qDwH6WOcA4FjnAfpqD8Adbx4lEf37rOgQ4B3mC/igDfQc/h7PEv79GOpB4PvkHfbICwocbx9mFAAAmuuR4PbjOPTjCQUbvx/oFQICMe0C4QzjYPL1B+MZ8B9UFwME2+6R4UDilvD/BagYACCoGP8FlvBA4pHh2+4DBFQX8B/jGfUHYPIM4wLhMe0CAugVvx8FG+MJOPT245HgmusAAGYUbx8KHMgLHfb75EHgGOr+/c8S/h70HKANC/gd5hDgrOj9+yURbx7AHWoPAfpY5wDgWOcB+moPwB1vHiUR/fus6BDgHeYL+KAN9Bz+Hs8S/v0Y6kHg++Qd9sgLChxvH2YUAACa65Hg9uM49OMJBRu/H+gVAgIx7QLhDONg8vUH4xnwH1QXAwTb7pHhQOKW8P8FqBgAIKgY/wWW8EDikeHb7gMEVBfwH+MZ9Qdg8gzjAuEx7QIC6BW/HwUb4wk49PbjkeCa6wAAZhRvHwocyAsd9vvkQeAY6v79zxL+HvQcoA0L+B3mEOCs6P37JRFvHsAdag8B+ljnAOBY5wH6ag/AHW8eJRH9+6zoEOAd5gv4oA30HP4ezxL+/RjqQeD75B32yAsKHG8fZhQAAJrrkeD24zj04wkFG78f6BUCAjHtAuEM42Dy9QfjGfAfVBcDBNvukeFA4pbw/wWoGAAgqBj/BZbwQOKR4dvuAwRUF/Af4xn1B2DyDOMC4THtAgLoFb8fBRvjCTj09uOR4JrrAADjE9wd8BmaCln3CenP5Xrucf4bDngWRBQyCdT60u/X7Jbyy/0ACTcPIg7wBnT9I/YA9F/3Df6gBC8InAfcAzP/6/s2+8T8NP8GAXMBxgA=';

export type CookingTimerStatus = 'running' | 'paused' | 'finished';

export interface CookingTimer {
    id: string;
    name: string;
    remainingMs: number;
    durationMs: number;
    status: CookingTimerStatus;
    startedAt: number | null;
    finishedSignalPlayed: boolean;
    soundFailed: boolean;
    vibrationFailed: boolean;
}

interface CookingProgress {
    item: number;
    timers: CookingTimer[];
}

type ProgressMap = Record<number, CookingProgress>;
const EMPTY: CookingProgress = { item: 1, timers: [] };

function positiveInteger(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function validDurationMs(value: unknown): boolean {
    return value === undefined || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
}

function validTimer(value: unknown): value is CookingTimer {
    if (!value || typeof value !== 'object') return false;
    const timer = value as Partial<CookingTimer>;
    if (
        typeof timer.id !== 'string' || !timer.id.trim() ||
        typeof timer.name !== 'string' || !timer.name.trim() ||
        typeof timer.finishedSignalPlayed !== 'boolean' ||
        typeof timer.soundFailed !== 'boolean' || typeof timer.vibrationFailed !== 'boolean' ||
        !validDurationMs(timer.durationMs)
    ) return false;

    if (timer.status === 'finished') return timer.remainingMs === 0 && timer.startedAt === null;
    if (!positiveInteger(timer.remainingMs) || timer.finishedSignalPlayed) return false;
    if (timer.status === 'paused') return timer.startedAt === null;
    return timer.status === 'running' && typeof timer.startedAt === 'number' &&
        Number.isSafeInteger(timer.startedAt) && timer.startedAt >= 0;
}

function withDurationMs(timer: CookingTimer): CookingTimer {
    if (typeof timer.durationMs === 'number' && Number.isSafeInteger(timer.durationMs) && timer.durationMs >= 0) {
        return timer;
    }
    return { ...timer, durationMs: timer.remainingMs };
}

function parseProgress(raw: string | null): ProgressMap {
    if (!raw) return {};
    const result: ProgressMap = {};
    try {
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
        for (const [key, entry] of Object.entries(data)) {
            const id = Number(key);
            if (!positiveInteger(id) || String(id) !== key || !entry || typeof entry !== 'object') continue;
            const { item, timers } = entry as Partial<CookingProgress>;
            if (!positiveInteger(item) || !Array.isArray(timers) || timers.length > TIMER_LIMIT) continue;
            if (!timers.every(validTimer) || new Set(timers.map(timer => timer.id)).size !== timers.length) continue;
            result[id] = { item, timers: timers.map(withDurationMs) };
        }
    } catch {
        return {};
    }
    return result;
}

function readProgress(): ProgressMap {
    try {
        return parseProgress(localStorage.getItem(COOKING_PROGRESS_KEY));
    } catch {
        return {};
    }
}

function remainingMs(timer: CookingTimer, now: number): number {
    if (timer.startedAt === null) return timer.remainingMs;
    return Math.max(0, timer.remainingMs - Math.max(0, now - timer.startedAt));
}

@Injectable({ providedIn: 'root' })
export class CookingProgressService {
    private readonly zone = inject(NgZone);
    private readonly destroyRef = inject(DestroyRef);
    private readonly records = signal(readProgress());
    private readonly clock = signal(Date.now());
    private interval: ReturnType<typeof setInterval> | null = null;

    constructor() {
        this.tick(false);
        this.schedule();
        window.addEventListener('storage', this.onStorage);
        document.addEventListener('visibilitychange', this.onVisibilityChange);
        this.destroyRef.onDestroy(() => {
            window.removeEventListener('storage', this.onStorage);
            document.removeEventListener('visibilitychange', this.onVisibilityChange);
            this.stopClock();
        });
    }

    state(recipeId: number, itemCount = Infinity): CookingProgress {
        const record = this.records()[recipeId] ?? EMPTY;
        return record.item <= itemCount ? record : { ...record, item: 1 };
    }

    load(recipeId: number, itemCount: number): void {
        this.tick();
        const normalized = this.state(recipeId, itemCount);
        if (normalized.item !== this.state(recipeId).item) this.setItem(recipeId, normalized.item);
    }

    setItem(recipeId: number, item: number): void {
        if (!positiveInteger(item)) return;
        this.save(recipeId, { ...this.state(recipeId), item });
    }

    reset(recipeId: number): void {
        this.save(recipeId, EMPTY);
    }

    remaining(timer: CookingTimer): number {
        return remainingMs(timer, this.clock());
    }

    addTimer(recipeId: number, name: string, durationMs: number): boolean {
        const state = this.state(recipeId);
        if (!positiveInteger(recipeId) || !positiveInteger(durationMs) || state.timers.length >= TIMER_LIMIT) {
            return false;
        }
        this.unlockTimerAudio();
        const now = Date.now();
        const timer: CookingTimer = {
            id: `${now}-${Math.random()}`,
            name: name.trim() || `Krok ${state.item}`,
            status: 'running',
            remainingMs: durationMs,
            durationMs,
            startedAt: now,
            finishedSignalPlayed: false,
            soundFailed: false,
            vibrationFailed: false,
        };
        this.clock.set(now);
        this.save(recipeId, { ...state, timers: [...state.timers, timer] });
        return true;
    }

    pauseTimer(recipeId: number, id: string): void {
        this.tick();
        this.updateTimer(recipeId, id, timer => timer.status !== 'running' ? timer : {
            ...timer, status: 'paused', startedAt: null, remainingMs: this.remaining(timer),
        });
    }

    resumeTimer(recipeId: number, id: string): void {
        this.clock.set(Date.now());
        this.updateTimer(recipeId, id, timer => timer.status !== 'paused' ? timer : {
            ...timer, status: 'running', startedAt: this.clock(),
        });
    }

    removeTimer(recipeId: number, id: string): void {
        const state = this.state(recipeId);
        this.save(recipeId, { ...state, timers: state.timers.filter(timer => timer.id !== id) });
    }

    resetTimerDuration(recipeId: number, id: string): void {
        this.updateTimer(recipeId, id, timer => {
            if (timer.status !== 'paused') return timer;
            const durationMs = positiveInteger(timer.durationMs) ? timer.durationMs : timer.remainingMs;
            if (!positiveInteger(durationMs)) return timer;
            return { ...timer, remainingMs: durationMs, durationMs, status: 'paused', startedAt: null };
        });
    }

    setTimerRemaining(recipeId: number, id: string, remainingMs: number): boolean {
        if (!positiveInteger(remainingMs)) return false;
        this.tick();
        const state = this.state(recipeId);
        const previous = state.timers.find(timer => timer.id === id);
        if (!previous) return false;
        this.unlockTimerAudio();
        const now = Date.now();
        this.clock.set(now);
        this.updateTimer(recipeId, id, timer => ({
            ...timer,
            remainingMs,
            durationMs: remainingMs,
            status: 'running',
            startedAt: now,
            finishedSignalPlayed: false,
            soundFailed: false,
            vibrationFailed: false,
        }));
        return true;
    }

    private updateTimer(recipeId: number, id: string, change: (timer: CookingTimer) => CookingTimer): void {
        const state = this.state(recipeId);
        const previous = state.timers.find(timer => timer.id === id);
        if (!previous) return;
        const next = change(previous);
        if (next === previous) return;
        this.save(recipeId, { ...state, timers: state.timers.map(timer => timer === previous ? next : timer) });
    }

    private save(recipeId: number, state: CookingProgress): void {
        if (!positiveInteger(recipeId)) return;
        this.records.update(records => ({ ...records, [recipeId]: state }));
        this.persist();
    }

    private persist(): void {
        this.schedule();
        try {
            localStorage.setItem(COOKING_PROGRESS_KEY, JSON.stringify(this.records()));
        } catch {
            // Przy braku miejsca lub dostępu stan pozostaje w pamięci aplikacji.
        }
    }

    private readonly onStorage = (event: StorageEvent): void => {
        if (event.key !== null && event.key !== COOKING_PROGRESS_KEY) return;
        if (event.storageArea && event.storageArea !== window.localStorage) return;
        const previous = this.records();
        this.records.set(parseProgress(event.newValue));
        this.tick(true, previous);
        this.schedule();
    };

    private readonly onVisibilityChange = (): void => this.tick(false);

    private schedule(): void {
        const running = Object.values(this.records()).some(state =>
            state.timers.some(timer => timer.status === 'running'),
        );
        if (!running) {
            this.stopClock();
            return;
        }
        if (this.interval !== null) return;
        this.interval = this.zone.runOutsideAngular(() => setInterval(() => this.tick(), TIMER_TICK_MS));
    }

    private stopClock(): void {
        if (this.interval === null) return;
        clearInterval(this.interval);
        this.interval = null;
    }

    private tick(allowSignal = true, previous?: ProgressMap): void {
        const now = Date.now();
        this.clock.set(now);
        const audible = allowSignal && document.visibilityState === 'visible';
        const changed: ProgressMap = {};
        const signals: { recipeId: number; id: string }[] = [];
        for (const [key, state] of Object.entries(this.records())) {
            const recipeId = Number(key);
            for (const [index, timer] of state.timers.entries()) {
                if (timer.status === 'paused' || timer.finishedSignalPlayed || remainingMs(timer, now) > 0) continue;
                // Karta w tle mogła zapisać koniec bez sygnału przed tickiem widocznej karty.
                const signalHere = audible && (!previous || previous[recipeId]?.timers.some(
                    old => old.id === timer.id && old.status === 'running' && remainingMs(old, now) === 0,
                ) === true);
                if (timer.status === 'finished' && !(previous && signalHere)) continue;
                const record = changed[recipeId] ??= { ...state, timers: [...state.timers] };
                record.timers[index] = {
                    ...timer, remainingMs: 0, startedAt: null, status: 'finished', finishedSignalPlayed: signalHere,
                };
                if (signalHere) signals.push({ recipeId, id: timer.id });
            }
        }
        if (!Object.keys(changed).length) return;
        this.records.update(records => ({ ...records, ...changed }));
        this.persist();
        for (const { recipeId, id } of signals) this.playFinishSignals(recipeId, id);
    }

    private playFinishSignals(recipeId: number, id: string): void {
        const failed = (kind: 'soundFailed' | 'vibrationFailed'): void => {
            if (this.destroyRef.destroyed) return;
            this.updateTimer(recipeId, id, timer =>
                timer.status === 'finished' ? { ...timer, [kind]: true } : timer,
            );
        };
        try {
            void new Audio(TIMER_SOUND_SRC).play().catch(() => failed('soundFailed'));
        } catch {
            failed('soundFailed');
        }
        try {
            if (!navigator.vibrate?.(TIMER_VIBRATE_PATTERN)) failed('vibrationFailed');
        } catch {
            failed('vibrationFailed');
        }
    }

    private unlockTimerAudio(): void {
        try {
            const audio = new Audio(TIMER_SOUND_SRC);
            audio.muted = true;
            void audio.play().then(() => audio.pause()).catch(() => undefined);
        } catch {
            // Gest dodania tylko odblokowuje późniejszy sygnał.
        }
    }
}
