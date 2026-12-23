import {
    ApplicationConfig,
    inject,
    isDevMode,
    LOCALE_ID,
    provideAppInitializer,
    provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideMarkdown } from 'ngx-markdown';

import { routes } from './app.routes';
import { PolishPaginatorIntl } from './core/services/polish-paginator-intl';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { AuthService } from './core/services/auth.service';
import { CookingProgressService } from './core/services/cooking-progress.service';

registerLocaleData(localePl);

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        // add animations
        provideAnimations(),
        provideHttpClient(),
        provideMarkdown(),
        provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled' })),
        provideServiceWorker('ngsw-worker.js', {
            enabled: !isDevMode(),
            registrationStrategy: 'registerWhenStable:30000',
        }),
        { provide: LOCALE_ID, useValue: 'pl' },
        { provide: MatPaginatorIntl, useClass: PolishPaginatorIntl },
        // Timery działają także przy otwarciu aplikacji poza trybem „Gotuj”.
        provideAppInitializer(() => { inject(CookingProgressService); }),
        // Initialize auth state at app startup
        provideAppInitializer(() => {
            const authService = inject(AuthService);
            return authService.initAuthState();
        }),
    ],
};
