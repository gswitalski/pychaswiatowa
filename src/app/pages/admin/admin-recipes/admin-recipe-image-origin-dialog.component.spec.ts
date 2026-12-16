import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminRecipeImageOriginDialogComponent } from './admin-recipe-image-origin-dialog.component';

describe('AdminRecipeImageOriginDialogComponent (PS-157)', () => {
    let fixture: ComponentFixture<AdminRecipeImageOriginDialogComponent>;
    let api: { setRecipeImageOrigin: ReturnType<typeof vi.fn> };
    let dialogRef: { close: ReturnType<typeof vi.fn> };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = { setRecipeImageOrigin: vi.fn().mockReturnValue(of({ recipe_id: 7, image_origin: 'photography', image_origin_locked: false })) };
        dialogRef = { close: vi.fn() };
        await TestBed.configureTestingModule({
            imports: [AdminRecipeImageOriginDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: { recipeId: 7, recipeName: 'Zupa' } },
                { provide: MatSnackBar, useValue: { open: vi.fn() } },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(AdminRecipeImageOriginDialogComponent);
        fixture.detectChanges();
    });

    it('scen. 7: pokazuje trzy klasyfikacje i zapisuje wyłącznie pochodzenie', () => {
        expect(fixture.nativeElement.querySelectorAll('.origin-options button')).toHaveLength(3);
        fixture.componentInstance.select('full_visualization');
        fixture.componentInstance.save();
        expect(api.setRecipeImageOrigin).toHaveBeenCalledWith(7, 'full_visualization');
        expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('scen. 8: nie zamyka dialogu po odmowie 409/403', () => {
        api.setRecipeImageOrigin.mockReturnValue(throwError(() => ({ status: 409 })));
        fixture.componentInstance.save();
        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(fixture.componentInstance.error()).toContain('Nie można zmienić');
    });
});
