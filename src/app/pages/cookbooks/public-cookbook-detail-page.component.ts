import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { catchError, of, take } from 'rxjs';
import {
    PublicCookbookDetailDto,
    PublicCookbookRecipeDto,
} from '../../../../shared/contracts/types';
import { BrowserTabTitleService } from '../../core/services/browser-tab-title.service';
import { PublicCookbookService } from '../../core/services/public-cookbook.service';
import { SupabaseService } from '../../core/services/supabase.service';
import {
    RecipeCardComponent,
    RecipeCardData,
} from '../../shared/components/recipe-card/recipe-card';
import {
    RecipeImageAiLabelComponent,
    recipeImageAiLabelText,
} from '../../shared/components/recipe-image-ai-label/recipe-image-ai-label.component';
import { SlugService } from '../../shared/services/slug.service';

@Component({
    selector: 'pych-public-cookbook-detail-page',
    standalone: true,
    imports: [
        MatButtonModule,
        MatIconModule,
        MatTooltipModule,
        RecipeCardComponent,
        RecipeImageAiLabelComponent,
    ],
    templateUrl: './public-cookbook-detail-page.component.html',
    styleUrl: './public-cookbook-detail-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicCookbookDetailPageComponent implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly service = inject(PublicCookbookService);
    private readonly titleService = inject(BrowserTabTitleService);
    private readonly supabase = inject(SupabaseService);
    private readonly slugService = inject(SlugService);

    readonly loading = signal(true);
    readonly ready = signal(false);
    readonly notFound = signal(false);
    readonly error = signal(false);
    readonly cookbook = signal<PublicCookbookDetailDto | null>(null);
    readonly coverImageFailed = signal(false);

    readonly coverImageUrl = computed(() => {
        const path = this.cookbook()?.cover_image_path?.trim();
        if (!path) {
            return null;
        }
        if (/^https?:\/\//i.test(path)) {
            return path;
        }
        return this.supabase.storage.from('recipe-images').getPublicUrl(path).data.publicUrl;
    });
    readonly coverTitleColor = computed(() => {
        const color = this.cookbook()?.title_color?.trim() ?? '';
        return /^#[0-9a-f]{3,8}$/i.test(color) ? color : null;
    });
    readonly coverAiLabel = computed(() =>
        recipeImageAiLabelText(this.cookbook()?.cover_image_origin)
    );

    ngOnInit(): void {
        this.load();
    }

    public retry(): void {
        this.load();
    }

    public onCoverImageError(): void {
        this.coverImageFailed.set(true);
    }

    public toCardData(recipe: PublicCookbookRecipeDto): RecipeCardData {
        const hasVariants = recipe.active_variant_count > 1;
        return {
            id: recipe.id,
            name: recipe.name,
            imageUrl: recipe.image_path,
            imageOrigin: recipe.image_origin ?? null,
            categoryName: recipe.category?.name ?? null,
            slug: this.slugService.slugify(recipe.name),
            isTermorobot: recipe.is_termorobot,
            isGrill: recipe.is_grill,
            isAirFryer: recipe.is_air_fryer,
            isFavorite: recipe.is_favorite,
            variantName: recipe.variant_name,
            textOrigin: recipe.text_origin,
            activeVariantCount: recipe.active_variant_count,
            matchingVariantNames: hasVariants && recipe.variant_name ? [recipe.variant_name] : [],
        };
    }

    private load(): void {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        if (!Number.isInteger(id) || id <= 0) {
            this.setNotFound();
            return;
        }

        this.loading.set(true);
        this.ready.set(false);
        this.notFound.set(false);
        this.error.set(false);
        this.coverImageFailed.set(false);
        this.titleService.setBrandTitle();

        this.service
            .getCookbook(id)
            .pipe(
                take(1),
                catchError((apiError: { status?: number }) => {
                    if (apiError.status === 404) {
                        this.setNotFound();
                    } else {
                        this.loading.set(false);
                        this.error.set(true);
                    }
                    return of(null);
                }),
            )
            .subscribe((data) => {
                if (!data) {
                    return;
                }
                this.cookbook.set(data);
                this.loading.set(false);
                this.ready.set(true);
                this.titleService.setRecipeTitle(data.title);
            });
    }

    private setNotFound(): void {
        this.loading.set(false);
        this.ready.set(false);
        this.notFound.set(true);
        this.error.set(false);
        this.titleService.setBrandTitle();
    }
}
