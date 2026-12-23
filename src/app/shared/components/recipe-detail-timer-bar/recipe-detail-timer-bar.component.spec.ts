import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKING_PROGRESS_KEY, CookingProgressService, CookingTimer } from '../../../core/services/cooking-progress.service';
import { RecipeDetailTimerBarComponent } from './recipe-detail-timer-bar.component';

const running: CookingTimer = {
    id: 'a', name: 'Ryż', status: 'running', remainingMs: 62_100, startedAt: 1000,
    finishedSignalPlayed: false, soundFailed: false, vibrationFailed: false,
};
const paused: CookingTimer = {
    ...running, id: 'b', name: 'Sos', status: 'paused', startedAt: null, remainingMs: 8000,
};
const finished: CookingTimer = {
    ...paused, id: 'c', name: 'Pieczeń', status: 'finished', remainingMs: 0,
};

function saved(...timers: CookingTimer[]) {
    return JSON.stringify({ 7: { item: 2, timers } });
}

describe('RecipeDetailTimerBarComponent', () => {
    let now: number;
    let tick: () => void;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        now = 1000;
        vi.spyOn(Date, 'now').mockImplementation(() => now);
        vi.spyOn(window, 'setInterval').mockImplementation(handler => {
            tick = handler as () => void;
            return 42;
        });
        vi.spyOn(window, 'clearInterval').mockImplementation(() => undefined);
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        localStorage.removeItem(COOKING_PROGRESS_KEY);
    });

    async function setup(raw?: string, id: number | null = 7) {
        if (raw !== undefined) localStorage.setItem(COOKING_PROGRESS_KEY, raw);
        await TestBed.configureTestingModule({
            imports: [RecipeDetailTimerBarComponent, NoopAnimationsModule],
        }).compileComponents();
        const fixture = TestBed.createComponent(RecipeDetailTimerBarComponent);
        fixture.componentRef.setInput('recipeId', id);
        fixture.componentRef.setInput('hasCookingSteps', true);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;
        const rows = () => Array.from(root.querySelectorAll('li'), row => row.textContent);
        return { fixture, root, rows, progress: TestBed.inject(CookingProgressService) };
    }

    it('odlicza z zegara serwisu, zamraża pauzę i pokazuje zakończenie również po powrocie z tła', async () => {
        const { fixture, rows } = await setup(saved(running, paused, finished));
        expect(rows()).toEqual(['Ryż01:03Działa', 'Sos00:08Wstrzymany', 'Pieczeń00:00Zakończony']);

        now += 2300;
        tick();
        fixture.detectChanges();
        expect(rows()).toEqual(['Ryż01:00Działa', 'Sos00:08Wstrzymany', 'Pieczeń00:00Zakończony']);

        now += 60_000;
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        fixture.detectChanges();
        expect(rows()[0]).toBe('Ryż00:00Zakończony');
        expect(rows()[1]).toBe('Sos00:08Wstrzymany');
    });

    it('odtwarza czas po odświeżeniu i nie tworzy drugiego zegara', async () => {
        now += 5100;
        const { rows } = await setup(saved(running, paused));
        expect(rows()).toEqual(['Ryż00:57Działa', 'Sos00:08Wstrzymany']);
        expect(window.setInterval).toHaveBeenCalledTimes(1);
    });

    it('zachowuje kolejność pięciu timerów i rozdziela warianty oraz przepisy', async () => {
        const timers = Array.from({ length: 5 }, (_, i) => ({ ...paused, id: `${i}`, name: `T${i}` }));
        const { fixture, rows, root } = await setup(JSON.stringify({
            7: { item: 1, timers },
            8: { item: 1, timers: [finished] },
        }));
        expect(rows()).toEqual(timers.map(timer => `${timer.name}00:08Wstrzymany`));
        fixture.componentRef.setInput('recipeId', 8);
        fixture.detectChanges();
        expect(rows()).toEqual(['Pieczeń00:00Zakończony']);
        fixture.componentRef.setInput('recipeId', 9);
        fixture.detectChanges();
        expect(root.querySelector('section')).toBeNull();
    });

    it.each([undefined, '', '{', saved(), saved(running, running)])('nie renderuje paska dla zapisu %s', async raw => {
        const { root } = await setup(raw);
        expect(root.querySelector('section')).toBeNull();
    });

    it('bez identyfikatora nie odczytuje rekordu', async () => {
        const state = vi.spyOn(CookingProgressService.prototype, 'state');
        const { root } = await setup(saved(paused), null);
        expect(state).not.toHaveBeenCalled();
        expect(root.querySelector('section')).toBeNull();
    });

    it('reaguje na zmianę w drugiej karcie, zamknięcie i reset w trybie', async () => {
        const { fixture, root, rows, progress } = await setup(saved(paused));
        window.dispatchEvent(new StorageEvent('storage', {
            key: COOKING_PROGRESS_KEY, newValue: saved(finished, paused), storageArea: localStorage,
        }));
        fixture.detectChanges();
        expect(rows()).toEqual(['Pieczeń00:00Zakończony', 'Sos00:08Wstrzymany']);
        progress.removeTimer(7, finished.id);
        fixture.detectChanges();
        expect(rows()).toEqual(['Sos00:08Wstrzymany']);
        progress.reset(7);
        fixture.detectChanges();
        expect(root.querySelector('section')).toBeNull();
    });

    it('udostępnia wyłącznie Gotuj i blokuje wejście bez kroków item', async () => {
        const { fixture, root } = await setup(saved(running, paused, finished));
        const cook = vi.fn();
        fixture.componentInstance.cook.subscribe(cook);
        const button = root.querySelector<HTMLButtonElement>('button[aria-label="Otwórz tryb Gotuj"]')!;
        expect(root.querySelectorAll('button, input, a, [role="button"]')).toHaveLength(1);
        button.click();
        fixture.detectChanges();
        expect(cook).toHaveBeenCalledTimes(1);
        fixture.componentRef.setInput('hasCookingSteps', false);
        fixture.detectChanges();
        expect(button.disabled).toBe(true);
        button.click();
        fixture.detectChanges();
        expect(cook).toHaveBeenCalledTimes(1);
    });
});
