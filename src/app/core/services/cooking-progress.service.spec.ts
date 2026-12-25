import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKING_PROGRESS_KEY, CookingProgressService, CookingTimer } from './cooking-progress.service';

const running: CookingTimer = {
    id: 'a', name: 'Sos', status: 'running', startedAt: 1000, remainingMs: 3000, durationMs: 3000,
    finishedSignalPlayed: false, soundFailed: false, vibrationFailed: false,
};
const initial = { item: 1, timers: [] };
const saved = { item: 3, timers: [running] };

describe('CookingProgressService', () => {
    let now: number;
    let tick: () => void;
    const play = vi.fn();
    const vibrate = vi.fn();
    const originalVibrate = Object.getOwnPropertyDescriptor(navigator, 'vibrate');

    function open(raw?: string) {
        if (raw !== undefined) localStorage.setItem(COOKING_PROGRESS_KEY, raw);
        return TestBed.inject(CookingProgressService);
    }

    function stored(id = 7) {
        return JSON.parse(localStorage.getItem(COOKING_PROGRESS_KEY)!)[id];
    }

    function receive(value: unknown, key: string | null = COOKING_PROGRESS_KEY) {
        window.dispatchEvent(new StorageEvent('storage', {
            key, newValue: value === null ? null : JSON.stringify(value), storageArea: localStorage,
        }));
    }

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({}).compileComponents();
        now = 1000;
        vi.spyOn(Date, 'now').mockImplementation(() => now);
        vi.spyOn(window, 'setInterval').mockImplementation(handler => {
            tick = handler as () => void;
            return 42;
        });
        vi.spyOn(window, 'clearInterval').mockImplementation(() => undefined);
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        play.mockReset().mockResolvedValue(undefined);
        vibrate.mockReset().mockReturnValue(true);
        vi.stubGlobal('Audio', class { play = play; pause = vi.fn(); });
        Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        if (originalVibrate) Object.defineProperty(navigator, 'vibrate', originalVibrate);
        else Reflect.deleteProperty(navigator, 'vibrate');
        localStorage.removeItem(COOKING_PROGRESS_KEY);
    });

    it.each([undefined, '{', 'null', '[]', '"abc"'])('bezpiecznie pomija pusty lub uszkodzony zapis %s', raw => {
        const service = open(raw);
        expect(service.state(7)).toEqual(initial);
        expect(window.setInterval).not.toHaveBeenCalled();
        service.setItem(7, 3);
        expect(stored().item).toBe(3);
    });

    it('odrzuca wadliwe rekordy bez utraty innych wariantów', () => {
        const invalid = [
            { ...saved, item: 0 }, { ...saved, item: '2' }, { item: 2, timers: null },
            { item: 1, timers: [running, running] },
            { item: 1, timers: Array.from({ length: 6 }, (_, i) => ({ ...running, id: String(i) })) },
            ...[
                { status: 'bad' }, { remainingMs: -2 }, { startedAt: null }, { startedAt: -1 },
                { status: 'paused' }, { status: 'finished', startedAt: null }, { id: '' },
                { name: 12 }, { finishedSignalPlayed: true }, { soundFailed: 'false' },
            ].map(patch => ({ item: 2, timers: [{ ...running, ...patch }] })),
        ];
        const records = Object.fromEntries(invalid.map((record, i) => [i + 10, record]));
        const service = open(JSON.stringify({ ...records, 7: saved, '-1': saved, '02': saved, x: saved }));
        invalid.forEach((_, i) => expect(service.state(i + 10)).toEqual(initial));
        expect(service.state(7)).toEqual(saved);
        service.load(7, 2);
        expect(JSON.parse(localStorage.getItem(COOKING_PROGRESS_KEY)!)).toEqual({ 7: { ...saved, item: 1 } });
    });

    it('nie wymaga dostępu do storage ani udanego zapisu podczas sesji', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('blocked'); });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('quota'); });
        const service = open();
        expect(service.state(7)).toEqual(initial);
        service.setItem(7, 2);
        service.addTimer(7, 'Ryż', 5000);
        service.load(7, 2);
        expect(service.state(7)).toMatchObject({ item: 2, timers: [{ name: 'Ryż' }] });
        service.reset(7);
        expect(service.state(7)).toEqual(initial);
    });

    it('zapisuje każdą mutację, nie zapisuje samych ticków i utrzymuje jeden zegar', () => {
        const service = open();
        const write = vi.spyOn(Storage.prototype, 'setItem');
        service.setItem(7, 2);
        expect(stored().item).toBe(2);
        service.addTimer(7, ' ', 5000);
        const [timer] = stored().timers;
        expect(timer).toMatchObject({ name: 'Krok 2', startedAt: now, durationMs: 5000, remainingMs: 5000 });
        service.addTimer(8, 'Inny', 60000);
        expect(window.setInterval).toHaveBeenCalledTimes(1);
        now += 1234;
        tick();
        expect(service.remaining(timer)).toBe(3766);
        expect(write).toHaveBeenCalledTimes(3);
        service.pauseTimer(7, timer.id);
        expect(stored().timers[0]).toMatchObject({ remainingMs: 3766, startedAt: null, status: 'paused' });
        now += 5000;
        service.resumeTimer(7, timer.id);
        expect(stored().timers[0]).toMatchObject({ remainingMs: 3766, startedAt: now, status: 'running' });
        now += 3766;
        tick();
        expect(stored().timers[0]).toMatchObject({ status: 'finished', remainingMs: 0, finishedSignalPlayed: true });
        expect(window.clearInterval).not.toHaveBeenCalled();
        service.removeTimer(7, timer.id);
        expect(stored()).toEqual({ item: 2, timers: [] });
        service.reset(7);
        expect(stored()).toEqual(initial);
        expect(stored(8).timers[0].status).toBe('running');
        service.reset(8);
        expect(window.clearInterval).toHaveBeenCalledWith(42);
    });

    it('odrzuca błędny czas i identyfikator; limit uwzględnia pauzę i koniec', () => {
        const service = open();
        for (const value of [0, -2, 0.5, NaN, Infinity, Number.MAX_VALUE]) {
            expect(service.addTimer(7, 'Zły', value)).toBe(false);
            expect(service.addTimer(value, 'Zły', 1000)).toBe(false);
        }
        for (let i = 0; i < 5; i++) expect(service.addTimer(7, '', 1000)).toBe(true);
        service.pauseTimer(7, stored().timers[0].id);
        now += 1001;
        service.pauseTimer(7, stored().timers[1].id);
        expect(stored().timers[1].status).toBe('finished');
        expect(service.addTimer(7, 'Szósty', 5000)).toBe(false);
        expect(service.addTimer(8, 'Inny', 5000)).toBe(true);
    });

    it('po otwarciu innej strony sygnalizuje każdy aktywny wariant tylko raz', () => {
        const service = open(JSON.stringify({ 7: saved, 8: saved }));
        now += 3000;
        tick();
        tick();
        expect(play).toHaveBeenCalledTimes(2);
        expect(vibrate).toHaveBeenCalledTimes(2);
        expect(service.state(8).timers[0].status).toBe('finished');
    });

    it('tylko widoczna karta sygnalizuje koniec, także gdy karta w tle zapisała go pierwsza', () => {
        open(JSON.stringify({ 7: saved }));
        now += 3000;
        const finished = { ...running, status: 'finished', startedAt: null, remainingMs: 0 };
        receive({ 7: { item: 3, timers: [finished] } });
        expect(play).toHaveBeenCalledTimes(1);
        expect(stored().timers[0].finishedSignalPlayed).toBe(true);
        tick();
        expect(play).toHaveBeenCalledTimes(1);
    });

    it('nie odtwarza spóźnionego sygnału po zamknięciu ani powrocie bez ticków w tle', () => {
        now = 5000;
        const service = open(JSON.stringify({ 7: saved, 8: { item: 2, timers: [{ ...running, startedAt: now }] } }));
        expect(service.state(7).timers[0].status).toBe('finished');
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        now += 5000;
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        expect(stored(8).timers[0].status).toBe('finished');
        tick();
        expect(play).not.toHaveBeenCalled();
        expect(vibrate).not.toHaveBeenCalled();
    });

    it('ustawia pozostały czas istniejącego timera i restartuje zakończony z nowym sygnałem', () => {
        const finished: CookingTimer = {
            ...running, id: 'b', status: 'finished', startedAt: null, remainingMs: 0, finishedSignalPlayed: true,
            soundFailed: true, vibrationFailed: true,
        };
        const service = open(JSON.stringify({ 7: { item: 1, timers: [running, finished] } }));
        expect(service.setTimerRemaining(7, running.id, 0)).toBe(false);
        expect(service.setTimerRemaining(7, 'brak', 4000)).toBe(false);
        expect(service.setTimerRemaining(7, running.id, 4500)).toBe(true);
        expect(stored().timers[0]).toMatchObject({
            id: running.id, remainingMs: 4500, durationMs: 4500, status: 'running', startedAt: now, finishedSignalPlayed: false,
        });
        expect(service.setTimerRemaining(7, finished.id, 2000)).toBe(true);
        expect(stored().timers[1]).toMatchObject({
            id: finished.id, remainingMs: 2000, durationMs: 2000, status: 'running', startedAt: now,
            finishedSignalPlayed: false, soundFailed: false, vibrationFailed: false,
        });
        now += 2000;
        tick();
        expect(stored().timers[1]).toMatchObject({ status: 'finished', remainingMs: 0, finishedSignalPlayed: true });
        expect(play).toHaveBeenCalled();
    });

    it('przyjmuje ostatni zapis i wyczyszczenie; po zniszczeniu usuwa nasłuchy i zegar', () => {
        const service = open();
        receive({ 7: saved });
        receive({ 7: { ...saved, item: 2 } });
        receive(null, 'inna-preferencja');
        expect(service.state(7).item).toBe(2);
        receive(null, null);
        expect(service.state(7)).toEqual(initial);
        receive({ 7: saved });
        const remove = vi.spyOn(document, 'removeEventListener');
        vi.mocked(window.clearInterval).mockClear();
        TestBed.resetTestingModule();
        expect(window.clearInterval).toHaveBeenCalledWith(42);
        expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
        receive(null);
        expect(service.state(7)).toEqual(saved);
    });

    it('przyjmuje stary zapis bez durationMs i resetuje wstrzymany czas bez wznowienia', () => {
        const legacy = {
            id: 'a', name: 'Sos', status: 'paused', startedAt: null, remainingMs: 1800,
            finishedSignalPlayed: false, soundFailed: false, vibrationFailed: false,
        };
        const service = open(JSON.stringify({ 7: { item: 1, timers: [legacy] } }));
        expect(service.state(7).timers[0]).toMatchObject({ remainingMs: 1800, durationMs: 1800, status: 'paused' });

        service.addTimer(8, 'Ryż', 5000);
        now += 1234;
        const rice = service.state(8).timers[0]!;
        service.pauseTimer(8, rice.id);
        expect(stored(8).timers[0]).toMatchObject({ remainingMs: 3766, durationMs: 5000, status: 'paused' });
        service.resetTimerDuration(8, rice.id);
        expect(stored(8).timers[0]).toMatchObject({
            remainingMs: 5000, durationMs: 5000, status: 'paused', startedAt: null,
        });
        service.resumeTimer(8, rice.id);
        service.resetTimerDuration(8, rice.id);
        expect(stored(8).timers[0].status).toBe('running');
    });
});
