import '@angular/compiler';
import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { RecipeImageUploadComponent } from './recipe-image-upload.component';
import { RecipesService } from '../../../services/recipes.service';
import { SupabaseService } from '../../../../../core/services/supabase.service';
import { ClipboardImageService } from '../../../../../shared/services/clipboard-image.service';
import { ClipboardImageError } from '../../../../../shared/services/clipboard-image.types';
import { CLIPBOARD_IMAGE_UI_MESSAGES } from '../../../../../shared/services/clipboard-image.messages';
import { CameraCaptureButtonComponent } from '../../../../../shared/components/camera-capture-button/camera-capture-button.component';
import { ImageCompressionService } from '../../../../../shared/services/image-compression.service';

function imageCompressionProvider() {
    return {
        provide: ImageCompressionService,
        useValue: {
            compressToMaxSize: vi.fn(async (file: File) => file),
        },
    };
}

describe('RecipeImageUploadComponent (PS-92 schowek)', () => {
    let readImageFile: ReturnType<typeof vi.fn>;
    let isClipboardReadSupported: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting(),
        );
    });

    beforeEach(() => {
        readImageFile = vi.fn();
        isClipboardReadSupported = vi.fn(() => true);

        TestBed.configureTestingModule({
            imports: [RecipeImageUploadComponent],
            providers: [
                {
                    provide: ClipboardImageService,
                    useValue: {
                        isClipboardReadSupported,
                        readImageFile,
                        messageForError: (error: unknown) => {
                            if (error instanceof ClipboardImageError) {
                                return CLIPBOARD_IMAGE_UI_MESSAGES.noImage;
                            }
                            return CLIPBOARD_IMAGE_UI_MESSAGES.readFailed;
                        },
                    },
                },
                {
                    provide: RecipesService,
                    useValue: {
                        uploadRecipeImage: vi.fn(),
                        deleteRecipeImage: vi.fn(),
                    },
                },
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: () => ({
                                getPublicUrl: (path: string) => ({
                                    data: { publicUrl: `https://cdn.test/${path}` },
                                }),
                            }),
                        },
                    },
                },
                {
                    provide: MatSnackBar,
                    useValue: {
                        open: vi.fn(() => ({
                            onAction: () => ({ subscribe: vi.fn() }),
                        })),
                    },
                },
                imageCompressionProvider(),
            ],
        });
    });

    function createFixture(options?: { disabled?: boolean; clipboardSupported?: boolean }) {
        isClipboardReadSupported.mockReturnValue(options?.clipboardSupported ?? true);

        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.componentInstance.disabled = options?.disabled ?? false;
        fixture.detectChanges();
        return fixture;
    }

    function getClipboardButton(fixture: ReturnType<typeof TestBed.createComponent>): HTMLButtonElement {
        return fixture.nativeElement.querySelector(
            '[aria-label="Wklej zdjęcie ze schowka"]',
        ) as HTMLButtonElement;
    }

    it('po kliknięciu schowka emituje pendingFileChanged z plikiem z serwisu', async () => {
        const file = new File(['png'], 'clipboard-paste.png', { type: 'image/png' });
        readImageFile.mockResolvedValue(file);

        const fixture = createFixture();
        const component = fixture.componentInstance;
        const emitSpy = vi.spyOn(component.imageEvent, 'emit');

        await component.onPasteFromClipboardClick({
            stopPropagation: vi.fn(),
        } as unknown as MouseEvent);

        expect(readImageFile).toHaveBeenCalledOnce();
        expect(emitSpy).toHaveBeenCalledWith({ type: 'pendingFileChanged', file });
    });

    it('wyświetla komunikat błędu gdy readImageFile rzuca wyjątek', async () => {
        readImageFile.mockRejectedValue(
            new ClipboardImageError('NO_IMAGE', CLIPBOARD_IMAGE_UI_MESSAGES.noImage),
        );

        const fixture = createFixture();
        const component = fixture.componentInstance;

        await component.onPasteFromClipboardClick({
            stopPropagation: vi.fn(),
        } as unknown as MouseEvent);

        expect(component.error()).toBe(CLIPBOARD_IMAGE_UI_MESSAGES.noImage);
    });

    it('dezaktywuje przycisk schowka gdy brak wsparcia Clipboard API', () => {
        const fixture = createFixture({ clipboardSupported: false });
        fixture.detectChanges();

        expect(getClipboardButton(fixture).disabled).toBe(true);
    });

    it('dezaktywuje przycisk schowka gdy komponent jest disabled', () => {
        const fixture = createFixture({ disabled: true });
        fixture.detectChanges();

        expect(getClipboardButton(fixture).disabled).toBe(true);
    });

    it('blokuje wklejanie ze schowka podczas uploadu', () => {
        const fixture = createFixture();
        const component = fixture.componentInstance;
        component.uiState.set('uploading');

        expect(component.isClipboardPasteDisabled).toBe(true);
    });
});

describe('RecipeImageUploadComponent (PS-93 aparat)', () => {
    let readImageFile: ReturnType<typeof vi.fn>;
    let isClipboardReadSupported: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting(),
        );
    });

    beforeEach(() => {
        readImageFile = vi.fn();
        isClipboardReadSupported = vi.fn(() => true);

        TestBed.configureTestingModule({
            imports: [RecipeImageUploadComponent],
            providers: [
                {
                    provide: ClipboardImageService,
                    useValue: {
                        isClipboardReadSupported,
                        readImageFile,
                        messageForError: vi.fn(),
                    },
                },
                {
                    provide: RecipesService,
                    useValue: {
                        uploadRecipeImage: vi.fn(),
                        deleteRecipeImage: vi.fn(),
                    },
                },
                {
                    provide: SupabaseService,
                    useValue: {
                        storage: {
                            from: () => ({
                                getPublicUrl: (path: string) => ({
                                    data: { publicUrl: `https://cdn.test/${path}` },
                                }),
                            }),
                        },
                    },
                },
                {
                    provide: MatSnackBar,
                    useValue: {
                        open: vi.fn(() => ({
                            onAction: () => ({ subscribe: vi.fn() }),
                        })),
                    },
                },
                imageCompressionProvider(),
            ],
        });
    });

    function createFixture() {
        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.detectChanges();
        return fixture;
    }

    function getCameraButton(fixture: ReturnType<typeof TestBed.createComponent>): HTMLButtonElement {
        return fixture.nativeElement.querySelector(
            '[aria-label="Zrób zdjęcie aparatem urządzenia"]',
        ) as HTMLButtonElement;
    }

    it('onCameraFileSelected emituje pendingFileChanged w trybie tworzenia', async () => {
        const fixture = createFixture();
        const component = fixture.componentInstance;
        const file = new File(['jpg'], 'camera.jpg', { type: 'image/jpeg' });
        const emitSpy = vi.spyOn(component.imageEvent, 'emit');

        await component.onCameraFileSelected(file);

        expect(emitSpy).toHaveBeenCalledWith({ type: 'pendingFileChanged', file });
    });

    it('onCameraFileSelected ignoruje plik podczas uploadu', async () => {
        const fixture = createFixture();
        const component = fixture.componentInstance;
        component.uiState.set('uploading');
        const emitSpy = vi.spyOn(component.imageEvent, 'emit');

        await component.onCameraFileSelected(
            new File(['jpg'], 'camera.jpg', { type: 'image/jpeg' }),
        );

        expect(emitSpy).not.toHaveBeenCalled();
    });

    it('dezaktywuje przycisk aparatu gdy komponent jest disabled', () => {
        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.componentInstance.disabled = true;
        fixture.detectChanges();

        expect(getCameraButton(fixture).disabled).toBe(true);
    });

    it('emituje pendingFileChanged po fileSelected z pych-camera-capture-button', async () => {
        const fixture = createFixture();
        const component = fixture.componentInstance;
        const file = new File(['webp'], 'shot.webp', { type: 'image/webp' });
        const emitSpy = vi.spyOn(component.imageEvent, 'emit');

        const cameraDe = fixture.debugElement.query(
            By.directive(CameraCaptureButtonComponent),
        );
        expect(cameraDe).toBeTruthy();

        cameraDe.componentInstance.fileSelected.emit(file);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(emitSpy).toHaveBeenCalledWith({ type: 'pendingFileChanged', file });
    });
});

describe('RecipeImageUploadComponent (PS-157 pochodzenie zdjęcia)', () => {
    let uploadRecipeImage: ReturnType<typeof vi.fn>;
    let restoreRecipeImage: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        uploadRecipeImage = vi.fn().mockReturnValue(of({
            id: 7,
            image_path: 'images/new.webp',
            image_url: 'https://cdn.test/images/new.webp',
            image_origin: 'photography',
            image_origin_locked: false,
        }));
        restoreRecipeImage = vi.fn().mockReturnValue(of({
            id: 7,
            image_path: 'images/old.webp',
            image_url: 'https://cdn.test/images/old.webp',
            image_origin: 'full_visualization',
            image_origin_locked: true,
        }));
        TestBed.configureTestingModule({
            imports: [RecipeImageUploadComponent],
            providers: [
                { provide: ClipboardImageService, useValue: { isClipboardReadSupported: () => true, readImageFile: vi.fn(), messageForError: vi.fn() } },
                { provide: RecipesService, useValue: { uploadRecipeImage, deleteRecipeImage: vi.fn(), restoreRecipeImage } },
                { provide: SupabaseService, useValue: { storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }) }) } } },
                { provide: MatSnackBar, useValue: { open: vi.fn(() => ({ onAction: () => ({ subscribe: vi.fn() }) })) } },
                imageCompressionProvider(),
            ],
        });
    });

    it('scen. 1/2: pokazuje trzy wybory i emituje wybrane pochodzenie', () => {
        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.componentRef.setInput('currentImageUrl', 'images/current.webp');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('.image-origin-choice button')).toHaveLength(3);
        const emitSpy = vi.spyOn(fixture.componentInstance.imageEvent, 'emit');
        fixture.componentInstance.onOriginSelected('significant_modification');
        expect(emitSpy).toHaveBeenCalledWith({ type: 'originChanged', origin: 'significant_modification' });
    });

    it('scen. 4/5: ukrywa wybór dla blokady, a wyjście bez blokady nie zmienia modelu', () => {
        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.componentRef.setInput('currentImageUrl', 'images/current.webp');
        fixture.componentRef.setInput('imageOriginLocked', true);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.image-origin-choice')).toBeNull();
        expect(fixture.componentInstance.selectedOrigin()).toBeNull();
    });

    it('scen. 6: podmiana pliku wymaga wyboru przed uploadem', async () => {
        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.componentRef.setInput('recipeId', 7);
        fixture.componentRef.setInput('currentImageUrl', 'images/locked.webp');
        fixture.detectChanges();
        await fixture.componentInstance.onCameraFileSelected(new File(['x'], 'new.webp', { type: 'image/webp' }));
        expect(uploadRecipeImage).not.toHaveBeenCalled();
        fixture.componentInstance.onOriginSelected('photography');
        expect(uploadRecipeImage).toHaveBeenCalledWith(7, expect.any(File), { origin: 'photography', source: 'manual' });
    });

    it('scen. 11: cofnięcie korzysta z endpointu restore i przywraca metadane', () => {
        const fixture = TestBed.createComponent(RecipeImageUploadComponent);
        fixture.componentRef.setInput('recipeId', 7);
        fixture.componentRef.setInput('currentImageUrl', 'images/current.webp');
        fixture.detectChanges();
        const emitSpy = vi.spyOn(fixture.componentInstance.imageEvent, 'emit');
        (fixture.componentInstance as unknown as { undoSnapshot: unknown }).undoSnapshot = {
            kind: 'existing', previousUrl: 'images/old.webp', previousFile: null,
        };
        (fixture.componentInstance as unknown as { performUndo: () => void }).performUndo();
        expect(restoreRecipeImage).toHaveBeenCalledWith(7);
        expect(emitSpy).toHaveBeenCalledWith(expect.objectContaining({
            type: 'uploaded', imageOrigin: 'full_visualization', imageOriginLocked: true,
        }));
    });
});
