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
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeNewAssistPageComponent } from './recipe-new-assist-page.component';
import { AiRecipeDraftService } from '../services/ai-recipe-draft.service';
import { RecipeDraftStateService } from '../services/recipe-draft-state.service';
import { AiCreditsService } from '../../../core/services/ai-credits.service';
import { AuthService } from '../../../core/services/auth.service';
import { ClipboardImageService } from '../../../shared/services/clipboard-image.service';
import { CLIPBOARD_IMAGE_UI_MESSAGES } from '../../../shared/services/clipboard-image.messages';
import { CameraCaptureButtonComponent } from '../../../shared/components/camera-capture-button/camera-capture-button.component';
import { ImageCompressionService } from '../../../shared/services/image-compression.service';
import { RecipesService } from '../services/recipes.service';
import { AI_DRAFT_IMAGES_UI_MESSAGES } from './ai-draft-images.messages';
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
            useValue: { generateDraft: vi.fn(), searchWebRecipe: vi.fn() },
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
            provide: AuthService,
            useValue: {
                appRole: vi.fn(() => 'user'),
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

    it('ignoruje queryParam source=image na zunifikowanym ekranie', () => {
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
        expect(component.source()).toBe('text');
    });

    it('pozwala wkleić zdjęcie bez przełączania trybu', async () => {
        const component = createComponent();
        component.onSourceChange('text');

        await component.onPasteFromClipboardClick({
            stopPropagation: vi.fn(),
        } as unknown as MouseEvent);

        expect(readImageFile).toHaveBeenCalledOnce();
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

describe('RecipeNewAssistPageComponent (wyszukiwanie w sieci)', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    it('udostępnia wyszukiwanie adminowi jako osobną akcję tego samego pola', async () => {
        await TestBed.configureTestingModule({
            imports: [RecipeNewAssistPageComponent, NoopAnimationsModule],
            providers: assistPageProviders(vi.fn()),
        }).compileComponents();
        vi.mocked(TestBed.inject(AuthService).appRole).mockReturnValue('admin');
        const draftService = TestBed.inject(AiRecipeDraftService);
        vi.mocked(draftService.searchWebRecipe).mockResolvedValue({
            draft: { name: 'Szakszuka' },
            meta: { confidence: 0.9, warnings: [], source_url: 'https://example.com' },
            source_image: null,
        });
        const component = TestBed.runInInjectionContext(() => new RecipeNewAssistPageComponent());
        component.onTextChange('  oryginalny przepis na szakszukę  ');
        expect(component.webSearchInstructionIsValid()).toBe(true);
        await component.onWebSearch();
        expect(draftService.searchWebRecipe).toHaveBeenCalledWith(
            'oryginalny przepis na szakszukę',
        );
    });

    it.skip('wyszukuje z pola inline przyciskiem „Dalej” i przekazuje szkic ze źródłem i zdjęciem', async () => {
        await TestBed.configureTestingModule({
            imports: [RecipeNewAssistPageComponent, NoopAnimationsModule],
            providers: assistPageProviders(vi.fn()),
        }).compileComponents();
        vi.mocked(TestBed.inject(AuthService).appRole).mockReturnValue('admin');
        const dialog = TestBed.inject(MatDialog);
        const draftService = TestBed.inject(AiRecipeDraftService);
        const searchWebRecipe = vi.mocked(draftService.searchWebRecipe);
        const draftState = TestBed.inject(RecipeDraftStateService);
        const credits = TestBed.inject(AiCreditsService);
        const router = TestBed.inject(Router);
        const response = {
            draft: { name: 'Oryginalne węgierskie leczo' },
            meta: { confidence: 0.9, warnings: [], source_url: 'https://example.com/leczo' },
            source_image: { mime_type: 'image/jpeg', data_base64: '/9j/' },
        } as Awaited<ReturnType<AiRecipeDraftService['searchWebRecipe']>>;
        searchWebRecipe.mockRejectedValueOnce(new Error('Nie udało się wyszukać przepisu.'));
        searchWebRecipe.mockResolvedValueOnce(response);
        const fixture = TestBed.createComponent(RecipeNewAssistPageComponent);
        const page: HTMLElement = fixture.nativeElement;
        fixture.detectChanges();

        page.querySelector<HTMLButtonElement>('button[aria-label="Wyszukaj przepis w internecie"]')!.click();
        fixture.detectChanges();

        const textarea = page.querySelector('mat-card-content textarea')!;
        const nextButtons = Array.from(page.querySelectorAll('button')).filter(
            (button) => button.textContent?.trim().startsWith('Dalej'),
        );
        expect(nextButtons).toHaveLength(1);
        const [next] = nextButtons;
        expect(next.closest('.page-header__actions')).not.toBeNull();
        expect(textarea.closest('mat-form-field')?.textContent).toContain('Instrukcja wyszukiwania');
        expect(textarea.value).toBe('');
        expect(dialog.open).not.toHaveBeenCalled();
        expect(searchWebRecipe).not.toHaveBeenCalled();

        function enterInstruction(value: string): void {
            textarea.value = value;
            textarea.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        }

        expect(next.disabled).toBe(true);
        next.click();
        for (const invalid of ['   ', '  ab  ', '  123  ', 'a'.repeat(501)]) {
            enterInstruction(invalid);
            expect(next.disabled).toBe(true);
            expect(page.querySelector('[role="alert"]')?.textContent).toContain('od 3 do 500 znaków');
            next.click();
        }
        expect(searchWebRecipe).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();

        enterInstruction('  oryginalne leczo  ');
        expect(next.disabled).toBe(false);
        next.click();
        fixture.detectChanges();
        expect(next.disabled).toBe(true);
        expect(next.querySelector('mat-spinner')).not.toBeNull();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(page.querySelector('[role="alert"]')?.textContent).toContain('Nie udało się wyszukać przepisu.');
        expect(textarea.value).toBe('  oryginalne leczo  ');
        expect(next.disabled).toBe(false);
        expect(router.navigate).not.toHaveBeenCalled();

        next.click();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(searchWebRecipe.mock.calls).toEqual([['oryginalne leczo'], ['oryginalne leczo']]);
        expect(draftService.generateDraft).not.toHaveBeenCalled();
        expect(credits.refreshCredits).toHaveBeenCalledOnce();
        expect(draftState.setDraft).toHaveBeenCalledExactlyOnceWith(
            response.draft,
            { confidence: response.meta.confidence, warnings: response.meta.warnings },
            null,
            {
                sourceUrl: response.meta.source_url,
                sourceImage: expect.objectContaining({
                    name: 'web-search-source.jpeg',
                    type: 'image/jpeg',
                    size: 3,
                }),
                sourceImageWarning: null,
            },
        );
        expect(router.navigate).toHaveBeenCalledWith(['/recipes/new']);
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

describe('RecipeNewAssistPageComponent (PS-59 przeciąganie zdjęć)', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [RecipeNewAssistPageComponent],
            providers: assistPageProviders(vi.fn()),
        });
    });

    function createComponent(): RecipeNewAssistPageComponent {
        const component = TestBed.runInInjectionContext(() => new RecipeNewAssistPageComponent());
        component.onSourceChange('image');
        return component;
    }

    function dragEvent(
        files: File[] = [],
        types: string[] = files.length > 0 ? ['Files'] : [],
    ): DragEvent {
        return {
            dataTransfer: {
                files: files as unknown as FileList,
                types,
            },
            preventDefault: vi.fn(),
            currentTarget: null,
            relatedTarget: null,
        } as unknown as DragEvent;
    }

    function imageFile(name: string, type = 'image/png'): File {
        return new File(['image'], name, { type });
    }

    it('dopisuje dwa pliki w kolejności gestu i nie uruchamia analizy', async () => {
        const component = createComponent();
        const event = dragEvent([imageFile('one.png'), imageFile('two.jpg', 'image/jpeg')]);

        component.onImageDragEnter(event);
        expect(component.isDragOver()).toBe(true);
        await component.onImageDrop(event);

        expect(component.readyImages().map((item) => item.file?.name)).toEqual([
            'one.png',
            'two.jpg',
        ]);
        expect(component.imageCounterLabel()).toBe('2 / 5');
        expect(component.isDragOver()).toBe(false);
        expect(TestBed.inject(AiRecipeDraftService).generateDraft).not.toHaveBeenCalled();
    });

    it('dopisuje pliki na końcu listy i obsługuje przejścia między dziećmi bez migania', async () => {
        const component = createComponent();
        await component.addFiles([imageFile('existing.png')]);
        const enter = dragEvent([imageFile('new.png')]);
        const leaveToChild = {
            ...enter,
            currentTarget: document.createElement('div'),
            relatedTarget: document.createElement('span'),
        } as unknown as DragEvent;
        (leaveToChild.currentTarget as HTMLElement).appendChild(leaveToChild.relatedTarget as Node);

        component.onImageDragEnter(enter);
        component.onImageDragLeave(leaveToChild);
        expect(component.isDragOver()).toBe(true);
        await component.onImageDrop(enter);

        expect(component.readyImages().map((item) => item.file?.name)).toEqual([
            'existing.png',
            'new.png',
        ]);
    });

    it('globalnie blokuje otwarcie pliku, ale nie blokuje przeciągania tekstu', () => {
        const component = createComponent();
        const fileEvent = dragEvent([imageFile('outside.png')]);
        const textEvent = dragEvent([], ['text/plain']);

        component.onDocumentDragOver(fileEvent);
        component.onDocumentDrop(fileEvent);
        component.onDocumentDragOver(textEvent);

        expect(fileEvent.preventDefault).toHaveBeenCalledTimes(2);
        expect(textEvent.preventDefault).not.toHaveBeenCalled();
        expect(component.images()).toEqual([]);
    });

    it.each(['variant_instruction'] as const)(
        'nie dodaje pliku i nie zmienia trybu %s',
        (source) => {
            const component = createComponent();
            component.onSourceChange(source);
            const event = dragEvent([imageFile('ignored.png')]);

            component.onImageDrop(event);

            expect(component.source()).toBe(source);
            expect(component.images()).toEqual([]);
        },
    );

    it('odrzuca nieobsługiwany format, ale dodaje poprawny plik z mieszanego gestu', async () => {
        const component = createComponent();

        await component.onImageDrop(
            dragEvent([imageFile('valid.png'), imageFile('bad.gif', 'image/gif')]),
        );

        expect(component.readyImages().map((item) => item.file?.name)).toEqual(['valid.png']);
        expect(component.imageMessages()).toContain(CLIPBOARD_IMAGE_UI_MESSAGES.unsupportedFormat);
    });

    it('pokazuje komunikat dla dropu bez pliku na aktywnej sekcji', async () => {
        const component = createComponent();
        const event = dragEvent([], ['text/uri-list']);

        await component.onImageDrop(event);

        expect(component.images()).toEqual([]);
        expect(component.errorMessage()).toBe(CLIPBOARD_IMAGE_UI_MESSAGES.noImage);
        expect(event.preventDefault).toHaveBeenCalledOnce();
    });

    it('przestrzega limitu pięciu zdjęć i raportuje pominięty nadmiar', async () => {
        const component = createComponent();
        await component.addFiles([
            imageFile('1.png'),
            imageFile('2.png'),
            imageFile('3.png'),
            imageFile('4.png'),
        ]);

        await component.onImageDrop(
            dragEvent([imageFile('5.png'), imageFile('6.png'), imageFile('7.png')]),
        );

        expect(component.imageCount()).toBe(5);
        expect(component.imageMessages()).toContain(AI_DRAFT_IMAGES_UI_MESSAGES.limitReached);
    });

    it('ignoruje przeciąganie i drop podczas analizy', async () => {
        const component = createComponent();
        await component.addFiles([imageFile('existing.png')]);
        component.isLoading.set(true);
        const event = dragEvent([imageFile('ignored.png')]);

        component.onImageDragEnter(event);
        await component.onImageDrop(event);

        expect(component.isDragOver()).toBe(false);
        expect(component.readyImages().map((item) => item.file?.name)).toEqual(['existing.png']);
    });

    it('resetuje stan drag over po zmianie źródła i pozwala dodać bez kredytów', async () => {
        const component = createComponent();
        const credits = TestBed.inject(AiCreditsService);
        vi.mocked(credits.isExhausted).mockReturnValue(true);
        const event = dragEvent([imageFile('free.png')]);

        component.onImageDragEnter(event);
        component.onSourceChange('text');
        expect(component.isDragOver()).toBe(false);
        component.onSourceChange('image');
        await component.onImageDrop(event);

        expect(component.readyImages()).toHaveLength(1);
        expect(credits.refreshCredits).not.toHaveBeenCalled();
    });

    it('renderuje stan drag over i podpowiedź przeciągania w sekcji zdjęć', () => {
        const fixture = TestBed.createComponent(RecipeNewAssistPageComponent);
        const component = fixture.componentInstance;
        component.onSourceChange('image');
        fixture.detectChanges();

        const zone = fixture.nativeElement.querySelector('.image-drop-zone') as HTMLElement;
        expect(zone).toBeTruthy();
        expect(zone.textContent).toContain('przeciągnij wiele plików');

        component.isDragOver.set(true);
        fixture.detectChanges();
        expect(zone.classList.contains('image-drop-zone--dragover')).toBe(true);
        expect(zone.textContent).toContain('Upuść zdjęcia tutaj');
    });
});
