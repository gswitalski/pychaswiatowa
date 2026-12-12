import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    inject,
    OnInit,
    OnDestroy,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import {
    AdminCookbookAiCoverImageDto,
    AdminCookbookDto,
    AdminCookbookDetailsDto,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';

export interface AdminCookbookAiCoverDialogData {
    cookbookId: number;
    cookbook: AdminCookbookDto;
}

export interface AdminCookbookAiCoverDialogResult {
    cookbook: AdminCookbookDetailsDto;
}

export async function chooseTitleColorFromImage(
    image: AdminCookbookAiCoverImageDto
): Promise<'#000000' | '#FFFFFF'> {
    try {
        const blob = base64ToBlob(image.data_base64, image.mime_type);
        const url = URL.createObjectURL(blob);
        try {
            const element = new Image();
            await new Promise<void>((resolve, reject) => {
                element.onload = () => resolve();
                element.onerror = () => reject(new Error('Nie udało się odczytać obrazu.'));
                element.src = url;
            });

            const canvas = document.createElement('canvas');
            canvas.width = 120;
            canvas.height = 160;
            const context = canvas.getContext('2d');
            if (!context || !element.naturalWidth || !element.naturalHeight) {
                return '#FFFFFF';
            }

            const sourceRatio = element.naturalWidth / element.naturalHeight;
            const targetRatio = 3 / 4;
            let sourceWidth = element.naturalWidth;
            let sourceHeight = element.naturalHeight;
            let sourceX = 0;
            let sourceY = 0;
            if (sourceRatio > targetRatio) {
                sourceWidth = element.naturalHeight * targetRatio;
                sourceX = (element.naturalWidth - sourceWidth) / 2;
            } else {
                sourceHeight = element.naturalWidth / targetRatio;
                sourceY = (element.naturalHeight - sourceHeight) / 2;
            }
            context.drawImage(
                element,
                sourceX,
                sourceY,
                sourceWidth,
                sourceHeight,
                0,
                0,
                canvas.width,
                canvas.height
            );
            const pixels = context.getImageData(0, 0, canvas.width, Math.ceil(canvas.height * 0.4)).data;
            let luminanceSum = 0;
            let samples = 0;
            for (let index = 0; index < pixels.length; index += 4) {
                const alpha = pixels[index + 3] / 255;
                const red = relativeChannel(pixels[index]) * alpha + (1 - alpha);
                const green = relativeChannel(pixels[index + 1]) * alpha + (1 - alpha);
                const blue = relativeChannel(pixels[index + 2]) * alpha + (1 - alpha);
                luminanceSum += 0.2126 * red + 0.7152 * green + 0.0722 * blue;
                samples++;
            }
            if (!samples) return '#FFFFFF';

            const luminance = luminanceSum / samples;
            const blackContrast = (luminance + 0.05) / 0.05;
            const whiteContrast = 1.05 / (luminance + 0.05);
            if (blackContrast >= 4.5 && blackContrast >= whiteContrast) return '#000000';
            if (whiteContrast >= 4.5) return '#FFFFFF';
            return blackContrast >= whiteContrast ? '#000000' : '#FFFFFF';
        } finally {
            URL.revokeObjectURL(url);
        }
    } catch {
        return '#FFFFFF';
    }
}

function base64ToBlob(data: string, mimeType: string): Blob {
    const binary = atob(data);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new Blob([bytes], { type: mimeType });
}

function relativeChannel(channel: number): number {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

@Component({
    selector: 'pych-admin-cookbook-ai-cover-dialog',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule, MatProgressSpinnerModule],
    templateUrl: './admin-cookbook-ai-cover-dialog.component.html',
    styleUrl: './admin-cookbook-ai-cover-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookAiCoverDialogComponent implements OnInit, OnDestroy {
    private readonly api = inject(AdminApiService);
    private readonly dialogRef = inject(MatDialogRef<AdminCookbookAiCoverDialogComponent>);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    readonly data = inject<AdminCookbookAiCoverDialogData>(MAT_DIALOG_DATA);

    readonly image = signal<AdminCookbookAiCoverImageDto | null>(null);
    readonly previewUrl = signal<string | null>(null);
    readonly titleColor = signal<'#000000' | '#FFFFFF'>('#FFFFFF');
    readonly isGenerating = signal(false);
    readonly isSaving = signal(false);
    readonly error = signal<string | null>(null);
    private requestVersion = 0;

    ngOnInit(): void {
        this.generate();
    }

    ngOnDestroy(): void {
        this.releasePreviewUrl();
    }

    generate(): void {
        if (this.isGenerating() || this.isSaving()) return;
        const version = ++this.requestVersion;
        this.isGenerating.set(true);
        this.error.set(null);
        this.image.set(null);
        this.releasePreviewUrl();
        this.api.generateAiCookbookCover(this.data.cookbookId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: async (response) => {
                    if (version !== this.requestVersion) return;
                    const image = response.data.image;
                    const color = await chooseTitleColorFromImage(image);
                    if (version !== this.requestVersion) return;
                    this.image.set(image);
                    this.titleColor.set(color);
                    this.previewUrl.set(URL.createObjectURL(base64ToBlob(image.data_base64, image.mime_type)));
                    this.isGenerating.set(false);
                },
                error: (error: Error & { status?: number }) => {
                    if (version !== this.requestVersion) return;
                    this.isGenerating.set(false);
                    if (error.status === 401) {
                        this.router.navigate(['/login'], {
                            queryParams: { returnUrl: `/admin/cookbooks/${this.data.cookbookId}` },
                        });
                        return;
                    }
                    if (error.status === 403) {
                        this.router.navigate(['/forbidden']);
                        return;
                    }
                    this.error.set(error.status === 404
                        ? 'Nie znaleziono książki.'
                        : 'Nie udało się wygenerować okładki.');
                },
            });
    }

    save(): void {
        const image = this.image();
        if (!image || this.isGenerating() || this.isSaving()) return;
        this.isSaving.set(true);
        this.error.set(null);
        this.api.saveAiCookbookCover(this.data.cookbookId, {
            image,
            title_color: this.titleColor(),
        }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (response) => {
                this.isSaving.set(false);
                this.dialogRef.close({ cookbook: response.data });
            },
            error: (error: Error & { status?: number }) => {
                this.isSaving.set(false);
                if (error.status === 401) {
                    this.router.navigate(['/login'], {
                        queryParams: { returnUrl: `/admin/cookbooks/${this.data.cookbookId}` },
                    });
                    return;
                }
                if (error.status === 403) {
                    this.router.navigate(['/forbidden']);
                    return;
                }
                this.error.set(error.status === 404
                    ? 'Nie znaleziono książki.'
                    : 'Nie udało się zapisać okładki.');
            },
        });
    }

    close(): void {
        this.releasePreviewUrl();
        this.dialogRef.close();
    }

    private releasePreviewUrl(): void {
        const url = this.previewUrl();
        if (url) URL.revokeObjectURL(url);
        this.previewUrl.set(null);
    }
}
