import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { of, Subject, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AdminCookbooksPageComponent } from './admin-cookbooks-page.component';

const row = {
    id: 1,
    title: 'Zupy',
    description: '',
    is_published: false,
    is_promoted: true,
    created_at: '2026-12-06T12:00:00.000Z',
};

describe('AdminCookbooksPageComponent', () => {
    let api: { getCookbooks: ReturnType<typeof vi.fn>; updateCookbookFlag: ReturnType<typeof vi.fn> };
    let router: { navigate: ReturnType<typeof vi.fn> };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            getCookbooks: vi.fn().mockReturnValue(of({ data: [row] })),
            updateCookbookFlag: vi.fn().mockReturnValue(
                of({ data: { id: row.id, flag: 'is_published', value: true } })
            ),
        };
        router = {
            navigate: vi.fn(),
            createUrlTree: vi.fn().mockReturnValue('/admin/cookbooks'),
            serializeUrl: vi.fn().mockReturnValue('/admin/cookbooks'),
        };
        await TestBed.configureTestingModule({
            imports: [AdminCookbooksPageComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: {} },
                { provide: MatDialog, useValue: { open: vi.fn() } },
            ],
        }).compileComponents();
    });

    function createComponent(result?: ReturnType<typeof of>) {
        if (result) {
            api.getCookbooks.mockReturnValue(result);
        }
        const fixture = TestBed.createComponent(AdminCookbooksPageComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('ładuje listę z checkboxami zgodnymi z flagami i zachowuje kolejność', () => {
        const fixture = createComponent();
        expect(fixture.nativeElement.textContent).toContain('Książki kucharskie');
        expect(fixture.nativeElement.textContent).toContain('Zupy');
        expect(fixture.nativeElement.textContent).toContain('Promowana');
        expect(fixture.nativeElement.textContent).not.toContain('Tak');
        expect(fixture.nativeElement.textContent).not.toContain('Nie');
        expect(fixture.nativeElement.querySelector('a[href="/admin/cookbooks/1"]')).toBeTruthy();
        const checkboxes = fixture.nativeElement.querySelectorAll('mat-checkbox');
        expect(checkboxes.length).toBe(2);
        const checkboxInputs = fixture.nativeElement.querySelectorAll('input[type="checkbox"]');
        expect(checkboxInputs[0].getAttribute('aria-label')).toBe('Opublikowana, Zupy');
        expect(checkboxInputs[1].getAttribute('aria-label')).toBe('Promowana, Zupy');
    });

    it('pokazuje pusty stan, błąd i ponowienie', () => {
        const empty = createComponent(of({ data: [] }));
        expect(empty.nativeElement.textContent).toContain('Nie ma jeszcze książek kucharskich.');

        const failed = createComponent(throwError(() => ({ status: 500 })));
        expect(failed.nativeElement.textContent).toContain('Nie udało się wczytać książek.');
        expect(failed.nativeElement.textContent).toContain('Ponów');
        api.getCookbooks.mockReturnValue(of({ data: [row] }));
        failed.componentInstance.retry();
        expect(failed.componentInstance.rows()).toEqual([row]);
    });

    it('obsługuje 401 i 403', () => {
        createComponent(throwError(() => ({ status: 401 })));
        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { returnUrl: '/admin/cookbooks' },
        });
        router.navigate.mockClear();
        createComponent(throwError(() => ({ status: 403 })));
        expect(router.navigate).toHaveBeenCalledWith(['/forbidden']);
    });

    it('ignoruje odpowiedź starszego żądania po odpowiedzi nowszego', () => {
        const first = new Subject<{ data: typeof row[] }>();
        const second = new Subject<{ data: typeof row[] }>();
        api.getCookbooks.mockReturnValueOnce(first).mockReturnValueOnce(second);
        const fixture = createComponent();
        fixture.componentInstance.retry();
        second.next({ data: [{ ...row, id: 2, title: 'Nowsza' }] });
        first.next({ data: [{ ...row, id: 3, title: 'Spóźniona' }] });
        expect(fixture.componentInstance.rows()[0].title).toBe('Nowsza');
    });

    it('optymistycznie zapisuje jedną flagę i blokuje ponowne przełączenie tej komórki', () => {
        const request = new Subject<{
            data: { id: number; flag: 'is_published' | 'is_promoted'; value: boolean };
        }>();
        api.updateCookbookFlag.mockReturnValue(request);
        const fixture = createComponent();

        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_published');
        fixture.detectChanges();
        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_published');

        expect(fixture.componentInstance.rows()[0].is_published).toBe(true);
        expect(fixture.componentInstance.rows()[0].is_promoted).toBe(true);
        expect(api.updateCookbookFlag).toHaveBeenCalledTimes(1);
        expect(fixture.nativeElement.querySelector('input[type="checkbox"]').hasAttribute('disabled')).toBe(
            true
        );

        request.next({ data: { id: 1, flag: 'is_published', value: true } });
        fixture.detectChanges();
        expect(fixture.componentInstance.rows()[0].is_promoted).toBe(true);
    });

    it('cofa zmianę po błędzie, zachowuje komunikat po sukcesie i obsługuje 404', () => {
        const failed = new Subject<never>();
        api.updateCookbookFlag.mockReturnValue(failed);
        const fixture = createComponent();
        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_published');
        failed.error({ status: 500 });
        fixture.detectChanges();

        expect(fixture.componentInstance.rows()[0].is_published).toBe(false);
        expect(fixture.nativeElement.textContent).toContain('Nie udało się zmienić flagi.');

        const success = new Subject<{
            data: { id: number; flag: 'is_published'; value: boolean };
        }>();
        api.updateCookbookFlag.mockReturnValue(success);
        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_published');
        success.next({ data: { id: 1, flag: 'is_published', value: true } });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Nie udało się zmienić flagi.');

        api.getCookbooks.mockReturnValue(of({ data: [] }));
        api.updateCookbookFlag.mockReturnValue(throwError(() => ({ status: 404 })));
        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_promoted');
        fixture.detectChanges();
        expect(fixture.componentInstance.saveErrorMessage()).toBe('Nie znaleziono książki.');
        expect(api.getCookbooks).toHaveBeenCalledTimes(2);
    });

    it('nawiguje dla 401 i 403 podczas zapisu', () => {
        api.updateCookbookFlag.mockReturnValue(throwError(() => ({ status: 401 })));
        const fixture = createComponent();
        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_published');
        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { returnUrl: '/admin/cookbooks' },
        });

        router.navigate.mockClear();
        api.updateCookbookFlag.mockReturnValue(throwError(() => ({ status: 403 })));
        fixture.componentInstance.toggleFlag(fixture.componentInstance.rows()[0], 'is_promoted');
        expect(router.navigate).toHaveBeenCalledWith(['/forbidden']);
    });
});
