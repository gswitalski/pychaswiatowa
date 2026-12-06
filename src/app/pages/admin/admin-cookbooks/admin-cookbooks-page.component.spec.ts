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
    let api: { getCookbooks: ReturnType<typeof vi.fn> };
    let router: { navigate: ReturnType<typeof vi.fn> };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = { getCookbooks: vi.fn().mockReturnValue(of({ data: [row] })) };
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

    it('ładuje listę, pokazuje wiersz tylko do odczytu i zachowuje przycisk', () => {
        const fixture = createComponent();
        expect(fixture.nativeElement.textContent).toContain('Książki kucharskie');
        expect(fixture.nativeElement.textContent).toContain('Zupy');
        expect(fixture.nativeElement.textContent).toContain('Promowana');
        expect(fixture.nativeElement.textContent).toContain('Tak');
        expect(fixture.nativeElement.querySelector('a[href="/admin/cookbooks/1"]')).toBeTruthy();
        expect(fixture.nativeElement.querySelectorAll('input, select').length).toBe(0);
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
});
