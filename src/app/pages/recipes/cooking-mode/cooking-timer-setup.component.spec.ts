import 'zone.js';
import 'zone.js/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CookingTimerStatus } from '../../../core/services/cooking-progress.service';
import { CookingTimerSetupComponent, CookingTimerSetupPlay } from './cooking-timer-setup.component';

describe('CookingTimerSetupComponent', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    afterEach(() => {
        TestBed.resetTestingModule();
    });

    async function setup(
        initialMs = 300_000,
        liveMs: number | null = null,
        status: CookingTimerStatus | null = null,
        timerName = '',
    ) {
        await TestBed.configureTestingModule({
            imports: [CookingTimerSetupComponent, NoopAnimationsModule],
        }).compileComponents();
        const fixture = TestBed.createComponent(CookingTimerSetupComponent);
        fixture.componentRef.setInput('initialMs', initialMs);
        fixture.componentRef.setInput('liveMs', liveMs);
        fixture.componentRef.setInput('status', status);
        fixture.componentRef.setInput('timerName', timerName);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;
        const play = vi.fn();
        const closed = vi.fn();
        fixture.componentInstance.started.subscribe(play);
        fixture.componentInstance.dismissed.subscribe(closed);
        const time = () => root.querySelector('.timer-setup-time')?.textContent?.trim();
        const edit = (label: string, value: string) => {
            const input = root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        };
        return { fixture, root, play, closed, time, edit };
    }

    it('pokazuje 5:00, przyrosty i play bez startu przed zatwierdzeniem', async () => {
        const { root, play, time } = await setup();
        expect(time()).toBe('5:00');
        expect(root.querySelector('button[aria-label="+0:30"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="+1:00"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="+5:00"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="Uruchom timer"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="Zamknij okno timera"]')).toBeTruthy();
        expect(play).not.toHaveBeenCalled();
        const scss = readFileSync(join(import.meta.dirname, 'cooking-timer-setup.component.scss'), 'utf8');
        expect(scss).toMatch(/position:\s*fixed/);
        expect(scss).toMatch(/inset:\s*0/);
        expect(scss).toMatch(/env\(safe-area-inset-top\)/);
        expect(scss).toMatch(/--mat-sys-background/);
    });

    it('dokłada czas, przyjmuje wpis minut i sekund oraz emituje play', async () => {
        const { fixture, root, play, time, edit } = await setup();
        root.querySelector<HTMLButtonElement>('button[aria-label="+0:30"]')!.click();
        fixture.detectChanges();
        expect(time()).toBe('5:30');
        root.querySelector<HTMLButtonElement>('button[aria-label="+1:00"]')!.click();
        fixture.detectChanges();
        root.querySelector<HTMLButtonElement>('button[aria-label="+5:00"]')!.click();
        fixture.detectChanges();
        expect(time()).toBe('11:30');
        root.querySelector<HTMLButtonElement>('.timer-setup-time')!.click();
        fixture.detectChanges();
        edit('Minuty', '90');
        edit('Sekundy', '0');
        expect(root.querySelector<HTMLInputElement>('input[aria-label="Minuty"]')?.value).toBe('90');
        root.querySelector<HTMLButtonElement>('button[aria-label="Uruchom timer"]')!.click();
        expect(play).toHaveBeenCalledWith({ remainingMs: 5_400_000, keepRunning: false } satisfies CookingTimerSetupPlay);
    });

    it('blokuje play przy pustym, zerowym, niecałkowitym czasie i sekundach poza 0–59', async () => {
        const { fixture, root, play, edit } = await setup();
        root.querySelector<HTMLButtonElement>('.timer-setup-time')!.click();
        fixture.detectChanges();
        for (const [minutes, seconds] of [['', '0'], ['0', '0'], ['1.5', '0'], ['1', '60'], ['abc', '10']]) {
            edit('Minuty', minutes);
            edit('Sekundy', seconds);
            root.querySelector<HTMLButtonElement>('button[aria-label="Uruchom timer"]')!.click();
            fixture.detectChanges();
            expect(play).not.toHaveBeenCalled();
            expect(root.querySelector('[role=alert]')).toBeTruthy();
            expect(root.querySelector('.timer-setup')).toBeTruthy();
        }
    });

    it('odlicza na żywo do pierwszej edycji i przy play bez zmiany zostawia bieg', async () => {
        const { fixture, play, time } = await setup(10_000, 7_000);
        expect(time()).toBe('0:07');
        fixture.componentRef.setInput('liveMs', 5_000);
        fixture.detectChanges();
        expect(time()).toBe('0:05');
        fixture.nativeElement.querySelector('button[aria-label="Uruchom timer"]').click();
        expect(play).toHaveBeenCalledWith({ remainingMs: 5_000, keepRunning: true });
    });

    it('działający timer bez zmiany czasu pokazuje Pauza i Zamknij, bez play', async () => {
        const { fixture, root } = await setup(10_000, 7_000, 'running', 'Krok 1');
        expect(root.querySelector('button[aria-label="Uruchom timer"]')).toBeNull();
        expect(root.querySelector('button[aria-label="Pauza: Krok 1"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="Usuń: Krok 1"]')).toBeTruthy();
        root.querySelector<HTMLButtonElement>('button[aria-label="+0:30"]')!.click();
        fixture.detectChanges();
        expect(root.querySelector('button[aria-label="Uruchom timer"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="Pauza: Krok 1"]')).toBeNull();
    });

    it('zamyka okno przyciskiem i kliknięciem w tło', async () => {
        const { fixture, root, closed } = await setup();
        root.querySelector<HTMLButtonElement>('button[aria-label="Zamknij okno timera"]')!.click();
        expect(closed).toHaveBeenCalledTimes(1);
        root.querySelector('.timer-setup')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        fixture.detectChanges();
        expect(closed).toHaveBeenCalledTimes(2);
    });

    it('emituje pauseRequested, resumeRequested i resetRequested z ikon sterowania', async () => {
        const { fixture, root } = await setup(10_000, 7_000, 'running', 'Krok 1');
        const pauseRequested = vi.fn();
        const resumeRequested = vi.fn();
        const resetRequested = vi.fn();
        fixture.componentInstance.pauseRequested.subscribe(pauseRequested);
        fixture.componentInstance.resumeRequested.subscribe(resumeRequested);
        fixture.componentInstance.resetRequested.subscribe(resetRequested);
        root.querySelector<HTMLButtonElement>('button[aria-label="Pauza: Krok 1"]')!.click();
        expect(pauseRequested).toHaveBeenCalledTimes(1);

        fixture.componentRef.setInput('status', 'paused');
        fixture.detectChanges();
        root.querySelector<HTMLButtonElement>('button[aria-label="Wznów: Krok 1"]')!.click();
        root.querySelector<HTMLButtonElement>('button[aria-label="Resetuj: Krok 1"]')!.click();
        expect(resumeRequested).toHaveBeenCalledTimes(1);
        expect(resetRequested).toHaveBeenCalledTimes(1);
    });

    it('odejmuje czas przyciskami minus i edytuje minuty oraz sekundy polami type=number', async () => {
        const { fixture, root, play, time } = await setup(10_000, 7_000, 'running', 'Krok 1');
        expect(root.querySelector('button[aria-label="-0:30"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="-1:00"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="-5:00"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="Uruchom timer"]')).toBeNull();

        root.querySelector<HTMLButtonElement>('button[aria-label="-0:30"]')!.click();
        fixture.detectChanges();
        expect(time()).toBe('0:00');
        expect(root.querySelector('button[aria-label="Uruchom timer"]')).toBeTruthy();
        expect(root.querySelector('button[aria-label="Pauza: Krok 1"]')).toBeNull();
        root.querySelector<HTMLButtonElement>('button[aria-label="-1:00"]')!.click();
        fixture.detectChanges();
        root.querySelector<HTMLButtonElement>('button[aria-label="-5:00"]')!.click();
        fixture.detectChanges();
        expect(time()).toBe('0:00');
        root.querySelector<HTMLButtonElement>('button[aria-label="Uruchom timer"]')!.click();
        fixture.detectChanges();
        expect(play).not.toHaveBeenCalled();
        expect(root.querySelector('[role=alert]')).toBeTruthy();

        root.querySelector<HTMLButtonElement>('.timer-setup-time')!.click();
        fixture.detectChanges();
        const minutes = root.querySelector<HTMLInputElement>('input[aria-label="Minuty"]')!;
        const seconds = root.querySelector<HTMLInputElement>('input[aria-label="Sekundy"]')!;
        expect(minutes.type).toBe('number');
        expect(minutes.min).toBe('0');
        expect(minutes.step).toBe('1');
        expect(seconds.type).toBe('number');
        expect(seconds.min).toBe('0');
        expect(seconds.max).toBe('59');
        expect(seconds.step).toBe('1');
        minutes.value = '2';
        minutes.dispatchEvent(new Event('input'));
        minutes.dispatchEvent(new Event('change'));
        seconds.value = '15';
        seconds.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(root.querySelector('.timer-setup-fields')).toBeTruthy();
        root.querySelector<HTMLButtonElement>('button[aria-label="Uruchom timer"]')!.click();
        expect(play).toHaveBeenCalledWith({ remainingMs: 135_000, keepRunning: false } satisfies CookingTimerSetupPlay);

        const scss = readFileSync(join(import.meta.dirname, 'cooking-timer-setup.component.scss'), 'utf8');
        expect(scss).not.toMatch(/appearance:\s*none/);
        expect(scss).not.toMatch(/webkit-inner-spin-button/);
        expect(scss).not.toMatch(/webkit-outer-spin-button/);
    });
});
