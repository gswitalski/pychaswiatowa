import 'zone.js';
import 'zone.js/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { AddToCookbookDialogComponent } from './add-to-cookbook-dialog.component';
import { AdminApiService } from '../../../core/services/admin-api.service';

describe('AddToCookbookDialogComponent', () => {
    let fixture: ComponentFixture<AddToCookbookDialogComponent>;
    let api: { getRecipeCookbookTargets: ReturnType<typeof vi.fn>; addRecipeToCookbooks: ReturnType<typeof vi.fn> };
    let dialogRef: { close: ReturnType<typeof vi.fn>; disableClose: boolean };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            getRecipeCookbookTargets: vi.fn().mockReturnValue(
                of({
                    data: [
                        { id: 1, title: 'Żółte śniadania', is_published: true, in_cookbook: false },
                        { id: 2, title: 'Zupy', is_published: false, in_cookbook: true },
                    ],
                })
            ),
            addRecipeToCookbooks: vi.fn().mockReturnValue(of({ added_cookbook_ids: [1] })),
        };
        dialogRef = { close: vi.fn(), disableClose: false };
        await TestBed.configureTestingModule({
            imports: [NoopAnimationsModule, AddToCookbookDialogComponent],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: { recipeId: 7 } },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(AddToCookbookDialogComponent);
        fixture.detectChanges();
    });

    it('ładuje pełną listę, rozpoznaje diakrytykę i blokuje istniejące powiązanie', () => {
        fixture.componentInstance.query.set('zolte');
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Żółte śniadania');
        expect(fixture.nativeElement.textContent).not.toContain('Zupy');
        const checkboxes = fixture.nativeElement.querySelectorAll('input[type="checkbox"]');
        expect(checkboxes.length).toBe(1);
        expect(checkboxes[0].hasAttribute('disabled')).toBe(false);
    });

    it('wysyła tylko nowe zaznaczenia i zamyka po sukcesie', () => {
        const checkbox = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
        checkbox.click();
        fixture.detectChanges();
        const save = [...fixture.nativeElement.querySelectorAll('button')].find(
            (button: HTMLButtonElement) => button.textContent?.includes('Dodaj')
        ) as HTMLButtonElement;
        save.click();
        fixture.detectChanges();

        expect(api.addRecipeToCookbooks).toHaveBeenCalledWith(7, { cookbook_ids: [1] });
        expect(dialogRef.close).toHaveBeenCalledWith({ action: 'saved' });
    });

    it('zostawia dialog otwarty po konflikcie', () => {
        api.addRecipeToCookbooks.mockReturnValue(
            throwError(() => ({ status: 409, message: 'Konflikt' }))
        );
        const checkbox = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
        checkbox.click();
        fixture.detectChanges();
        const save = [...fixture.nativeElement.querySelectorAll('button')].find(
            (button: HTMLButtonElement) => button.textContent?.includes('Dodaj')
        ) as HTMLButtonElement;
        save.click();
        fixture.detectChanges();

        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('Konflikt');
    });
});
