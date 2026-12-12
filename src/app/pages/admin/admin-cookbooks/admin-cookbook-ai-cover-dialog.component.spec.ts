import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { Router } from '@angular/router';
import {
    AdminCookbookAiCoverDialogComponent,
    chooseTitleColorFromImage,
} from './admin-cookbook-ai-cover-dialog.component';

const image = { mime_type: 'image/png' as const, data_base64: 'AAAA' };

describe('AdminCookbookAiCoverDialogComponent', () => {
    let api: { generateAiCookbookCover: ReturnType<typeof vi.fn>; saveAiCookbookCover: ReturnType<typeof vi.fn> };
    let dialogRef: { close: ReturnType<typeof vi.fn> };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        api = {
            generateAiCookbookCover: vi.fn().mockReturnValue(of({ data: { image } })),
            saveAiCookbookCover: vi.fn().mockReturnValue(of({ data: { cookbook: {}, recipes: [] } })),
        };
        dialogRef = { close: vi.fn() };
        await TestBed.configureTestingModule({
            imports: [AdminCookbookAiCoverDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AdminApiService, useValue: api },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: { cookbookId: 7, cookbook: { title: 'Zupy', subtitle: 'Domowe smaki' } } },
                { provide: Router, useValue: { navigate: vi.fn() } },
            ],
        }).compileComponents();
    });

    it('wybiera kontrastowy kolor dla jasnego i ciemnego górnego pasa', async () => {
        const originalImage = globalThis.Image;
        const originalCreate = document.createElement.bind(document);
        const originalUrl = URL;
        vi.stubGlobal('URL', {
            createObjectURL: vi.fn().mockReturnValue('blob:test'),
            revokeObjectURL: vi.fn(),
        });

        class FakeImage {
            naturalWidth = 120;
            naturalHeight = 160;
            onload: (() => void) | null = null;
            onerror: (() => void) | null = null;
            set src(_value: string) {
                this.onload?.();
            }
        }
        vi.stubGlobal('Image', FakeImage);
        const canvas = {
            width: 0,
            height: 0,
            getContext: vi.fn().mockReturnValue({
                drawImage: vi.fn(),
            getImageData: vi.fn().mockReturnValue({ data: new Uint8ClampedArray([240, 234, 221, 255]) }),
            }),
        };
        vi.spyOn(document, 'createElement').mockImplementation((tagName: string) =>
            tagName === 'canvas' ? canvas as unknown as HTMLElement : originalCreate(tagName)
        );
        await expect(chooseTitleColorFromImage(image)).resolves.toBe('#000000');
        canvas.getContext.mockReturnValue({
            drawImage: vi.fn(),
            getImageData: vi.fn().mockReturnValue({ data: new Uint8ClampedArray([0, 0, 0, 255]) }),
        });
        await expect(chooseTitleColorFromImage(image)).resolves.toBe('#FFFFFF');
        vi.restoreAllMocks();
        vi.stubGlobal('Image', originalImage);
        vi.stubGlobal('URL', originalUrl);
    });

    it('zwraca biały fallback po błędzie dekodowania i nie zapisuje przed podglądem', async () => {
        const originalImage = globalThis.Image;
        vi.stubGlobal('URL', {
            createObjectURL: vi.fn().mockReturnValue('blob:test'),
            revokeObjectURL: vi.fn(),
        });
        class BrokenImage {
            onload: (() => void) | null = null;
            onerror: (() => void) | null = null;
            set src(_value: string) {
                this.onerror?.();
            }
        }
        vi.stubGlobal('Image', BrokenImage);
        await expect(chooseTitleColorFromImage(image)).resolves.toBe('#FFFFFF');
        const fixture = TestBed.createComponent(AdminCookbookAiCoverDialogComponent);
        fixture.detectChanges();
        expect(api.saveAiCookbookCover).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('Okładka wygenerowana przez AI');
        vi.restoreAllMocks();
        vi.stubGlobal('Image', originalImage);
    });

    it('blokuje drugie generowanie i mapuje błąd dostawcy', () => {
        const pending = new (class {
            subscribe = vi.fn();
            pipe() { return this; }
        })();
        api.generateAiCookbookCover.mockReturnValueOnce(pending);
        const fixture = TestBed.createComponent(AdminCookbookAiCoverDialogComponent);
        fixture.detectChanges();
        fixture.componentInstance.generate();
        expect(api.generateAiCookbookCover).toHaveBeenCalledTimes(1);
        pending.subscribe.mock.calls[0][0].error(new Error('provider'));
        expect(fixture.componentInstance.error()).toBe('Nie udało się wygenerować okładki.');
    });
});
