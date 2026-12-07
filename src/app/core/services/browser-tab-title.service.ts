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
        const isRecipeDetail = this.isCanonicalRecipeDetail(path);

        if (!isRecipeDetail) {
            this.lastRecipePath = null;
            this.setBrandTitle();
            return;
        }

        if (this.lastRecipePath !== path) {
            this.setBrandTitle();
        }
        this.lastRecipePath = path;
    }

    private isCanonicalRecipeDetail(path: string): boolean {
        return /^\/(?:recipes|explore\/recipes)\/\d+-[^/]+$/.test(path);
    }
}
