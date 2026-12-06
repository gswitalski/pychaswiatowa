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
import type { AdminCookbookRecipeSearchDto } from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbookRecipeDialogComponent } from './admin-cookbook-recipe-dialog.component';

const result = (id: number, inCookbook = false): AdminCookbookRecipeSearchDto => ({
    id,
    title: `Przepis ${id}`,
    variant_name: id === 1 ? 'Podstawowa' : 'Wegańska',
    author_username: id === 1 ? null : 'autor',
    in_cookbook: inCookbook,
});

describe('AdminCookbookRecipeDialogComponent', () => {
    let api: Record<string, ReturnType<typeof vi.fn>>;
    let dialogRef: { close: ReturnType<typeof vi.fn> };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            searchCookbookRecipes: vi.fn().mockReturnValue(of({ data: [result(1), result(2, true)], has_more: false })),
            addCookbookRecipes: vi.fn().mockReturnValue(of({})),
        };
        dialogRef = { close: vi.fn() };
        await TestBed.configureTestingModule({
            imports: [AdminCookbookRecipeDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: { cookbookId: 7 } },
            ],
        }).compileComponents();
    });

    function createComponent() {
        const fixture = TestBed.createComponent(AdminCookbookRecipeDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('zaczyna z pustym formularzem, wymaga dwóch znaków i anuluje bez zapisu', () => {
        const fixture = createComponent();
        expect(fixture.componentInstance.titleControl.value).toBe('');
        expect(fixture.nativeElement.textContent).not.toContain('Brak przepisów');
        fixture.componentInstance.titleControl.setValue(' a ');
        fixture.componentInstance.search(' a ');
        fixture.detectChanges();
        expect(api.searchCookbookRecipes).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('Wpisz co najmniej 2 znaki.');
        fixture.componentInstance.cancel();
        expect(dialogRef.close).toHaveBeenCalledWith();
        expect(api.addCookbookRecipes).not.toHaveBeenCalled();
    });

    it('wyszukuje, czyści zaznaczenia, ogranicza wynik i blokuje istniejącą relację', () => {
        const manyResults = Array.from({ length: 26 }, (_, index) => result(index + 1));
        api.searchCookbookRecipes.mockReturnValueOnce(of({
            data: manyResults,
            has_more: false,
        }));
        const fixture = createComponent();
        fixture.componentInstance.selectedIds.set([99]);
        fixture.componentInstance.search(' zupy ');
        fixture.detectChanges();
        expect(api.searchCookbookRecipes).toHaveBeenCalledWith(7, 'zupy');
        expect(fixture.componentInstance.selectedIds()).toEqual([]);
        expect(fixture.componentInstance.hasMore()).toBe(true);
        expect(fixture.nativeElement.textContent).toContain('Doprecyzuj tytuł. Znaleziono więcej przepisów.');
        const checkboxes = fixture.nativeElement.querySelectorAll('mat-checkbox');
        expect(checkboxes.length).toBe(25);
    });

    it('ignoruje starszą odpowiedź wyszukiwania po nowszym żądaniu', () => {
        const first = new Subject<{ data: AdminCookbookRecipeSearchDto[]; has_more: boolean }>();
        const second = new Subject<{ data: AdminCookbookRecipeSearchDto[]; has_more: boolean }>();
        api.searchCookbookRecipes.mockReturnValueOnce(first).mockReturnValueOnce(second);
        const fixture = createComponent();
        fixture.componentInstance.search('stare');
        fixture.componentInstance.search('nowe');
        second.next({ data: [result(2)], has_more: false });
        first.next({ data: [result(1)], has_more: false });
        expect(fixture.componentInstance.results().map((item) => item.id)).toEqual([2]);
    });

    it('dodaje zaznaczone przepisy, blokuje drugie wysłanie i obsługuje oba błędy', () => {
        const request = new Subject<unknown>();
        api.addCookbookRecipes.mockReturnValue(request);
        const fixture = createComponent();
        fixture.componentInstance.results.set([result(1)]);
        fixture.componentInstance.toggle(result(1), true);
        fixture.componentInstance.add();
        fixture.componentInstance.add();
        expect(api.addCookbookRecipes).toHaveBeenCalledTimes(1);
        expect(api.addCookbookRecipes).toHaveBeenCalledWith(7, { recipe_ids: [1] });
        request.next({});
        expect(dialogRef.close).toHaveBeenCalledWith({ added: true });

        api.addCookbookRecipes.mockReturnValueOnce(throwError(() => ({ status: 409 })));
        fixture.componentInstance.isSaving.set(false);
        fixture.componentInstance.add();
        expect(fixture.componentInstance.errorMessage()).toContain('Część zaznaczonych');

        api.addCookbookRecipes.mockReturnValueOnce(throwError(() => ({ status: 500 })));
        fixture.componentInstance.add();
        expect(fixture.componentInstance.errorMessage()).toBe('Nie udało się dodać przepisów.');
    });

    it('wysłanie formularza dodaje przepisy i blokuje natywne przeładowanie strony', () => {
        const fixture = createComponent();
        fixture.componentInstance.results.set([result(1)]);
        fixture.componentInstance.toggle(result(1), true);
        fixture.detectChanges();
        const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
        const event = new Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(api.addCookbookRecipes).toHaveBeenCalledWith(7, { recipe_ids: [1] });
    });
});
