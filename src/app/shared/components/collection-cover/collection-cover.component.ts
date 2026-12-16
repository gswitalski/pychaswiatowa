import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { CollectionListItemDto } from '../../../../../shared/contracts/types';
import { SupabaseService } from '../../../core/services/supabase.service';
import { RecipeImageAiLabelComponent } from '../recipe-image-ai-label/recipe-image-ai-label.component';

@Component({
    selector: 'pych-collection-cover',
    standalone: true,
    templateUrl: './collection-cover.component.html',
    styleUrl: './collection-cover.component.scss',
    imports: [RecipeImageAiLabelComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionCoverComponent {
    private readonly supabase = inject(SupabaseService);
    readonly collection = input.required<CollectionListItemDto>();
    readonly failed = signal(false);

    get coverUrl(): string | null {
        const cover = this.collection().cover;
        if (!cover || this.failed()) {
            return null;
        }

        if (cover.image_path.startsWith('http://') || cover.image_path.startsWith('https://')) {
            return cover.image_path;
        }

        return this.supabase.storage.from('recipe-images').getPublicUrl(cover.image_path).data.publicUrl;
    }

    onImageError(): void {
        this.failed.set(true);
    }

    getCanvasPaletteIndex(name: string): number {
        let hash = 0;
        for (const character of name) {
            hash = (hash * 31 + character.charCodeAt(0)) | 0;
        }
        return Math.abs(hash) % 6;
    }
}
