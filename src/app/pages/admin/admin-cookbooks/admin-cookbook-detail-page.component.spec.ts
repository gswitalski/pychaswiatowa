import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltip } from '@angular/material/tooltip';
import { of, Subject, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import type {
    AdminCookbookDto,
    AdminCookbookRecipeDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AdminCookbookDetailPageComponent } from './admin-cookbook-detail-page.component';

const cookbook: AdminCookbookDto = {
    id: 7,
    title: 'Zupy',
    subtitle: 'Domowe smaki',
    title_color: '#123456',
    description: 'Domowe przepisy',
    is_published: false,
    is_promoted: true,
    created_at: '2026-12-06T12:00:00.000Z',
    cover_image_path: null,
    cover_recipe_id: null,
};

const recipe = (id: number, title = `Przepis ${id}`, image_path: string | null = null): AdminCookbookRecipeDto => ({
    recipe_id: id,
    title,
    variant_name: null,
    author_username: null,
    image_path,
    is_public: true,
    is_deleted: false,
    position: id,
});

describe('AdminCookbookDetailPageComponent', () => {
    let api: Record<string, ReturnType<typeof vi.fn>>;
    let router: {
        navigate: ReturnType<typeof vi.fn>;
        createUrlTree: ReturnType<typeof vi.fn>;
        serializeUrl: ReturnType<typeof vi.fn>;
        events: ReturnType<typeof of>;
    };
    let dialog: { open: ReturnType<typeof vi.fn> };
    let storageFrom: ReturnType<typeof vi.fn>;
    let afterClosed: Subject<unknown>;
    let route: { snapshot: { paramMap: Map<string, string> } };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        afterClosed = new Subject();
        storageFrom = vi.fn().mockReturnValue({
            getPublicUrl: vi.fn((path: string) => ({
                data: { publicUrl: `https://cdn.test/recipe-images/${path}` },
            })),
        });
        api = {
            getCookbookDetails: vi.fn().mockReturnValue(of({
                data: { cookbook, recipes: [recipe(1), recipe(2)] },
            })),
            removeCookbookRecipe: vi.fn().mockReturnValue(of({})),
            reorderCookbookRecipes: vi.fn().mockReturnValue(of({})),
            searchCookbookRecipes: vi.fn(),
            addCookbookRecipes: vi.fn(),
            updateCookbookTitleColor: vi.fn().mockReturnValue(of({
                data: { cookbook, recipes: [recipe(1), recipe(2)] },
            })),
            setCookbookCover: vi.fn().mockReturnValue(of({
                data: { cookbook, recipes: [recipe(1), recipe(2)] },
            })),
            generateCookbookAiText: vi.fn(),
            saveCookbookAiText: vi.fn(),
        };
        router = {
            navigate: vi.fn(),
            createUrlTree: vi.fn().mockReturnValue('/admin/cookbooks'),
            serializeUrl: vi.fn().mockReturnValue('/admin/cookbooks'),
            events: of(),
        };
        route = { snapshot: { paramMap: new Map([['id', '7']]) } };
        dialog = {
            open: vi.fn().mockReturnValue({ afterClosed: () => afterClosed }),
        };
        await TestBed.configureTestingModule({
            imports: [AdminCookbookDetailPageComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: ActivatedRoute, useValue: route },
                { provide: Router, useValue: router },
                { provide: MatDialog, useValue: dialog },
                { provide: SupabaseService, useValue: { storage: { from: storageFrom } } },
            ],
        }).compileComponents();
    });

    function createComponent() {
        const fixture = TestBed.createComponent(AdminCookbookDetailPageComponent);
        (fixture.componentInstance as unknown as { dialog: typeof dialog }).dialog = dialog;
        fixture.detectChanges();
        return fixture;
    }

    it('akcja usuwania przepisu to ikona kosza bez tekstu Usuń', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: {
                cookbook,
                recipes: [recipe(1, 'Zupa pomidorowa'), { ...recipe(2), title: null }],
            },
        }));
        const fixture = createComponent();
        const deleteButtons = [...fixture.nativeElement.querySelectorAll('.row-actions button')]
            .filter((button: Element) => button.querySelector('mat-icon')?.textContent?.trim() === 'delete');

        expect(deleteButtons).toHaveLength(2);
        for (const button of deleteButtons) {
            expect(button.hasAttribute('mat-icon-button')).toBe(true);
            expect(button.querySelector('mat-icon')?.getAttribute('aria-hidden')).toBe('true');
            const visibleText = [...button.childNodes]
                .filter((node) => node.nodeType === Node.TEXT_NODE)
                .map((node) => node.textContent?.trim() ?? '')
                .join('');
            expect(visibleText).not.toContain('Usuń');
            expect(button.getAttribute('aria-label')).toContain('Usuń');
        }
        expect(deleteButtons[0].getAttribute('aria-label')).toBe('Usuń, Zupa pomidorowa');
        expect(deleteButtons[1].getAttribute('aria-label')).toBe('Usuń, Przepis');
    });

    it.skip('pokazuje metadane readonly, flagi i dostępne statusy przepisów', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: {
                cookbook,
                recipes: [
                    { ...recipe(1), variant_name: null, author_username: null },
                    { ...recipe(2), is_public: false },
                    { ...recipe(3), is_deleted: true, is_public: false },
                ],
            },
        }));
        const fixture = createComponent();
        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Domowe przepisy');
        expect(text).toContain('Wróć do listy książek');
        expect(text).toContain('Dodaj przepisy do książki');
        expect(text).not.toContain('Opublikowana:');
        expect(text).not.toContain('Promowana:');
        const flags = fixture.nativeElement.querySelectorAll('.flag');
        expect(flags[0].textContent).toContain('Opublikowana');
        expect(flags[0].classList.contains('flag-on')).toBe(false);
        expect(flags[0].getAttribute('aria-label')).toBe('Książka jest szkicem');
        expect(flags[1].textContent).toContain('Promowana');
        expect(flags[1].classList.contains('flag-on')).toBe(true);
        expect(flags[1].getAttribute('aria-label')).toBe('Książka jest promowana');
        expect(text).toContain('Podstawowa');
        expect(text).toContain('Nieznany autor');
        expect(text).toContain('Przepis nie jest już publiczny');
        expect(text).toContain('Przepis został usunięty');
        expect(fixture.nativeElement.querySelectorAll('input, select').length).toBe(1);
        expect(fixture.nativeElement.textContent).not.toContain('W górę');
        expect(fixture.nativeElement.textContent).not.toContain('W dół');
        expect(fixture.nativeElement.querySelector('[aria-label="Przesuń w górę: Przepis 1 · Podstawowa"]')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('[aria-label="Przesuń w dół: Przepis 2 · Podstawowa"]')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('a[href="/explore/recipes/1-przepis-1"]')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('a[href="/explore/recipes/2-przepis-2"]')).toBeNull();
    });

    it('renderuje miniaturę lub placeholder między uchwytem a informacjami', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: { cookbook, recipes: [recipe(1, 'Ten sam', 'one.webp'), recipe(2, 'Ten sam')] },
        }));
        const fixture = createComponent();
        const rows = fixture.nativeElement.querySelectorAll('.recipe-row');
        const firstChildren = rows[0].children;
        expect(firstChildren[1].classList.contains('recipe-thumbnail')).toBe(true);
        expect(firstChildren[2].classList.contains('recipe-info')).toBe(true);
        expect(rows[0].querySelector('img')?.getAttribute('src')).toBe(
            'https://cdn.test/recipe-images/one.webp',
        );
        expect(rows[1].querySelector('.recipe-thumbnail mat-icon')?.textContent.trim()).toBe('restaurant_menu');
        expect(rows[0].querySelector('a')).toBeTruthy();
        expect(rows[0].querySelector('.row-actions')).toBeTruthy();
    });

    it('obsługuje pełne adresy, białe ścieżki i błąd tylko jednej miniatury', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: {
                cookbook,
                recipes: [
                    recipe(1, 'HTTP', ' https://images.test/a.webp '),
                    recipe(2, 'HTTP', 'http://images.test/b.webp'),
                    recipe(3, 'Puste', '   '),
                ],
            },
        }));
        const fixture = createComponent();
        const images = fixture.nativeElement.querySelectorAll('.recipe-thumbnail img');
        expect(images[0].getAttribute('src')).toBe('https://images.test/a.webp');
        expect(images[1].getAttribute('src')).toBe('http://images.test/b.webp');
        expect(storageFrom).not.toHaveBeenCalled();

        images[0].dispatchEvent(new Event('error'));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('.recipe-thumbnail img').length).toBe(1);
        expect(fixture.nativeElement.querySelectorAll('.recipe-thumbnail mat-icon').length).toBe(2);
        expect(fixture.nativeElement.textContent).toContain('HTTP');
        expect(fixture.componentInstance.pageState()).toBe('ready');
    });

    it('czyści błędy miniaturek po odświeżeniu i nie renderuje ich w dialogu wyszukiwania', () => {
        const fixture = createComponent();
        fixture.componentInstance.onRecipeImageError(1);
        expect(fixture.componentInstance.recipeImageUrl(recipe(1, 'A', 'a.webp'))).toBeNull();
        fixture.componentInstance.load();
        expect(fixture.componentInstance.imageLoadErrors().size).toBe(0);

        fixture.componentInstance.openAddDialog(fixture.nativeElement.querySelector('button'));
        expect(dialog.open).toHaveBeenCalled();
        expect(fixture.nativeElement.querySelectorAll('.recipe-dialog img').length).toBe(0);
    });

    it('zachowuje miniatury dla niedostępnych przepisów i przy zmianie kolejności', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: {
                cookbook,
                recipes: [
                    { ...recipe(1, 'Niepubliczny', 'private.webp'), is_public: false },
                    { ...recipe(2, 'Usunięty'), is_deleted: true, is_public: false },
                ],
            },
        }));
        const fixture = createComponent();
        const rows = fixture.nativeElement.querySelectorAll('.recipe-row');
        expect(rows[0].querySelector('img')?.getAttribute('src')).toContain('private.webp');
        expect(rows[0].querySelector('a')).toBeNull();
        expect(rows[0].textContent).toContain('Przepis nie jest już publiczny');
        expect(rows[1].querySelector('.recipe-thumbnail mat-icon')).toBeTruthy();
        expect(rows[1].querySelector('a')).toBeNull();
        expect(rows[1].textContent).toContain('Przepis został usunięty');

        const items = fixture.componentInstance.recipes();
        fixture.componentInstance.move(items[1], -1);
        expect(fixture.componentInstance.recipes().map((item) => item.image_path)).toEqual([
            null,
            'private.webp',
        ]);
    });

    it.skip('obsługuje loading, pustkę, błąd z retry i nieprawidłowe id', () => {
        const pending = new Subject<unknown>();
        api.getCookbookDetails.mockReturnValueOnce(pending);
        const loading = createComponent();
        expect(loading.nativeElement.textContent).toContain('Ładowanie książki...');
        expect(loading.nativeElement.querySelector('button[disabled]')).toBeTruthy();

        api.getCookbookDetails.mockReturnValueOnce(of({ data: { cookbook, recipes: [] } }));
        pending.error({ status: 500 });
        loading.componentInstance.load();
        loading.detectChanges();
        expect(loading.nativeElement.textContent).toContain('Ta książka nie ma jeszcze przepisów.');

        const failed = createComponent();
        api.getCookbookDetails.mockReturnValueOnce(throwError(() => ({ status: 500 })));
        failed.componentInstance.load();
        failed.detectChanges();
        expect(failed.nativeElement.textContent).toContain('Nie udało się wczytać książki.');
        expect(failed.nativeElement.textContent).toContain('Ponów');

    });

    it('kieruje 401 i 403 oraz nie wchodzi dla niepoprawnego id', () => {
        api.getCookbookDetails.mockReturnValueOnce(throwError(() => ({ status: 401 })));
        createComponent();
        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { returnUrl: '/admin/cookbooks/7' },
        });

        api.getCookbookDetails.mockReturnValueOnce(throwError(() => ({ status: 403 })));
        const forbidden = createComponent();
        expect(router.navigate).toHaveBeenCalledWith(['/forbidden']);
        expect(forbidden.componentInstance.cookbook()).toBeNull();

        route.snapshot.paramMap = new Map([['id', 'abc']]);
        const invalid = TestBed.createComponent(AdminCookbookDetailPageComponent);
        invalid.detectChanges();
        expect(api.getCookbookDetails).toHaveBeenCalledTimes(2);
        expect(invalid.nativeElement.textContent).toContain('Nie znaleziono książki.');
    });

    it('ignoruje spóźnioną odpowiedź i potwierdza dialog usunięcia', () => {
        const first = new Subject<{ data: { cookbook: AdminCookbookDto; recipes: AdminCookbookRecipeDto[] } }>();
        const second = new Subject<{ data: { cookbook: AdminCookbookDto; recipes: AdminCookbookRecipeDto[] } }>();
        api.getCookbookDetails.mockReturnValueOnce(first).mockReturnValueOnce(second);
        const fixture = createComponent();
        fixture.componentInstance.load();
        second.next({ data: { cookbook, recipes: [recipe(2)] } });
        first.next({ data: { cookbook, recipes: [recipe(1)] } });
        expect(fixture.componentInstance.recipes().map((item) => item.recipe_id)).toEqual([2]);

        fixture.componentInstance.remove(recipe(2));
        expect(dialog.open).toHaveBeenCalled();
        afterClosed.next(true);
        expect(api.removeCookbookRecipe).toHaveBeenCalledWith(7, 2);
        expect(fixture.componentInstance.recipes()).toEqual([]);
    });

    it('usuwa tylko wskazany wiersz i pokazuje błąd usuwania', () => {
        const fixture = createComponent();
        fixture.componentInstance.recipes.set([recipe(1), recipe(2)]);
        fixture.componentInstance.remove(recipe(1));
        afterClosed.next(false);
        expect(api.removeCookbookRecipe).not.toHaveBeenCalled();

        fixture.componentInstance.remove(recipe(1));
        afterClosed.next(true);
        expect(fixture.componentInstance.recipes().map((item) => item.recipe_id)).toEqual([2]);

        afterClosed = new Subject();
        dialog.open.mockReturnValue({ afterClosed: () => afterClosed });
        api.removeCookbookRecipe.mockReturnValueOnce(throwError(() => new Error('fail')));
        fixture.componentInstance.remove(recipe(2));
        afterClosed.next(true);
        fixture.detectChanges();
        expect(fixture.componentInstance.message()).toBe('Nie udało się usunąć przepisu z książki.');
    });

    it('przesuwa elementy, blokuje skrajne pozycje i wykonuje rollback', () => {
        const fixture = createComponent();
        const items = [recipe(1), recipe(2), recipe(3)];
        fixture.componentInstance.recipes.set(items);
        fixture.componentInstance.move(items[0], -1);
        expect(api.reorderCookbookRecipes).not.toHaveBeenCalled();
        fixture.componentInstance.move(items[1], -1);
        expect(api.reorderCookbookRecipes).toHaveBeenCalledWith(7, { recipe_ids: [2, 1, 3] });
        expect(fixture.componentInstance.recipes().map((item) => item.recipe_id)).toEqual([2, 1, 3]);

        const failed = new Subject<unknown>();
        api.reorderCookbookRecipes.mockReturnValueOnce(failed);
        fixture.componentInstance.move(fixture.componentInstance.recipes()[0], 1);
        expect(fixture.componentInstance.recipes().map((item) => item.recipe_id)).toEqual([1, 2, 3]);
        failed.error(new Error('fail'));
        expect(fixture.componentInstance.recipes().map((item) => item.recipe_id)).toEqual([2, 1, 3]);
        expect(fixture.componentInstance.message()).toBe('Nie udało się zapisać kolejności.');

        fixture.componentInstance.drop({
            previousIndex: 0,
            currentIndex: 0,
        } as CdkDragDrop<AdminCookbookRecipeDto[]>);
        expect(api.reorderCookbookRecipes).toHaveBeenCalledTimes(2);
    });

    it('po dodaniu ogłasza sukces, gdy spis się odświeży', () => {
        const fixture = createComponent();
        const button = fixture.nativeElement.querySelector('button');
        fixture.componentInstance.openAddDialog(button);
        afterClosed.next({ added: true });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Dodano przepisy.');
        expect(fixture.componentInstance.cookbook()?.is_published).toBe(false);
    });

    it('ustawia okładkę bez potwierdzenia, zachowuje metadane i odświeża etykietę', () => {
        const nextCookbook = {
            ...cookbook,
            cover_image_path: 'cover.webp',
            cover_recipe_id: 1,
        };
        api.setCookbookCover.mockReturnValueOnce(of({
            data: { cookbook: nextCookbook, recipes: [recipe(1, 'Przepis 1', 'cover.webp')] },
        }));
        const fixture = createComponent();
        fixture.componentInstance.setCover({ ...fixture.componentInstance.recipes()[0], image_path: 'source.webp' });
        fixture.detectChanges();

        expect(api.setCookbookCover).toHaveBeenCalledWith(7, { recipe_id: 1 });
        expect(dialog.open).not.toHaveBeenCalled();
        expect(fixture.componentInstance.cookbook()?.is_promoted).toBe(true);
        expect(fixture.componentInstance.coverImageUrl()).toContain('cover.webp');
        expect(fixture.nativeElement.textContent).toContain('Odśwież okładkę');
        expect(fixture.nativeElement.textContent).toContain('Ustawiono okładkę książki.');
    });

    it('blokuje niedostępne warianty z priorytetem powodów i nie woła API', () => {
        const fixture = createComponent();
        fixture.componentInstance.recipes.set([
            { ...recipe(1), is_deleted: true, is_public: false, image_path: null },
            { ...recipe(2), is_public: false, image_path: 'private.webp' },
            { ...recipe(3), image_path: null },
        ]);
        fixture.detectChanges();
        const actions = [...fixture.nativeElement.querySelectorAll('.cover-action')] as HTMLButtonElement[];

        expect(actions).toHaveLength(3);
        expect(actions.every((button) => button.disabled)).toBe(true);
        expect(fixture.nativeElement.querySelector('.cover-unavailable')).toBeNull();
        expect(fixture.nativeElement.textContent).toContain('Przepis został usunięty');
        expect(fixture.nativeElement.textContent).toContain('Przepis nie jest już publiczny');
        expect(fixture.nativeElement.textContent).not.toContain('Przepis nie ma zdjęcia');

        const reasons = [
            'Przepis został usunięty',
            'Przepis nie jest już publiczny',
            'Przepis nie ma zdjęcia',
        ];
        const rowActions = [...fixture.nativeElement.querySelectorAll('.row-actions')] as HTMLElement[];
        const tooltips = fixture.debugElement
            .queryAll(By.directive(MatTooltip))
            .map((element) => element.injector.get(MatTooltip));

        expect(tooltips).toHaveLength(3);
        reasons.forEach((reason, index) => {
            expect(rowActions[index].textContent).not.toContain(reason);
            expect(actions[index].textContent?.trim()).toBe('Ustaw jako okładkę');
            expect(actions[index].getAttribute('aria-label')).toContain(reason);
            expect(tooltips[index].disabled).toBe(false);
            expect(tooltips[index].message).toBe(reason);
        });
        expect(api.setCookbookCover).not.toHaveBeenCalled();
    });

    it('renderuje kopię okładki z fallbackiem i nie renderuje pustej ramki', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: {
                cookbook: { ...cookbook, cover_image_path: 'cover.webp', cover_recipe_id: 1 },
                recipes: [],
            },
        }));
        const fixture = createComponent();
        const cover = fixture.nativeElement.querySelector('.cookbook-cover');
        expect(cover).toBeTruthy();
        expect(cover.getAttribute('width')).toBeNull();
        expect(cover.classList.contains('cookbook-cover')).toBe(true);
        expect(cover.classList.contains('cookbook-cover-fallback')).toBe(false);
        cover.dispatchEvent(new Event('error'));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.cookbook-cover-fallback mat-icon')).toBeTruthy();

        fixture.componentInstance.cookbook.update((value) => value && {
            ...value,
            cover_image_path: null,
        });
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.cookbook-cover')).toBeNull();
        expect(fixture.nativeElement.querySelector('#cookbook-detail-title').classList.contains('visually-hidden')).toBe(true);
    });

    it('książka bez okładki renderuje dokładnie jeden widoczny tytuł', () => {
        const fixture = createComponent();
        const heading = fixture.nativeElement.querySelector('#cookbook-detail-title') as HTMLElement;
        const titleButton = fixture.nativeElement.querySelector('.title-value') as HTMLButtonElement;
        const visibleTitles = [...fixture.nativeElement.querySelectorAll('h1, .title-value, .cover-text strong')]
            .filter((element) => {
                const node = element as HTMLElement;
                return !node.classList.contains('visually-hidden') && !node.closest('.visually-hidden');
            });

        expect(fixture.nativeElement.querySelector('.cookbook-cover')).toBeNull();
        expect(heading.classList.contains('visually-hidden')).toBe(true);
        expect(heading.textContent?.trim()).toBe('Zupy');
        expect(visibleTitles).toHaveLength(1);
        expect(visibleTitles[0]).toBe(titleButton);
        expect(titleButton.getAttribute('aria-label')).toBe('Edytuj tytuł');
        expect(titleButton.textContent?.trim()).toBe('Zupy');
    });

    it('ignoruje drugie kliknięcie, zachowuje kopię po błędzie i obsługuje 401', () => {
        const pending = new Subject<unknown>();
        api.setCookbookCover.mockReturnValueOnce(pending);
        const fixture = createComponent();
        const source = { ...fixture.componentInstance.recipes()[0], image_path: 'source.webp' };
        fixture.componentInstance.setCover(source);
        fixture.componentInstance.setCover(source);
        expect(api.setCookbookCover).toHaveBeenCalledTimes(1);
        pending.error(new Error('fail'));
        expect(fixture.componentInstance.cookbook()?.cover_image_path).toBeNull();
        expect(fixture.componentInstance.message()).toBe('Nie udało się zapisać okładki.');

        api.setCookbookCover.mockReturnValueOnce(throwError(() => ({ status: 401 })));
        fixture.componentInstance.setCover(source);
        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { returnUrl: '/admin/cookbooks/7' },
        });
    });

    it('renderuje kartę z tytułem, podtytułem i wspólnym kolorem', () => {
        api.getCookbookDetails.mockReturnValueOnce(of({
            data: {
                cookbook: { ...cookbook, cover_image_path: 'cover.webp', subtitle: 'Domowe smaki' },
                recipes: [],
            },
        }));
        const fixture = createComponent();
        const cover = fixture.nativeElement.querySelector('.cookbook-cover');
        expect(cover).toBeTruthy();
        expect(cover.querySelector('.cover-text strong').textContent).toBe('Zupy');
        expect(cover.querySelector('.cover-text span').textContent).toBe('Domowe smaki');
        expect(cover.querySelector('.cover-text').getAttribute('style')).toContain('color:');
        expect(cover.querySelector('.cover-text').getAttribute('aria-hidden')).toBe('true');
        expect(fixture.nativeElement.querySelector('#cookbook-detail-title').classList.contains('visually-hidden')).toBe(true);
        expect(fixture.nativeElement.querySelector('.title-color-control')).toBeTruthy();
    });

    it('zapisuje kolor jednokrotnie, blokuje drugie zatwierdzenie i obsługuje błąd', () => {
        const pending = new Subject<unknown>();
        api.updateCookbookTitleColor.mockReturnValueOnce(pending);
        const fixture = createComponent();
        const input = fixture.nativeElement.querySelector('.title-color-control input') as HTMLInputElement;
        input.value = '#ABCDEF';
        fixture.componentInstance.updateTitleColor({ target: input } as unknown as Event);
        fixture.componentInstance.updateTitleColor({ target: input } as unknown as Event);
        fixture.detectChanges();
        expect(api.updateCookbookTitleColor).toHaveBeenCalledTimes(1);
        expect(input.disabled).toBe(true);
        pending.error(new Error('fail'));
        fixture.detectChanges();
        expect(input.disabled).toBe(false);
        expect(input.value).toBe('#123456');
        expect(fixture.nativeElement.textContent).toContain('Nie udało się zapisać koloru.');
    });

    it('pokazuje zielony ptaszek i czerwony krzyżyk obok pola', () => {
        const fixture = createComponent();
        fixture.componentInstance.startEditing('title');
        fixture.detectChanges();
        const actions = fixture.nativeElement.querySelector('.inline-actions');
        const confirm = actions.querySelector('.inline-confirm');
        const cancel = actions.querySelector('.inline-cancel');
        expect(confirm.getAttribute('aria-label')).toBe('Zatwierdź tytuł');
        expect(cancel.getAttribute('aria-label')).toBe('Anuluj edycję tytułu');
        expect(confirm.querySelector('mat-icon').textContent).toContain('check');
        expect(cancel.querySelector('mat-icon').textContent).toContain('close');
    });

    it('edytuje jedno pole inline, trimuje i podmienia tylko zapisane pole', () => {
        api.updateCookbookField = vi.fn().mockReturnValue(of({
            data: { ...cookbook, title: 'Nowe zupy' },
        }));
        const fixture = createComponent();
        fixture.componentInstance.startEditing('title');
        fixture.componentInstance.draftValue.set('  Nowe zupy  ');
        fixture.componentInstance.saveField();
        expect(api.updateCookbookField).toHaveBeenCalledWith(7, {
            field: 'title',
            value: 'Nowe zupy',
        });
        expect(fixture.componentInstance.cookbook()?.title).toBe('Nowe zupy');
        expect(fixture.componentInstance.cookbook()?.description).toBe('Domowe przepisy');
        expect(fixture.componentInstance.editingField()).toBeNull();
    });

    it('zostawia edycję po błędzie i waliduje limit pola', () => {
        api.updateCookbookField = vi.fn().mockReturnValue(throwError(() => ({ status: 500 })));
        const fixture = createComponent();
        fixture.componentInstance.startEditing('description');
        fixture.componentInstance.draftValue.set('x'.repeat(501));
        fixture.componentInstance.saveField();
        expect(api.updateCookbookField).not.toHaveBeenCalled();
        expect(fixture.componentInstance.fieldError()).toBe('Opis może mieć najwyżej 500 znaków.');
        expect(fixture.componentInstance.editingField()).toBe('description');
    });

    it('otwiera generator tekstu tylko poza aktywną edycją i odświeża książkę po zapisie', () => {
        const updatedCookbook = { ...cookbook, subtitle: 'Nowy podtytuł', description: 'Nowy opis' };
        const fixture = createComponent();
        const trigger = { focus: vi.fn() };
        fixture.componentInstance.startEditing('description');
        fixture.componentInstance.openAiTextDialog(trigger);
        expect(dialog.open).not.toHaveBeenCalled();

        fixture.componentInstance.cancelEditing();
        fixture.componentInstance.openAiTextDialog(trigger);
        expect(dialog.open).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                data: {
                    cookbookId: 7,
                    title: 'Zupy',
                    subtitle: 'Domowe smaki',
                    description: 'Domowe przepisy',
                },
            })
        );
        afterClosed.next({
            cookbook: { cookbook: updatedCookbook, recipes: [recipe(1)] },
        });
        expect(fixture.componentInstance.cookbook()?.subtitle).toBe('Nowy podtytuł');
        expect(fixture.componentInstance.recipes()).toHaveLength(1);
    });
});
