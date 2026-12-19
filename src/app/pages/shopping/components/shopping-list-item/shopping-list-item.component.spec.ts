import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideRouter } from '@angular/router';
import { describe, beforeAll, beforeEach, expect, it } from 'vitest';
import { ShoppingListItemComponent } from './shopping-list-item.component';
import { ShoppingListGroupedRecipeItemVm } from '../../../../core/services/shopping-list.service';

describe('ShoppingListItemComponent', () => {
    let fixture: ComponentFixture<ShoppingListItemComponent>;
    let component: ShoppingListItemComponent;

    const item: ShoppingListGroupedRecipeItemVm = {
        groupKey: 'sól||g||0',
        kind: 'RECIPE',
        isOwned: false,
        primaryText: 'sól',
        secondaryText: '3 g',
        canDelete: true,
        rowIds: [1, 2],
        rowCount: 2,
        sumAmount: 3,
        unit: 'g',
        recipeSources: [
            {
                recipeId: 10,
                label: 'Kurczak pieczony',
                amount: 2,
                unit: 'g',
                recipeAvailable: true,
                routerLink: ['/explore/recipes', '10-kurczak-pieczony'],
            },
        ],
    };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ShoppingListItemComponent],
            providers: [provideRouter([])],
        }).compileComponents();

        fixture = TestBed.createComponent(ShoppingListItemComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('item', item);
        fixture.detectChanges();
    });

    it('otwiera panel źródeł i zamyka go klawiszem Escape', () => {
        component.onSourceClick(new MouseEvent('click'));
        expect(component.sourcesOpen()).toBe(true);

        component.onSourceKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(component.sourcesOpen()).toBe(false);
    });

    it('nie otwiera panelu podczas mutacji', () => {
        fixture.componentRef.setInput('isToggling', true);
        fixture.detectChanges();

        component.onSourcePointerEnter(new PointerEvent('pointerenter', { pointerType: 'mouse' }));

        expect(component.sourcesOpen()).toBe(false);
    });

    it('zamyka panel po kliknięciu poza komponentem', () => {
        component.onSourceClick(new MouseEvent('click'));
        component.onDocumentClick(new MouseEvent('click', { bubbles: true }));

        expect(component.sourcesOpen()).toBe(false);
    });

    it('przy otwartym panelu źródeł pozwala wierszowi na wysokość auto', () => {
        const row = fixture.nativeElement.querySelector('.shopping-list-item') as HTMLElement;
        expect(row.classList.contains('shopping-list-item--sources-open')).toBe(false);

        component.onSourceClick(new MouseEvent('click'));
        fixture.detectChanges();

        expect(row.classList.contains('shopping-list-item--sources-open')).toBe(true);

        component.onSourceKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
        fixture.detectChanges();

        expect(row.classList.contains('shopping-list-item--sources-open')).toBe(false);
    });
});
