import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
    AdminCookbookDetailsDto,
    GenerateAdminCookbookTextResponseDto,
    UpdateAdminCookbookTextsCommand,
} from '../../../../../shared/contracts/types';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { Router } from '@angular/router';

export interface AdminCookbookAiTextDialogData {
    cookbookId: number;
    title: string;
    subtitle: string;
    description: string;
}

export interface AdminCookbookAiTextDialogResult {
    cookbook: AdminCookbookDetailsDto;
}

const SUBTITLE_LIMIT = 150;
const DESCRIPTION_LIMIT = 500;

@Component({
    selector: 'pych-admin-cookbook-ai-text-dialog',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule, MatProgressSpinnerModule],
    templateUrl: './admin-cookbook-ai-text-dialog.component.html',
    styleUrl: './admin-cookbook-ai-text-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookAiTextDialogComponent implements OnInit {
    private readonly api = inject(AdminApiService);
    private readonly dialogRef = inject(MatDialogRef<AdminCookbookAiTextDialogComponent>);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    readonly data = inject<AdminCookbookAiTextDialogData>(MAT_DIALOG_DATA);

    readonly subtitle = signal('');
    readonly description = signal('');
    readonly isGenerating = signal(false);
    readonly isSaving = signal(false);
    readonly hasGenerated = signal(false);
    readonly saveConflict = signal(false);
    readonly error = signal<string | null>(null);
    private requestVersion = 0;

    readonly subtitleCount = () => this.codePointLength(this.subtitle());
    readonly descriptionCount = () => this.codePointLength(this.description());

    ngOnInit(): void {
        this.generate();
    }

    generate(): void {
        if (this.isGenerating() || this.isSaving()) return;
        const version = ++this.requestVersion;
        this.isGenerating.set(true);
        this.hasGenerated.set(false);
        this.error.set(null);
        this.api.generateCookbookAiText(this.data.cookbookId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response: GenerateAdminCookbookTextResponseDto) => {
                    if (version !== this.requestVersion) return;
                    this.subtitle.set(response.data.subtitle);
                    this.description.set(response.data.description);
                    this.hasGenerated.set(true);
                    this.isGenerating.set(false);
                },
                error: (error: Error & { status?: number }) => {
                    if (version !== this.requestVersion) return;
                    this.isGenerating.set(false);
                    this.error.set(this.errorMessage(error, 'generowania'));
                },
            });
    }

    updateSubtitle(event: Event): void {
        this.subtitle.set((event.target as HTMLInputElement).value);
    }

    updateDescription(event: Event): void {
        this.description.set((event.target as HTMLTextAreaElement).value);
    }

    canSave(): boolean {
        return this.hasGenerated()
            && !this.isGenerating()
            && !this.isSaving()
            && !this.saveConflict()
            && this.subtitleCount() <= SUBTITLE_LIMIT
            && this.descriptionCount() <= DESCRIPTION_LIMIT;
    }

    save(): void {
        if (!this.canSave()) return;
        const command: UpdateAdminCookbookTextsCommand = {
            subtitle: this.subtitle(),
            description: this.description(),
            expected_subtitle: this.data.subtitle,
            expected_description: this.data.description,
        };
        const version = ++this.requestVersion;
        this.isSaving.set(true);
        this.error.set(null);
        this.dialogRef.disableClose = true;
        this.api.saveCookbookAiText(this.data.cookbookId, command)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (version !== this.requestVersion) return;
                    this.isSaving.set(false);
                    this.dialogRef.close({ cookbook: response.data });
                },
                error: (error: Error & { status?: number }) => {
                    if (version !== this.requestVersion) return;
                    this.isSaving.set(false);
                    this.dialogRef.disableClose = false;
                    this.saveConflict.set(error.status === 409);
                    this.error.set(this.errorMessage(error, 'zapisu'));
                },
            });
    }

    close(): void {
        if (this.isSaving()) return;
        this.requestVersion++;
        this.dialogRef.close();
    }

    private errorMessage(error: Error & { status?: number }, operation: 'generowania' | 'zapisu'): string {
        if (error.status === 401) {
            void this.router.navigate(['/login'], {
                queryParams: { returnUrl: `/admin/cookbooks/${this.data.cookbookId}` },
            });
            return 'Sesja wygasła.';
        }
        if (error.status === 403) {
            void this.router.navigate(['/forbidden']);
            return 'Brak uprawnień.';
        }
        if (error.status === 404) return 'Nie znaleziono książki.';
        if (error.status === 409) {
            return 'Książka została zmieniona wcześniej. Skopiuj poprawki, zamknij podgląd i odśwież książkę.';
        }
        if (error.status === 422) return 'Nie można wygenerować tekstu, ponieważ książka nie ma publicznych, nieusuniętych przepisów.';
        return `Nie udało się ${operation} podtytułu i opisu.`;
    }

    private codePointLength(value: string): number {
        return Array.from(value).length;
    }
}
