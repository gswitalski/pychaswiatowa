import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GetAdminRecipeDetailVisitsResponseDto } from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminRecipeVisitsDialogComponent } from './admin-recipe-visits-dialog.component';

const dialogData = { recipeId: 42, recipeName: 'Szarlotka' };

function visitResponse(
    data: GetAdminRecipeDetailVisitsResponseDto['data'],
    pagination = {
        currentPage: 1,
        pageSize: 25,
        totalPages: 1,
        totalItems: data.length,
    }
): GetAdminRecipeDetailVisitsResponseDto {
    return { data, pagination };
}

function visit(
    id: number,
    overrides: Partial<GetAdminRecipeDetailVisitsResponseDto['data'][number]> = {}
): GetAdminRecipeDetailVisitsResponseDto['data'][number] {
    return {
        id,
        variant_name: 'Klasyczny',
        visited_at: '2026-05-03T10:15:00.000Z',
        variant_exists: true,
        visitor: { kind: 'user', label: 'Kasia', email: 'kasia@example.com' },
        ...overrides,
    };
}

describe('AdminRecipeVisitsDialogComponent', () => {
    let api: { getRecipeVisits: ReturnType<typeof vi.fn> };
    const dialogRef = { close: vi.fn() };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = { getRecipeVisits: vi.fn().mockReturnValue(of(visitResponse([]))) };
        vi.clearAllMocks();
        await TestBed.configureTestingModule({
            imports: [AdminRecipeVisitsDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: dialogData },
            ],
        }).compileComponents();
    });

    it('renderuje przycisk aria-label Zamknij z ikoną w prawym górnym rogu', () => {
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.detectChanges();

        const closeButton = fixture.nativeElement.querySelector(
            'button[aria-label="Zamknij"]'
        ) as HTMLButtonElement | null;

        expect(closeButton).toBeTruthy();
        expect(closeButton?.classList.contains('visits-dialog__close')).toBe(true);
        expect(closeButton?.querySelector('mat-icon')?.textContent?.trim()).toBe('close');
        expect(closeButton?.textContent).not.toContain('×');
    });

    it('ładuje pierwszą stronę, renderuje kolejność API i wszystkie etykiety', () => {
        api.getRecipeVisits.mockReturnValue(
            of(visitResponse([
                visit(1, {
                    variant_name: 'Pikantny',
                    visitor: { kind: 'user', label: 'Anna', email: 'anna@example.com' },
                }),
                visit(2, {
                    variant_name: null,
                    visitor: { kind: 'guest', label: 'Gość' },
                }),
                visit(3, {
                    variant_exists: false,
                    visitor: { kind: 'deleted', label: 'Konto usunięte' },
                }),
            ]))
        );
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.detectChanges();

        expect(api.getRecipeVisits).toHaveBeenCalledWith(42, { page: 1, page_size: 25 });
        expect(fixture.nativeElement.textContent).toContain('Wejścia: Szarlotka');
        const rows = Array.from(fixture.nativeElement.querySelectorAll('tbody tr')).map(
            (row: Element) => row.textContent?.replace(/\s+/g, ' ').trim()
        );
        expect(rows).toHaveLength(3);
        expect(rows[0]).toContain('Pikantny');
        expect(rows[1]).toContain('Wariant bez nazwy');
        expect(rows[2]).toContain('Wariant usunięty');
        expect(fixture.nativeElement.textContent).toContain('Anna');
        expect(fixture.nativeElement.textContent).toContain('anna@example.com');
        expect(fixture.nativeElement.textContent).toContain('Gość');
        expect(fixture.nativeElement.textContent).toContain('Konto usunięte');
        expect(fixture.nativeElement.textContent).not.toContain('visitor_id');
    });

    it('pokazuje pusty stan niezależnie od błędu odczytu', () => {
        api.getRecipeVisits
            .mockReturnValueOnce(of(visitResponse([])))
            .mockReturnValueOnce(throwError(() => new Error('network')))
            .mockReturnValueOnce(of(visitResponse([visit(7)])));
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Brak wejść dla tego przepisu.');
        expect(fixture.nativeElement.textContent).not.toContain('Nie udało się pobrać wejść.');

        fixture.componentInstance.load();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Nie udało się pobrać wejść.');
        expect(fixture.nativeElement.textContent).toContain('Spróbuj ponownie');
        expect(fixture.nativeElement.textContent).not.toContain('Brak wejść dla tego przepisu.');

        fixture.componentInstance.load();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(1);
    });

    it('dla 401 i 403 nie renderuje danych ani stanu pustego', () => {
        for (const status of [401, 403]) {
            api.getRecipeVisits.mockReturnValue(
                throwError(() => ({ status }))
            );
            const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
            fixture.detectChanges();

            expect(fixture.componentInstance.response()).toBeNull();
            expect(fixture.nativeElement.querySelector('tbody')).toBeNull();
            expect(fixture.nativeElement.textContent).not.toContain('Brak wejść dla tego przepisu.');
            expect(fixture.nativeElement.textContent).toContain('Nie udało się pobrać wejść.');
        }
    });

    it('obsługuje 404 osobnym komunikatem i bez danych', () => {
        api.getRecipeVisits.mockReturnValue(throwError(() => ({ status: 404 })));
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Ten przepis nie jest już publiczny.');
        expect(fixture.nativeElement.querySelector('tbody')).toBeNull();
    });

    it('wysyła paginację z wybraną stroną i rozmiarem', () => {
        api.getRecipeVisits.mockReturnValue(
            of(visitResponse([visit(1)], {
                currentPage: 1,
                pageSize: 25,
                totalPages: 4,
                totalItems: 80,
            }))
        );
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.detectChanges();
        const paginator = fixture.debugElement.query(By.directive(MatPaginator))
            .componentInstance as MatPaginator;

        paginator.page.emit({
            pageIndex: 2,
            pageSize: 50,
            length: 80,
            previousPageIndex: 0,
        });

        expect(api.getRecipeVisits).toHaveBeenLastCalledWith(42, { page: 3, page_size: 50 });
    });

    it('ignoruje odpowiedź starszego żądania, gdy wróci po nowszym', () => {
        const first = new Subject<GetAdminRecipeDetailVisitsResponseDto>();
        const second = new Subject<GetAdminRecipeDetailVisitsResponseDto>();
        api.getRecipeVisits.mockReturnValueOnce(first).mockReturnValueOnce(second);
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.componentInstance.load(2, 50);

        second.next(visitResponse([visit(2, { visitor: { kind: 'guest', label: 'Gość' } })], {
            currentPage: 2,
            pageSize: 50,
            totalPages: 2,
            totalItems: 2,
        }));
        first.next(visitResponse([visit(1, { visitor: { kind: 'user', label: 'Stara', email: null } })]));

        expect(fixture.componentInstance.response()?.data[0].id).toBe(2);
        expect(fixture.componentInstance.response()?.pagination.currentPage).toBe(2);
        expect(fixture.componentInstance.loading()).toBe(false);
    });

    it('używa bezpiecznych etykiet daty i nie pokazuje technicznego identyfikatora gościa', () => {
        api.getRecipeVisits.mockReturnValue(
            of(visitResponse([
                visit(1, {
                    visited_at: 'invalid',
                    visitor: { kind: 'guest', label: 'Gość' },
                }),
            ]))
        );
        const fixture = TestBed.createComponent(AdminRecipeVisitsDialogComponent);
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Brak daty');
        expect(fixture.nativeElement.textContent).not.toContain('id:');
        expect(fixture.nativeElement.textContent).not.toContain('42');
    });
});
