import '@angular/compiler';
import 'zone.js';
import 'zone.js/testing';
import { signal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeNewAssistPageComponent } from './recipe-new-assist-page.component';
import { AiRecipeDraftService } from '../services/ai-recipe-draft.service';
import { RecipeDraftStateService } from '../services/recipe-draft-state.service';
import { AiCreditsService } from '../../../core/services/ai-credits.service';
import { ClipboardImageService } from '../../../shared/services/clipboard-image.service';
import { CLIPBOARD_IMAGE_UI_MESSAGES } from '../../../shared/services/clipboard-image.messages';
import { CameraCaptureButtonComponent } from '../../../shared/components/camera-capture-button/camera-capture-button.component';
import { ImageCompressionService } from '../../../shared/services/image-compression.service';
import { RecipesService } from '../services/recipes.service';
import { of } from 'rxjs';

function assistPageProviders(
    readImageFile: ReturnType<typeof vi.fn>,
    sourceQuery: string | null = null,
) {
    return [
        {
            provide: Router,
            useValue: { navigate: vi.fn() },
        },
        {
            provide: ActivatedRoute,
            useValue: {
                snapshot: {
                    queryParamMap: {
                        get: (key: string) => (key === 'source' ? sourceQuery : null),
                    },
                },
            },
        },
        {
            provide: AiRecipeDraftService,
            useValue: { generateDraft: vi.fn() },
        },
        {
            provide: RecipeDraftStateService,
            useValue: { setDraft: vi.fn(), clearDraft: vi.fn() },
        },
        {
            provide: AiCreditsService,
            useValue: {
                credits: signal(null),
                isExhausted: vi.fn(() => false),
                refreshCredits: vi.fn(),
            },
        },
        {
            provide: MatDialog,
            useValue: { open: vi.fn() },
        },
        {
            provide: ClipboardImageService,
            useValue: {
                isClipboardReadSupported: vi.fn(() => true),
                readImageFile,
                messageForError: vi.fn(() => 'błąd schowka'),
            },
        },
        {
            provide: ImageCompressionService,
            useValue: {
                compressForAiDraft: vi.fn(async (file: File) => file),
            },
        },
        {
            provide: RecipesService,
            useValue: {
                getRecipeVariants: vi.fn(() => of([])),
            },
        },
    ];
}

describe('RecipeNewAssistPageComponent (PS-92 schowek)', () => {
    let readImageFile: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        readImageFile = vi.fn();

        TestBed.configureTestingModule({
            providers: assistPageProviders(readImageFile),
        });
    });

    function createComponent(): RecipeNewAssistPageComponent {
        return TestBed.runInInjectionContext(() => new RecipeNewAssistPageComponent());
    }

    it('dopisuje zdjęcie po kliknięciu schowka w trybie obrazu', async () => {
        const file = new File(['img'], 'clipboard-paste.png', { type: 'image/png' });
        readImageFile.mockResolvedValue(file);

        const component = createComponent();
        component.onSourceChange('image');

        await component.onPasteFromClipboardClick({
            stopPropagation: vi.fn(),
        } as unknown as MouseEvent);

        expect(readImageFile).toHaveBeenCalledOnce();
        expect(component.readyImages().map((item) => item.file)).toEqual([file]);
    });

    it('ustawia tryb obrazu z queryParam source=image', () => {
        TestBed.overrideProvider(ActivatedRoute, {
            useValue: {
                snapshot: {
                    queryParamMap: {
                        get: (key: string) => (key === 'source' ? 'image' : null),
                    },
                },
            },
        });

        const component = TestBed.runInInjectionContext(() => new RecipeNewAssistPageComponent());
        expect(component.source()).toBe('image');
    });

    it('ignoruje klik schowka w trybie tekstowym', async () => {
        const component = createComponent();
        component.onSourceChange('text');

        await component.onPasteFromClipboardClick({
            stopPropagation: vi.fn(),
        } as unknown as MouseEvent);

        expect(readImageFile).not.toHaveBeenCalled();
    });

    it('blokuje generowanie w trybie URL bez poprawnego adresu', () => {
        const component = createComponent();
        component.onSourceChange('url');

        expect(component.isNextDisabled()).toBe(true);
    });

    it('odblokowuje generowanie w trybie URL po otrzymaniu poprawnego adresu', () => {
        const component = createComponent();
        component.onSourceChange('url');
        component.onUrlChange('https://example.com/przepis');

        expect(component.hasAiInput()).toBe(true);
        expect(component.isNextDisabled()).toBe(false);
    });
});

describe('RecipeNewAssistPageComponent (PS-119 opis AI wariantu)', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: assistPageProviders(vi.fn()),
        });
        TestBed.overrideProvider(ActivatedRoute, {
            useValue: {
                snapshot: {
                    paramMap: { get: (key: string) => (key === 'id' ? '42' : null) },
                    queryParamMap: { get: () => null },
                },
            },
        });
    });

    function createVariantComponent(): RecipeNewAssistPageComponent {
        return TestBed.runInInjectionContext(() => new RecipeNewAssistPageComponent());
    }

    it('wybiera Opis AI tylko domyślnie dla asysty wariantu', () => {
        const component = createVariantComponent();

        expect(component.isVariantAssist()).toBe(true);
        expect(component.source()).toBe('variant_instruction');

        component.onSourceChange('text');
        expect(component.source()).toBe('text');
        component.onSourceChange('variant_instruction');
        expect(component.source()).toBe('variant_instruction');
    });

    it('waliduje instrukcję, licznik i zachowuje ją po zmianie źródła', () => {
        const component = createVariantComponent();

        component.onInstructionChange('  123  ');
        expect(component.instructionCounterLabel()).toBe('7/500');
        expect(component.instructionIsValid()).toBe(false);

        component.onInstructionChange('  bez glutenu  ');
        expect(component.instructionIsValid()).toBe(true);
        component.onSourceChange('text');
        component.onSourceChange('variant_instruction');
        expect(component.instruction()).toBe('  bez glutenu  ');
        expect(component.isNextDisabled()).toBe(false);
    });

    it('wysyła tylko recipe_id i przyciętą instrukcję, a szkic zapisuje w kontekście wariantu', async () => {
        const component = createVariantComponent();
        const draftService = TestBed.inject(AiRecipeDraftService);
        const draftState = TestBed.inject(RecipeDraftStateService);
        const response = {
            draft: { name: 'Bezglutenowa' },
            meta: { confidence: 0.9, warnings: [] },
        };
        vi.mocked(draftService.generateDraft).mockResolvedValue(response as never);
        component.onInstructionChange('  bez glutenu  ');

        await component.onNext();

        expect(draftService.generateDraft).toHaveBeenCalledWith({
            source: 'variant_instruction',
            recipe_id: 42,
            instruction: 'bez glutenu',
            output_format: 'pycha_recipe_draft_v1',
            language: 'pl',
        });
        expect(draftState.setDraft).toHaveBeenCalledWith(
            response.draft,
            response.meta,
            expect.objectContaining({ sourceRecipeId: 42, source: 'variant_instruction' }),
        );
    });

    it('pozostawia instrukcję po błędzie walidacji 422 i nie uruchamia drugiego żądania podczas ładowania', async () => {
        const component = createVariantComponent();
        const draftService = TestBed.inject(AiRecipeDraftService);
        const request = vi.mocked(draftService.generateDraft);
        request.mockRejectedValueOnce(new Error('Nieprawidłowa instrukcja'));
        component.onInstructionChange('bez cebuli');

        await component.onNext();

        expect(component.instruction()).toBe('bez cebuli');
        expect(component.errorMessage()).toBe('Nieprawidłowa instrukcja');
        expect(request).toHaveBeenCalledOnce();
    });
});

describe('RecipeNewAssistPageComponent (PS-93 aparat)', () => {
    let readImageFile: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        readImageFile = vi.fn();

        TestBed.configureTestingModule({
            imports: [RecipeNewAssistPageComponent],
            providers: assistPageProviders(readImageFile),
        });
    });

    function createComponent(): RecipeNewAssistPageComponent {
        return TestBed.runInInjectionContext(() => new RecipeNewAssistPageComponent());
    }

    async function createFixture(): Promise<ComponentFixture<RecipeNewAssistPageComponent>> {
        const fixture = TestBed.createComponent(RecipeNewAssistPageComponent);
        fixture.componentInstance.onSourceChange('image');
        fixture.detectChanges();
        return fixture;
    }

    it('dopisuje zdjęcie po onCameraFileSelected', async () => {
        const component = createComponent();
        component.onSourceChange('image');
        const file = new File(['img'], 'camera-shot.jpeg', { type: 'image/jpeg' });

        await component.onCameraFileSelected(file);

        expect(component.readyImages().map((item) => item.file)).toEqual([file]);
    });

    it('ignoruje plik z aparatu gdy isLoading()', async () => {
        const component = createComponent();
        component.onSourceChange('image');
        component.isLoading.set(true);

        await component.onCameraFileSelected(
            new File(['img'], 'camera-shot.jpeg', { type: 'image/jpeg' }),
        );

        expect(component.images()).toEqual([]);
    });

    it('waliduje format pliku z aparatu', async () => {
        const component = createComponent();
        component.onSourceChange('image');

        await component.onCameraFileSelected(new File(['gif'], 'anim.gif', { type: 'image/gif' }));

        expect(component.images()).toEqual([]);
        expect(component.imageMessages()).toContain(CLIPBOARD_IMAGE_UI_MESSAGES.unsupportedFormat);
    });

    it('ustawia imageFile po fileSelected z pych-camera-capture-button', async () => {
        const fixture = await createFixture();
        const component = fixture.componentInstance;
        const file = new File(['png'], 'camera.png', { type: 'image/png' });

        const cameraDe = fixture.debugElement.query(By.directive(CameraCaptureButtonComponent));
        expect(cameraDe).toBeTruthy();

        cameraDe.componentInstance.fileSelected.emit(file);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(component.readyImages().map((item) => item.file)).toEqual([file]);
    });

    it('dezaktywuje przycisk aparatu gdy isLoading()', async () => {
        const fixture = await createFixture();
        fixture.componentInstance.isLoading.set(true);
        fixture.detectChanges();

        const cameraButton = fixture.nativeElement.querySelector(
            '[aria-label="Zrób zdjęcie aparatem urządzenia"]',
        ) as HTMLButtonElement;

        expect(cameraButton.disabled).toBe(true);
    });
});
