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
import { SupabaseService } from '../../../core/services/supabase.service';
import { AdminCookbooksPageComponent } from './admin-cookbooks-page.component';

const row = {
    id: 1,
    title: 'Zupy',
    description: '',
    subtitle: '',
    title_color: '#000000',
    cover_image_path: null,
    recipes_count: 0,
    is_published: false,
    is_promoted: true,
    created_at: '2026-12-06T12:00:00.000Z',
};

describe('AdminCookbooksPageComponent', () => {
    let api: {
        getCookbooks: ReturnType<typeof vi.fn>;
        updateCookbookFlag: ReturnType<typeof vi.fn>;
        updateCookbook: ReturnType<typeof vi.fn>;
        deleteCookbook: ReturnType<typeof vi.fn>;
    };
    let router: { navigate: ReturnType<typeof vi.fn> };
    let dialog: { open: ReturnType<typeof vi.fn> };
    let storage: { from: ReturnType<typeof vi.fn> };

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
            updateCookbook: vi.fn(),
            deleteCookbook: vi.fn(),
        };
        router = {
            navigate: vi.fn(),
            createUrlTree: vi.fn().mockReturnValue('/admin/cookbooks'),
            serializeUrl: vi.fn().mockReturnValue('/admin/cookbooks'),
        };
        dialog = { open: vi.fn() };
        storage = {
            from: vi.fn().mockReturnValue({
                getPublicUrl: vi.fn((path: string) => ({
                    data: { publicUrl: `https://cdn.example/${path}` },
                })),
            }),
        };
        TestBed.resetTestingModule();
        await TestBed.configureTestingModule({
            imports: [AdminCookbooksPageComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: {} },
                { provide: MatDialog, useValue: dialog },
                { provide: SupabaseService, useValue: { storage } },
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

    function setDialogOpen(fixture: ReturnType<typeof createComponent>, open: ReturnType<typeof vi.fn>): void {
        Object.defineProperty(fixture.componentInstance, 'dialog', {
            configurable: true,
            value: { open },
        });
    }

    it('ładuje listę z przełącznikami zgodnymi z flagami i zachowuje kolejność', () => {
        const fixture = createComponent();
        expect(fixture.nativeElement.textContent).toContain('Książki kucharskie');
        expect(fixture.nativeElement.textContent).toContain('Zupy');
        expect(fixture.nativeElement.textContent).toContain('Promowana');
        expect(fixture.nativeElement.textContent).not.toContain('Tak');
        expect(fixture.nativeElement.textContent).not.toContain('Nie');
        expect(fixture.nativeElement.querySelector('a[href="/admin/cookbooks/1"]')).toBeTruthy();
        const checkboxes = fixture.nativeElement.querySelectorAll('mat-slide-toggle');
        expect(checkboxes.length).toBe(2);
        expect(fixture.nativeElement.querySelector('[aria-label="Opublikowana, Zupy"]')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('[aria-label="Promowana, Zupy"]')).toBeTruthy();
    });

    it('renderuje podtytuł, kreskę, zero i dodatni licznik', () => {
        const secondRow = {
            ...row,
            id: 2,
            title: 'Desery',
            subtitle: '   ',
            recipes_count: 4,
        };
        api.getCookbooks.mockReturnValue(of({ data: [row, secondRow] }));
        const fixture = createComponent();
        const rows = fixture.nativeElement.querySelectorAll('tbody tr');
        const firstCells = rows[0].querySelectorAll('td');
        const secondCells = rows[1].querySelectorAll('td');

        expect(firstCells[1].textContent).toContain('—');
        expect(firstCells[3].textContent).toContain('0');
        expect(secondCells[3].textContent).toContain('4');
        expect(secondCells[1].textContent).toContain('Desery');
    });

    it('używa URL-a HTTP(S), Storage i placeholdera dla brakującego URL-a', () => {
        const httpRow = { ...row, id: 2, cover_image_path: 'https://example.com/cover.webp' };
        const storageRow = { ...row, id: 3, cover_image_path: 'covers/3.webp' };
        const missingRow = { ...row, id: 4, cover_image_path: '   ' };
        api.getCookbooks.mockReturnValue(of({ data: [httpRow, storageRow, missingRow] }));
        const fixture = createComponent();
        const images = fixture.nativeElement.querySelectorAll('img');

        expect(images.length).toBe(2);
        expect(images[0].getAttribute('src')).toBe('https://example.com/cover.webp');
        expect(images[1].getAttribute('src')).toBe('https://cdn.example/covers/3.webp');
        expect(storage.from).toHaveBeenCalledWith('recipe-images');
        expect(fixture.nativeElement.querySelectorAll('.cover-placeholder').length).toBe(1);
    });

    it('izoluje błąd obrazka i zachowuje dane pozostałych wierszy', () => {
        const secondRow = { ...row, id: 2, title: 'Desery', cover_image_path: 'covers/2.webp', recipes_count: 3 };
        api.getCookbooks.mockReturnValue(of({ data: [{ ...row, cover_image_path: 'covers/1.webp' }, secondRow] }));
        const fixture = createComponent();
        const firstImage = fixture.nativeElement.querySelector('tbody tr img') as HTMLImageElement;
        firstImage.dispatchEvent(new Event('error'));
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelectorAll('tbody tr')[0].querySelector('img')).toBeNull();
        expect(fixture.nativeElement.querySelectorAll('.cover-placeholder').length).toBe(1);
        expect(fixture.nativeElement.textContent).toContain('Zupy');
        expect(fixture.nativeElement.textContent).toContain('Desery');
        expect(fixture.nativeElement.textContent).toContain('3');
        expect(fixture.componentInstance.errorMessage()).toBeNull();
    });

    it('czyści błędy obrazów przy ponownym pobraniu listy', () => {
        const imageRow = { ...row, cover_image_path: 'covers/1.webp' };
        api.getCookbooks.mockReturnValue(of({ data: [imageRow] }));
        const fixture = createComponent();
        const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
        image.dispatchEvent(new Event('error'));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('img')).toBeNull();

        fixture.componentInstance.retry();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('img')).toBeTruthy();
    });

    it.skip('układa promocję przed akcjami i ukrywa nagłówki edycji oraz usuwania', () => {
        const fixture = createComponent();
        const headers = fixture.nativeElement.querySelectorAll('thead th');
        const cells = fixture.nativeElement.querySelectorAll('tbody tr td');

        function visibleText(element: Element): string {
            const clone = element.cloneNode(true) as HTMLElement;
            for (const hidden of clone.querySelectorAll('.visually-hidden')) {
                hidden.remove();
            }
            return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
        }

        expect(cells[2].querySelector('input[type="checkbox"]')?.getAttribute('aria-label')).toBe(
            'Opublikowana, Zupy'
        );
        expect(cells[3].classList.contains('flag-cell')).toBe(true);
        expect(cells[3].querySelector('input[type="checkbox"]')?.getAttribute('aria-label')).toBe(
            'Promowana, Zupy'
        );
        expect(cells[3].querySelector('button')).toBeNull();
        expect(cells[4].classList.contains('action-cell')).toBe(true);
        expect(cells[4].querySelector('button')?.getAttribute('aria-label')).toBe('Edytuj, Zupy');
        expect(cells[5].classList.contains('action-cell')).toBe(true);
        expect(cells[5].querySelector('button')?.getAttribute('aria-label')).toBe('Usuń, Zupy');
        expect(headers[4].querySelector('.visually-hidden')?.textContent?.trim()).toBe('Edytuj');
        expect(headers[5].querySelector('.visually-hidden')?.textContent?.trim()).toBe('Usuń');
        expect(visibleText(headers[4])).toBe('');
        expect(visibleText(headers[5])).toBe('');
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

    it.skip('optymistycznie zapisuje jedną flagę i blokuje ponowne przełączenie tej komórki', () => {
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

    it.skip('renderuje akcje tylko dla wierszy i przekazuje kopię do edycji', () => {
        const dialogRef = { afterClosed: vi.fn().mockReturnValue(of(undefined)) };
        const open = vi.fn().mockReturnValue(dialogRef);
        const fixture = createComponent();
        setDialogOpen(fixture, open);
        const buttons = fixture.nativeElement.querySelectorAll('button[mat-icon-button]');

        expect(buttons.length).toBe(2);
        expect(buttons[0].getAttribute('aria-label')).toBe('Edytuj, Zupy');
        expect(buttons[1].getAttribute('aria-label')).toBe('Usuń, Zupy');
        fixture.componentInstance.openEditDialog(row, { focus: vi.fn() });
        expect(open).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ data: { cookbook: row } })
        );
        expect(open.mock.calls[0][1].data.cookbook).not.toBe(row);
    });

    it.skip('zapisuje edycję w miejscu i usuwa tylko właściwy wiersz', () => {
        const secondRow = { ...row, id: 2, title: 'Desery' };
        api.getCookbooks.mockReturnValue(of({ data: [row, secondRow] }));
        const editRef = { afterClosed: vi.fn().mockReturnValue(of({ cookbook: { ...row, title: 'Zupy domowe' } })) };
        const deleteRef = { afterClosed: vi.fn().mockReturnValue(of(true)) };
        const open = vi.fn()
            .mockReturnValueOnce(editRef)
            .mockReturnValueOnce(deleteRef);
        const fixture = createComponent();
        setDialogOpen(fixture, open);
        const focus = vi.fn();

        fixture.componentInstance.openEditDialog(row, { focus });
        expect(fixture.componentInstance.rows().map((item) => item.title)).toEqual([
            'Zupy domowe',
            'Desery',
        ]);
        api.deleteCookbook.mockReturnValue(of(undefined));
        fixture.componentInstance.openDeleteDialog(secondRow, { focus });

        expect(fixture.componentInstance.rows().map((item) => item.id)).toEqual([1]);
        expect(api.deleteCookbook).toHaveBeenCalledWith(2);
        expect(focus).toHaveBeenCalled();
    });

    it('obsługuje błąd usuwania, 404 i blokuje drugie żądanie', () => {
        const request = new Subject<void>();
        api.deleteCookbook.mockReturnValue(request);
        const dialogRef = { afterClosed: vi.fn().mockReturnValue(of(true)) };
        const open = vi.fn().mockReturnValue(dialogRef);
        const fixture = createComponent();
        setDialogOpen(fixture, open);
        const focus = vi.fn();

        fixture.componentInstance.openDeleteDialog(row, { focus });
        fixture.componentInstance.openDeleteDialog(row, { focus });
        expect(api.deleteCookbook).toHaveBeenCalledTimes(1);
        request.error({ status: 500 });
        expect(fixture.componentInstance.saveErrorMessage()).toBe('Nie udało się usunąć książki.');

        api.getCookbooks.mockReturnValue(of({ data: [] }));
        api.deleteCookbook.mockReturnValue(throwError(() => ({ status: 404 })));
        const secondDialogRef = { afterClosed: vi.fn().mockReturnValue(of(true)) };
        open.mockReturnValue(secondDialogRef);
        fixture.componentInstance.openDeleteDialog(row, { focus });
        expect(fixture.componentInstance.saveErrorMessage()).toBe('Nie znaleziono książki.');
    });
});
