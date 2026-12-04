import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GetAdminRecipeIngredientsResponseDto } from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminRecipeIngredientsDialogComponent } from './admin-recipe-ingredients-dialog.component';

const data = { recipeId: 42, recipeName: '  Zupa  ', variantName: '  Wege  ' };

function response(
    overrides: Partial<GetAdminRecipeIngredientsResponseDto> = {}
): GetAdminRecipeIngredientsResponseDto {
    return {
        recipe_id: 42,
        recipe_name: 'Zupa',
        variant_name: 'Wege',
        ingredients: [
            { type: 'header', content: 'Warzywa' },
            { type: 'item', content: '  Marchew  ' },
            { type: 'item', content: ' ' },
            { type: 'item', content: 'Marchew' },
        ],
        normalized_ingredients_status: 'READY',
        normalized_names: [' marchew ', 'marchew', ' '],
        ...overrides,
    };
}

describe('AdminRecipeIngredientsDialogComponent', () => {
    let api: {
        getRecipeIngredients: ReturnType<typeof vi.fn>;
        normalizeRecipeIngredients: ReturnType<typeof vi.fn>;
    };
    const dialogRef = { close: vi.fn() };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            getRecipeIngredients: vi.fn().mockReturnValue(of(response())),
            normalizeRecipeIngredients: vi.fn().mockReturnValue(
                of({ recipe_id: 42, status: 'PENDING' })
            ),
        };
        vi.clearAllMocks();
        await TestBed.configureTestingModule({
            imports: [AdminRecipeIngredientsDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data },
            ],
        }).compileComponents();
    });

    it('buduje tytuł, filtruje pozycje i zachowuje duplikaty bez ilości', () => {
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();
        expect(fixture.componentInstance.title).toBe('  Zupa   — Wege');
        expect(fixture.componentInstance.items()).toEqual(['Marchew', 'Marchew']);
        expect(fixture.componentInstance.normalizedNames()).toEqual(['marchew', 'marchew']);
        expect(fixture.nativeElement.textContent).not.toContain('Warzywa');
        expect(fixture.nativeElement.textContent).not.toContain('100 g');
    });

    it.each([
        ['PENDING', 'Normalizacja w toku.'],
        ['FAILED', 'Normalizacja nie powiodła się.'],
    ] as const)('pokazuje status %s i ukrywa starsze nazwy', (status, message) => {
        api.getRecipeIngredients.mockReturnValue(of(response({
            normalized_ingredients_status: status,
            normalized_names: ['stara nazwa'],
        })));
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();
        expect(fixture.componentInstance.normalizedNames()).toEqual([]);
        expect(fixture.nativeElement.textContent).toContain(message);
        expect(fixture.nativeElement.textContent).not.toContain('stara nazwa');
    });

    it('pokazuje niezależne komunikaty pustki oraz błąd i retry', () => {
        api.getRecipeIngredients
            .mockReturnValueOnce(of(response({ ingredients: [], normalized_names: [] })))
            .mockReturnValueOnce(throwError(() => new Error('network')))
            .mockReturnValueOnce(of(response()));
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Brak składników.');
        expect(fixture.nativeElement.textContent).toContain('Brak nazw znormalizowanych.');
        fixture.componentInstance.load();
        fixture.detectChanges();
        expect(fixture.componentInstance.error()).toBe(true);
        expect(fixture.nativeElement.textContent).toContain('Nie udało się wczytać składników.');
        fixture.componentInstance.load();
        fixture.detectChanges();
        expect(fixture.componentInstance.error()).toBe(false);
        expect(fixture.componentInstance.items()).toEqual(['Marchew', 'Marchew']);
    });

    it('odrzuca niespójny DTO', () => {
        api.getRecipeIngredients.mockReturnValue(of({ ...response(), recipe_id: 7 }));
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();
        expect(fixture.componentInstance.error()).toBe(true);
    });

    it('ignoruje spóźnioną odpowiedź starszego żądania', () => {
        const first = new Subject<GetAdminRecipeIngredientsResponseDto>();
        const second = new Subject<GetAdminRecipeIngredientsResponseDto>();
        api.getRecipeIngredients.mockReturnValueOnce(first).mockReturnValueOnce(second);
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.componentInstance.load();
        second.next(response({ recipe_name: 'Nowsza' }));
        first.next(response({ recipe_name: 'Spóźniona', ingredients: [] }));
        expect(fixture.componentInstance.items()).toEqual(['Marchew', 'Marchew']);
        expect(fixture.componentInstance.response()?.recipe_name).toBe('Nowsza');
    });

    it('wymaga potwierdzenia i uruchamia normalizację dopiero po jego wyborze', () => {
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();

        const button = fixture.nativeElement.querySelector('[data-normalize-action]') as HTMLButtonElement;
        button.click();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain(
            'Ponowna normalizacja zastąpi obecne nazwy. Kontynuować?'
        );
        expect(api.normalizeRecipeIngredients).not.toHaveBeenCalled();

        (fixture.nativeElement.querySelector('[data-confirm-action]') as HTMLButtonElement).click();
        expect(api.normalizeRecipeIngredients).toHaveBeenCalledWith(42);
        expect(fixture.componentInstance.response()?.normalized_ingredients_status).toBe('PENDING');
        expect(fixture.componentInstance.normalizedNames()).toEqual([]);
    });

    it('pozwala uruchomić normalizację od nowa przy statusie PENDING', () => {
        api.getRecipeIngredients.mockReturnValue(
            of(response({ normalized_ingredients_status: 'PENDING', normalized_names: [] }))
        );
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();

        const button = fixture.nativeElement.querySelector('[data-normalize-action]') as HTMLButtonElement;
        expect(button).toBeTruthy();
        expect(button.hasAttribute('disabled')).toBe(false);
        expect(button.textContent).toContain('Normalizuj ponownie');

        button.click();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain(
            'Normalizacja już trwa. Uruchomienie jej od nowa zastąpi bieżące zadanie. Kontynuować?'
        );
        expect(api.normalizeRecipeIngredients).not.toHaveBeenCalled();

        (fixture.nativeElement.querySelector('[data-confirm-action]') as HTMLButtonElement).click();
        expect(api.normalizeRecipeIngredients).toHaveBeenCalledWith(42);
    });

    it('blokuje przycisk przy PENDING, gdy przepis nie ma pozycji item', () => {
        api.getRecipeIngredients.mockReturnValue(
            of(response({
                normalized_ingredients_status: 'PENDING',
                ingredients: [{ type: 'header', content: 'Warzywa' }],
            }))
        );
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();

        const button = fixture.nativeElement.querySelector('[data-normalize-action]') as HTMLButtonElement;
        expect(button.hasAttribute('disabled')).toBe(true);
        expect(button.textContent).toContain('Brak składników do normalizacji.');
    });

    it('przy błędzie uruchomienia przywraca poprzednią treść', () => {
        api.normalizeRecipeIngredients.mockReturnValue(throwError(() => new Error('network')));
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();
        fixture.componentInstance.normalize();
        fixture.detectChanges();

        expect(fixture.componentInstance.response()?.normalized_ingredients_status).toBe('READY');
        expect(fixture.componentInstance.actionError()).toBe(
            'Nie udało się uruchomić normalizacji.'
        );
    });

    it('aktywuje ręczne odświeżanie po błędzie pollingu bez czyszczenia treści', () => {
        vi.useFakeTimers();
        api.normalizeRecipeIngredients.mockReturnValue(of({ recipe_id: 42, status: 'PENDING' }));
        api.getRecipeIngredients
            .mockReturnValueOnce(of(response()))
            .mockReturnValueOnce(throwError(() => new Error('network')));
        const fixture = TestBed.createComponent(AdminRecipeIngredientsDialogComponent);
        fixture.detectChanges();
        fixture.componentInstance.normalize();
        vi.advanceTimersByTime(5000);
        expect(fixture.componentInstance.actionError()).toBe('Nie udało się odświeżyć statusu.');
        expect(fixture.componentInstance.response()?.recipe_id).toBe(42);
        vi.useRealTimers();
    });
});
