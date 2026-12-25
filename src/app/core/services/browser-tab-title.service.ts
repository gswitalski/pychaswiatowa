import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

export const BRAND_TITLE = 'PychaŚwiatowa';

@Injectable({ providedIn: 'root' })
export class BrowserTabTitleService {
    private readonly title = inject(Title);
    private readonly router = inject(Router);
    private lastRecipePath: string | null = null;

    constructor() {
        this.title.setTitle(BRAND_TITLE);
        this.router.events
            .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
            .subscribe((event) => this.handleNavigation(event.urlAfterRedirects));
    }

    setBrandTitle(): void {
        this.title.setTitle(BRAND_TITLE);
    }

    setRecipeTitle(name: string | null | undefined): void {
        const trimmedName = name?.trim();
        this.title.setTitle(trimmedName || BRAND_TITLE);
    }

    private handleNavigation(url: string): void {
        const path = url.split('?')[0].split('#')[0];
        const recipePath = this.toRecipeTitlePath(path);

        if (!recipePath) {
            this.lastRecipePath = null;
            this.setBrandTitle();
            return;
        }

        if (this.lastRecipePath !== recipePath) {
            this.setBrandTitle();
        }
        this.lastRecipePath = recipePath;
    }

    private toRecipeTitlePath(path: string): string | null {
        const cookingMatch = path.match(
            /^(\/(?:recipes|explore\/recipes)\/\d+(?:-[^/]+)?)\/cooking$/,
        );
        if (cookingMatch) {
            return cookingMatch[1];
        }
        if (this.isCanonicalRecipeDetail(path)) {
            return path;
        }
        return null;
    }

    private isCanonicalRecipeDetail(path: string): boolean {
        return /^\/(?:recipes|explore\/recipes)\/\d+-[^/]+$/.test(path);
    }
}
