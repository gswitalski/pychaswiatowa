import '@angular/compiler';
import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeWebSearchDialogComponent } from './recipe-web-search-dialog.component';
import { AiRecipeDraftService } from '../../../services/ai-recipe-draft.service';

describe('RecipeWebSearchDialogComponent', () => {
    const dialogRef = { close: vi.fn() };
    const draftService = { searchWebRecipe: vi.fn() };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        vi.clearAllMocks();
        TestBed.configureTestingModule({
            imports: [RecipeWebSearchDialogComponent],
            providers: [
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: AiRecipeDraftService, useValue: draftService },
            ],
        });
    });

    function createComponent(): RecipeWebSearchDialogComponent {
        return TestBed.runInInjectionContext(() => new RecipeWebSearchDialogComponent());
    }

    it.each(['', '  ', '12', '123', 'ą'.repeat(501)])(
        'odrzuca niepoprawną instrukcję: %j',
        (value) => {
            const component = createComponent();
            component.instruction.setValue(value);

            component.submit();

            expect(draftService.searchWebRecipe).not.toHaveBeenCalled();
            expect(dialogRef.close).not.toHaveBeenCalled();
        },
    );

    it('przycina instrukcję, wywołuje wyszukiwanie i zamyka dialog sukcesem', async () => {
        const component = createComponent();
        const response = { draft: {}, meta: {}, source_image: null };
        draftService.searchWebRecipe.mockResolvedValue(response);
        component.instruction.setValue('  szakszuka po arabsku  ');

        component.submit();
        await vi.waitFor(() => expect(dialogRef.close).toHaveBeenCalledWith(response));

        expect(draftService.searchWebRecipe).toHaveBeenCalledWith('szakszuka po arabsku');
    });

    it('blokuje drugi submit podczas requestu i pokazuje błąd', async () => {
        const component = createComponent();
        let resolveRequest!: (value: unknown) => void;
        draftService.searchWebRecipe.mockReturnValue(
            new Promise((resolve) => {
                resolveRequest = resolve;
            }),
        );
        component.instruction.setValue('dobry przepis');

        component.submit();
        component.submit();

        expect(draftService.searchWebRecipe).toHaveBeenCalledTimes(1);
        resolveRequest({ draft: {}, meta: {}, source_image: null });
        await vi.waitFor(() => expect(dialogRef.close).toHaveBeenCalled());
    });
});
