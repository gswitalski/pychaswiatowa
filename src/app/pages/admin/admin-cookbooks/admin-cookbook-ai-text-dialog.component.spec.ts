import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbookAiTextDialogComponent } from './admin-cookbook-ai-text-dialog.component';

describe('AdminCookbookAiTextDialogComponent', () => {
    let api: {
        generateCookbookAiText: ReturnType<typeof vi.fn>;
        saveCookbookAiText: ReturnType<typeof vi.fn>;
    };
    let dialogRef: { close: ReturnType<typeof vi.fn>; disableClose: boolean };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            generateCookbookAiText: vi.fn().mockReturnValue(of({
                data: { subtitle: 'Wygenerowany podtytuł', description: 'Wygenerowany opis' },
            })),
            saveCookbookAiText: vi.fn().mockReturnValue(of({
                data: { cookbook: {}, recipes: [] },
            })),
        };
        dialogRef = { close: vi.fn(), disableClose: false };
        await TestBed.configureTestingModule({
            imports: [AdminCookbookAiTextDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                {
                    provide: MAT_DIALOG_DATA,
                    useValue: {
                        cookbookId: 7,
                        title: 'Zupy',
                        subtitle: 'Stary podtytuł',
                        description: 'Stary opis',
                    },
                },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: Router, useValue: { navigate: vi.fn() } },
            ],
        }).compileComponents();
    });

    function createComponent() {
        const fixture = TestBed.createComponent(AdminCookbookAiTextDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('generuje jedną propozycję, pokazuje oba pola i liczniki Unicode', () => {
        const fixture = createComponent();
        expect(api.generateCookbookAiText).toHaveBeenCalledTimes(1);
        expect(fixture.nativeElement.querySelector('input').value).toBe('Wygenerowany podtytuł');
        expect(fixture.nativeElement.querySelector('textarea').value).toBe('Wygenerowany opis');

        fixture.componentInstance.subtitle.set('😀'.repeat(150));
        fixture.componentInstance.description.set('ą'.repeat(500));
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('150/150 znaków');
        expect(fixture.nativeElement.textContent).toContain('500/500 znaków');
        expect(fixture.componentInstance.canSave()).toBe(true);
    });

    it('blokuje zapis po przekroczeniu limitu i zachowuje poprawki', () => {
        const fixture = createComponent();
        fixture.componentInstance.subtitle.set('x'.repeat(151));
        fixture.componentInstance.description.set('moja poprawka');
        fixture.detectChanges();
        expect(fixture.componentInstance.canSave()).toBe(false);
        fixture.componentInstance.save();
        expect(api.saveCookbookAiText).not.toHaveBeenCalled();
        expect(fixture.componentInstance.description()).toBe('moja poprawka');
    });

    it('wysyła wspólny payload bez trimowania i blokuje zamknięcie podczas zapisu', () => {
        const pending = new Subject<unknown>();
        api.saveCookbookAiText.mockReturnValueOnce(pending);
        const fixture = createComponent();
        fixture.componentInstance.subtitle.set('  własny podtytuł  ');
        fixture.componentInstance.description.set('własny opis');
        fixture.componentInstance.save();
        expect(api.saveCookbookAiText).toHaveBeenCalledWith(7, {
            subtitle: '  własny podtytuł  ',
            description: 'własny opis',
            expected_subtitle: 'Stary podtytuł',
            expected_description: 'Stary opis',
        });
        expect(dialogRef.disableClose).toBe(true);
        fixture.componentInstance.close();
        expect(dialogRef.close).not.toHaveBeenCalled();
        pending.next({ data: { cookbook: {}, recipes: [] } });
        expect(dialogRef.close).toHaveBeenCalledWith({
            cookbook: { cookbook: {}, recipes: [] },
        });
    });

    it('zachowuje poprawki po 409 i nie pozwala nadpisać nowszych danych', () => {
        api.saveCookbookAiText.mockReturnValueOnce(throwError(() => ({ status: 409 })));
        const fixture = createComponent();
        fixture.componentInstance.subtitle.set('moja wersja');
        fixture.componentInstance.save();
        fixture.detectChanges();
        expect(fixture.componentInstance.error()).toContain('zmieniona wcześniej');
        expect(fixture.componentInstance.subtitle()).toBe('moja wersja');
        expect(fixture.componentInstance.canSave()).toBe(false);
        expect(fixture.nativeElement.textContent).not.toContain('Spróbuj ponownie');
    });

    it('po przejściowym błędzie pozwala ponowić zapis bez ponownego generowania', () => {
        api.saveCookbookAiText.mockReturnValueOnce(throwError(() => ({ status: 500 })));
        const fixture = createComponent();
        fixture.componentInstance.description.set('poprawiony opis');
        fixture.componentInstance.save();
        fixture.detectChanges();
        expect(fixture.componentInstance.canSave()).toBe(true);
        expect(fixture.nativeElement.textContent).not.toContain('Spróbuj ponownie');
        fixture.componentInstance.save();
        expect(api.generateCookbookAiText).toHaveBeenCalledTimes(1);
        expect(api.saveCookbookAiText).toHaveBeenLastCalledWith(7, expect.objectContaining({
            description: 'poprawiony opis',
        }));
    });

    it('ignoruje spóźnioną odpowiedź po anulowaniu dialogu', () => {
        const pending = new Subject<unknown>();
        api.generateCookbookAiText.mockReturnValueOnce(pending);
        const fixture = createComponent();
        fixture.componentInstance.close();
        pending.next({ data: { subtitle: 'Spóźniony', description: 'Spóźniony opis' } });
        expect(dialogRef.close).toHaveBeenCalledTimes(1);
        expect(fixture.componentInstance.subtitle()).toBe('');
    });
});
