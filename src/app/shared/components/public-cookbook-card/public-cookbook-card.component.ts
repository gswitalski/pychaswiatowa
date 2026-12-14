import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { SupabaseService } from '../../../core/services/supabase.service';

export interface PublicCookbookCardInput {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string | null;
}

@Component({
    selector: 'pych-public-cookbook-card',
    standalone: true,
    imports: [MatIconModule, RouterLink],
    templateUrl: './public-cookbook-card.component.html',
    styleUrl: './public-cookbook-card.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicCookbookCardComponent {
    private readonly supabase = inject(SupabaseService);

    readonly cookbook = input.required<PublicCookbookCardInput>();
    readonly imageFailed = signal(false);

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

    public onImageError(): void {
        this.imageFailed.set(true);
    }
}
