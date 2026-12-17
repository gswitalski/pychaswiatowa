import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    signal,
    effect,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { RecipeImageOrigin } from '../../../../../shared/contracts/types';
import { SupabaseService } from '../../../core/services/supabase.service';
import { RecipeImageAiLabelComponent, recipeImageAiLabelText } from '../recipe-image-ai-label/recipe-image-ai-label.component';

export interface PublicCookbookCardInput {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string | null;
    cover_image_origin: RecipeImageOrigin | null;
}

@Component({
    selector: 'pych-public-cookbook-card',
    standalone: true,
    imports: [MatIconModule, MatTooltipModule, RecipeImageAiLabelComponent, RouterLink],
    templateUrl: './public-cookbook-card.component.html',
    styleUrl: './public-cookbook-card.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicCookbookCardComponent {
    private readonly supabase = inject(SupabaseService);

    readonly cookbook = input.required<PublicCookbookCardInput>();
    readonly imageFailed = signal(false);

    constructor() {
        effect(() => {
            this.cookbook();
            this.imageFailed.set(false);
        });
    }

    readonly imageUrl = computed(() => {
        const path = this.cookbook().cover_image_path?.trim() ?? '';
        if (!path) {
            return null;
        }
        if (/^https?:\/\//i.test(path)) {
            return path;
        }
        return this.supabase.storage.from('recipe-images').getPublicUrl(path).data.publicUrl;
    });

    readonly titleColor = computed(() => {
        const color = this.cookbook().title_color?.trim() ?? '';
        return /^#[0-9a-f]{3,8}$/i.test(color) ? color : null;
    });
    readonly imageAiLabel = computed(() =>
        recipeImageAiLabelText(this.cookbook().cover_image_origin)
    );
    readonly accessibleLabel = computed(() => {
        const label = this.imageUrl() && !this.imageFailed() ? this.imageAiLabel() : null;
        return label ? `${this.cookbook().title}. ${label}` : this.cookbook().title;
    });

    public onImageError(): void {
        this.imageFailed.set(true);
    }
}
