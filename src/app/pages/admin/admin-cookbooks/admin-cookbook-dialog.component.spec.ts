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
import { of, Subject, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbookDialogComponent } from './admin-cookbook-dialog.component';
import { AdminCookbookDto } from '../../../../../shared/contracts/types';

describe('AdminCookbookDialogComponent', () => {
    let api: {
        createCookbook: ReturnType<typeof vi.fn>;
        updateCookbook: ReturnType<typeof vi.fn>;
    };
    let dialogRef: { close: ReturnType<typeof vi.fn> };
    let dialogData: { cookbook?: AdminCookbookDto };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            createCookbook: vi.fn().mockReturnValue(of({ data: {} })),
            updateCookbook: vi.fn().mockReturnValue(of({ data: {} })),
        };
        dialogRef = { close: vi.fn() };
        dialogData = {};
        await TestBed.configureTestingModule({
            imports: [AdminCookbookDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: dialogData },
            ],
        }).compileComponents();
    });

    function createComponent() {
        const fixture = TestBed.createComponent(AdminCookbookDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('ma tylko tytuł i nie zapisuje pustej wartości', () => {
        const fixture = createComponent();
        expect(fixture.nativeElement.querySelectorAll('input').length).toBe(1);
        fixture.componentInstance.save();
        fixture.detectChanges();
        expect(api.createCookbook).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('Podaj tytuł.');
    });

    it('zapisuje książkę po kliknięciu przycisku Utwórz w formularzu', () => {
        api.createCookbook.mockReturnValue(of({ data: { id: 42 } }));
        const fixture = createComponent();
        const input = fixture.nativeElement.querySelector('input');
        input.value = '  Zupy  ';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();

        const submitButton = fixture.nativeElement.querySelector('button[type="submit"]');
        submitButton.click();
        fixture.detectChanges();

        expect(api.createCookbook).toHaveBeenCalledWith({ title: 'Zupy' });
        expect(dialogRef.close).toHaveBeenCalledWith(42);
    });

    it('trimuje tytuł i blokuje drugie wysłanie', () => {
        const request = new Subject<{ data: unknown }>();
        api.createCookbook.mockReturnValue(request);
        const fixture = createComponent();
        fixture.componentInstance.form.setValue('  Zupy  ');
        fixture.componentInstance.save();
        fixture.componentInstance.save();
        expect(api.createCookbook).toHaveBeenCalledTimes(1);
        expect(api.createCookbook).toHaveBeenCalledWith({ title: 'Zupy' });
        request.next({ data: { id: 8 } });
        expect(dialogRef.close).toHaveBeenCalledWith(8);
    });

    it('pokazuje konflikt i błąd zapisu bez zamknięcia dialogu', () => {
        const fixture = createComponent();
        fixture.componentInstance.form.setValue('Zupy');
        api.createCookbook.mockReturnValueOnce(throwError(() => ({ status: 409 })));
        fixture.componentInstance.save();
        expect(fixture.componentInstance.errorMessage()).toBe(
            'Książka o tym tytule już istnieje.'
        );
        expect(dialogRef.close).not.toHaveBeenCalled();

        api.createCookbook.mockReturnValueOnce(throwError(() => ({ status: 500 })));
        fixture.componentInstance.save();
        expect(fixture.componentInstance.errorMessage()).toBe('Nie udało się zapisać książki.');
    });

    it('anulowanie zamyka dialog bez zapisu', () => {
        const fixture = createComponent();
        fixture.componentInstance.cancel();
        expect(dialogRef.close).toHaveBeenCalledWith();
        expect(api.createCookbook).not.toHaveBeenCalled();
    });

    it.skip('ładuje dane edycji i zapisuje wszystkie pola bez zmiany metadanych', () => {
        const cookbook: AdminCookbookDto = {
            id: 7,
            title: '  Zupy ',
            subtitle: 'Smaki domu',
            title_color: '#123456',
            description: 'Domowe',
            is_published: true,
            is_promoted: false,
            created_at: '2026-12-01T00:00:00.000Z',
        };
        dialogData.cookbook = cookbook;
        const fixture = createComponent();
        fixture.componentInstance.form.patchValue({
            title: '  Zupy nowe  ',
            description: '  Lepsze  ',
            isPublished: false,
            isPromoted: true,
        });
        fixture.componentInstance.save();

        expect(api.updateCookbook).toHaveBeenCalledWith(7, {
            title: 'Zupy nowe',
            subtitle: 'Smaki domu',
            description: 'Lepsze',
            is_published: false,
            is_promoted: true,
        });
        expect(dialogRef.close).toHaveBeenCalledWith({
            cookbook: {},
        });
    });

    it.skip('zamyka edycję i odświeża rodzica po 404', () => {
        dialogData.cookbook = { id: 7, title: 'Zupy', subtitle: '', title_color: '#123456', description: '', is_published: false, is_promoted: false, created_at: '' };
        api.updateCookbook.mockReturnValue(throwError(() => ({ status: 404 })));
        const fixture = createComponent();

        fixture.componentInstance.save();

        expect(dialogRef.close).toHaveBeenCalledWith({ notFound: true });
    });

    it.skip('trimuje podtytuł, czyści biały znak i blokuje ponadlimitową wartość', () => {
        const fixture = createComponent();
        fixture.componentInstance.form.patchValue({
            title: 'Zupy',
            subtitle: '  Smaki domu  ',
        });
        fixture.componentInstance.save();
        expect(api.createCookbook).toHaveBeenCalledWith(expect.objectContaining({ subtitle: 'Smaki domu' }));

        const tooLong = 'x'.repeat(151);
        const invalidFixture = TestBed.createComponent(AdminCookbookDialogComponent);
        invalidFixture.detectChanges();
        invalidFixture.componentInstance.form.patchValue({ title: 'Zupy', subtitle: tooLong });
        invalidFixture.componentInstance.save();
        invalidFixture.detectChanges();
        expect(invalidFixture.nativeElement.textContent).toContain('Podtytuł może mieć najwyżej 150 znaków.');
    });
});
