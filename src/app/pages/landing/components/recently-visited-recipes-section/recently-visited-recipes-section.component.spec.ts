import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { RecentlyVisitedRecipeDto } from '../../../../../../shared/contracts/types';
import { RecentlyVisitedRecipesSectionComponent } from './recently-visited-recipes-section.component';

function dto(id: number, overrides: Partial<RecentlyVisitedRecipeDto> = {}): RecentlyVisitedRecipeDto {
    return {
        id,
        name: `Przepis ${id}`,
        image_path: null,
        category_id: null,
        category_name: 'Zupy',
        visibility: 'PRIVATE',
        is_owner: true,
        is_termorobot: false,
        is_grill: false,
        is_air_fryer: false,
        is_favorite: false,
        ...overrides,
    };
}

function range(from: number, count: number, overrides: Partial<RecentlyVisitedRecipeDto> = {}) {
    return Array.from({ length: count }, (_, index) => dto(from + index, overrides));
}

describe('RecentlyVisitedRecipesSectionComponent', () => {
    let fixture: ComponentFixture<RecentlyVisitedRecipesSectionComponent>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [RecentlyVisitedRecipesSectionComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: null } }) }) },
                    },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(RecentlyVisitedRecipesSectionComponent);
    });

    function setInputs(inputs: Record<string, unknown>): HTMLElement {
        for (const [key, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(key, value);
        }
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    function cardLinks(element: HTMLElement): HTMLAnchorElement[] {
        return Array.from(element.querySelectorAll<HTMLAnchorElement>('.recipes-grid a.recipe-card-link'));
    }

    it('renderuje jeden tytuł h2 i jedną siatkę: najpierw ostatnie, potem najczęstsze', () => {
        const element = setInputs({
            recent: [dto(1), dto(4), dto(5), dto(6)],
            frequent: range(10, 4),
        });

        expect(element.querySelector('h2')?.textContent).toContain('Ostatnio odwiedzone');
        expect(element.querySelectorAll('h2').length).toBe(1);
        expect(element.querySelector('h3.block-title')).toBeNull();
        expect(element.querySelectorAll('.recipes-grid').length).toBe(1);

        const links = cardLinks(element);
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            '/recipes/1-przepis-1',
            '/recipes/4-przepis-4',
            '/recipes/5-przepis-5',
            '/recipes/6-przepis-6',
            '/recipes/10-przepis-10',
            '/recipes/11-przepis-11',
            '/recipes/12-przepis-12',
            '/recipes/13-przepis-13',
        ]);
    });

    it('renderuje karty tylko z niepustej listy', () => {
        const element = setInputs({ recent: range(1, 2), frequent: [] });

        expect(cardLinks(element).map((link) => link.getAttribute('href'))).toEqual([
            '/recipes/1-przepis-1',
            '/recipes/2-przepis-2',
        ]);
        expect(element.querySelector('h3.block-title')).toBeNull();
    });

    it('renderuje tylko najczęstsze, gdy lista ostatnich jest pusta', () => {
        const element = setInputs({ recent: [], frequent: range(1, 2) });

        expect(cardLinks(element).map((link) => link.getAttribute('href'))).toEqual([
            '/recipes/1-przepis-1',
            '/recipes/2-przepis-2',
        ]);
        expect(element.querySelector('h3.block-title')).toBeNull();
    });

    it('kieruje przepisy własne do /recipes, a cudze do /explore/recipes', () => {
        const element = setInputs({
            recent: [
                dto(1, { is_owner: true }),
                dto(2, { is_owner: false, visibility: 'PUBLIC', name: 'Cudza zupa' }),
            ],
            frequent: [],
        });

        const hrefs = cardLinks(element).map((link) => link.getAttribute('href'));
        expect(hrefs).toEqual(['/recipes/1-przepis-1', '/explore/recipes/2-cudza-zupa']);
    });

    it('dodaje ?variant= tylko przy co najmniej 2 aktywnych wariantach', () => {
        const element = setInputs({
            recent: [
                dto(7, { active_variant_count: 2, variant_name: 'Wegańska' }),
                dto(8, { active_variant_count: 1 }),
            ],
            frequent: [],
        });

        const [withVariants, single] = cardLinks(element);
        expect(withVariants.getAttribute('href')).toBe('/recipes/7-przepis-7?variant=7');
        expect(single.getAttribute('href')).toBe('/recipes/8-przepis-8');
    });

    it('ukrywa widoczność dla cudzych przepisów i pokazuje ją dla własnych', () => {
        const element = setInputs({
            recent: [
                dto(1, { is_owner: true, visibility: 'PUBLIC' }),
                dto(2, { is_owner: false, visibility: 'PUBLIC' }),
            ],
            frequent: [],
        });

        const cards = Array.from(element.querySelectorAll('pych-recipe-card'));
        expect(cards.length).toBe(2);
        expect(cards[0].textContent).toContain('Mój przepis');
        expect(cards[1].textContent).not.toContain('Mój przepis');
        expect(cards[0].querySelector('[aria-label^="Widoczność przepisu"]')).toBeTruthy();
        expect(cards[1].querySelector('[aria-label^="Widoczność przepisu"]')).toBeNull();
    });

    it('pokazuje błąd z przyciskiem ponowienia, który emituje retry', () => {
        const element = setInputs({
            recent: [],
            frequent: [],
            errorMessage: 'Nie udało się pobrać ostatnio odwiedzanych przepisów',
        });
        let retries = 0;
        fixture.componentInstance.retry.subscribe(() => retries++);

        const errorBlock = element.querySelector('.error-state') as HTMLElement;
        expect(errorBlock.getAttribute('aria-live')).toBe('polite');
        expect(errorBlock.textContent).toContain('Nie udało się pobrać ostatnio odwiedzanych przepisów');

        const button = errorBlock.querySelector('button') as HTMLButtonElement;
        expect(button.textContent).toContain('Spróbuj ponownie');
        expect(button.disabled).toBe(false);
        button.click();

        expect(retries).toBe(1);
        expect(element.querySelector('.recipes-grid')).toBeNull();
    });

    it('wyłącza przycisk ponowienia podczas ponawiania', () => {
        const element = setInputs({
            recent: [],
            frequent: [],
            errorMessage: 'Błąd',
            isRetrying: true,
        });

        const button = element.querySelector('.error-state button') as HTMLButtonElement;
        expect(button.disabled).toBe(true);
    });

    it('nie renderuje bloku błędu bez komunikatu', () => {
        const element = setInputs({ recent: range(1, 1), frequent: [] });

        expect(element.querySelector('.error-state')).toBeNull();
    });
});
