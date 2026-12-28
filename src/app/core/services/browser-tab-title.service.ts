import { Injectable, InjectionToken, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../../environments/environment';
import { resolveBrowserTabTitlePrefix } from './browser-tab-title-prefix';

export const BRAND_TITLE = 'PychaŚwiatowa';

export const BROWSER_TAB_HOSTNAME = new InjectionToken<string>('BROWSER_TAB_HOSTNAME', {
    providedIn: 'root',
    factory: () => globalThis.location?.hostname ?? '',
});

export const BROWSER_TAB_STAGING = new InjectionToken<boolean>('BROWSER_TAB_STAGING', {
    providedIn: 'root',
    factory: () => (environment as { staging?: boolean }).staging === true,
});

@Injectable({ providedIn: 'root' })
export class BrowserTabTitleService {
    private readonly title = inject(Title);
    private readonly router = inject(Router);
    private readonly hostname = inject(BROWSER_TAB_HOSTNAME);
    private readonly staging = inject(BROWSER_TAB_STAGING);
    private readonly prefix = resolveBrowserTabTitlePrefix(this.hostname, this.staging);
    private lastRecipePath: string | null = null;

    constructor() {
        this.setTitle(BRAND_TITLE);
        this.router.events
            .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
            .subscribe((event) => this.handleNavigation(event.urlAfterRedirects));
    }

    setBrandTitle(): void {
        this.setTitle(BRAND_TITLE);
    }

    setRecipeTitle(name: string | null | undefined): void {
        const trimmedName = name?.trim();
        this.setTitle(trimmedName || BRAND_TITLE);
    }

    private setTitle(baseTitle: string): void {
        this.title.setTitle(`${this.prefix}${baseTitle}`);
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
