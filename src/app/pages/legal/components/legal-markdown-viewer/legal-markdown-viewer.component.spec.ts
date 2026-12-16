import '@angular/compiler';
import 'zone.js';
import 'zone.js/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LegalMarkdownViewerComponent } from './legal-markdown-viewer.component';
import { AuthService } from '../../../../core/services/auth.service';
import { LoginDialogComponent } from '../../../../shared/components/login-dialog/login-dialog.component';

describe('LegalMarkdownViewerComponent', () => {
    const dialogOpen = vi.fn();
    const navigateByUrl = vi.fn();
    const isAuthenticated = signal(false);
    let httpTesting: HttpTestingController;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting(),
        );
    });

    beforeEach(() => {
        isAuthenticated.set(false);
        dialogOpen.mockReset();
        navigateByUrl.mockReset();

        TestBed.configureTestingModule({
            imports: [LegalMarkdownViewerComponent, NoopAnimationsModule],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: MatDialog,
                    useValue: { open: dialogOpen },
                },
                {
                    provide: Router,
                    useValue: { navigateByUrl },
                },
                {
                    provide: AuthService,
                    useValue: { isAuthenticated },
                },
            ],
        });

        httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpTesting.verify();
    });

    function createClickEvent(anchor: HTMLAnchorElement): MouseEvent {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        vi.spyOn(event, 'preventDefault');
        Object.defineProperty(event, 'target', { value: anchor, configurable: true });
        return event;
    }

    async function setupFixture(
        assetPath = '/assets/legal/subscription-terms.md',
        content = '# Test',
    ): Promise<ComponentFixture<LegalMarkdownViewerComponent>> {
        const fixture = TestBed.createComponent(LegalMarkdownViewerComponent);
        fixture.componentRef.setInput('assetPath', assetPath);
        fixture.detectChanges();
        const request = httpTesting.expectOne(assetPath);
        request.flush(content);
        await fixture.whenStable();
        return fixture;
    }

    it('ładuje regulamin serwisu z pięcioma tematami i zachowuje daty oraz istniejące ograniczenia', async () => {
        const terms = `# Regulamin

> **Data publikacji:** 28.02.2026
> **Ostatnia aktualizacja:** 16.12.2026

Wizualizacja jest obrazem wygenerowanym przez AI i nie jest fotografią ugotowanej potrawy.
Wariant AI może zawierać błędy.
Przy alergii i diecie sprawdź pełny skład.
Urządzenia opisane w przepisie są sprzętem kuchennym i wymagają instrukcji producenta.
Przepisy i warianty nie zastępują porady lekarza ani dietetyka.
Wyniki generowane przez AI mogą zawierać błędy i wymagają weryfikacji.
Funkcje AI podlegają limitom ilościowym.
Usługodawca nie ponosi odpowiedzialności za reakcje alergiczne i skutki zdrowotne.`;

        const fixture = await setupFixture('/assets/legal/terms.md', terms);

        expect(fixture.componentInstance.content()).toContain('28.02.2026');
        expect(fixture.componentInstance.content()).toContain('16.12.2026');
        expect(fixture.componentInstance.content()).toContain('Wizualizacja');
        expect(fixture.componentInstance.content()).toContain('Wariant AI');
        expect(fixture.componentInstance.content()).toContain('alergii i diecie');
        expect(fixture.componentInstance.content()).toContain('instrukcji producenta');
        expect(fixture.componentInstance.content()).toContain('porady lekarza ani dietetyka');
        expect(fixture.componentInstance.content()).toContain('limitom ilościowym');
        expect(fixture.componentInstance.content()).toContain('reakcje alergiczne');
    });

    it('nie dodaje tematów PS-158 do regulaminu subskrypcji', async () => {
        const subscription = `# Regulamin subskrypcji

Treść dotycząca płatności i odnowień.`;
        const fixture = await setupFixture('/assets/legal/subscription-terms.md', subscription);
        const content = fixture.componentInstance.content();

        expect(content).not.toContain('Wizualizacja');
        expect(content).not.toContain('Wariant AI');
        expect(content).not.toContain('alergii i diecie');
        expect(content).not.toContain('instrukcji producenta');
        expect(content).not.toContain('porady lekarza ani dietetyka');
    });

    it('otwiera dialog logowania po kliknięciu /settings jako gość', async () => {
        const fixture = await setupFixture();
        const anchor = document.createElement('a');
        anchor.setAttribute('href', '/settings');
        const event = createClickEvent(anchor);

        fixture.componentInstance.handleContentClick(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(dialogOpen).toHaveBeenCalledWith(LoginDialogComponent, {
            data: { nextUrl: '/settings' },
            width: '480px',
            maxWidth: 'calc(100vw - 32px)',
            panelClass: 'mobile-fullscreen-dialog',
        });
        expect(navigateByUrl).not.toHaveBeenCalled();
    });

    it('nawiguje SPA po kliknięciu /settings jako zalogowany użytkownik', async () => {
        isAuthenticated.set(true);
        const fixture = await setupFixture();
        const anchor = document.createElement('a');
        anchor.setAttribute('href', '/settings');
        const event = createClickEvent(anchor);

        fixture.componentInstance.handleContentClick(event);

        expect(navigateByUrl).toHaveBeenCalledWith('/settings');
        expect(dialogOpen).not.toHaveBeenCalled();
    });

    it('nie renderuje etykiety wizualizacji ani mechanizmu publikacji etykiet', async () => {
        const fixture = await setupFixture('/assets/legal/terms.md', '# Regulamin serwisu');

        expect(fixture.nativeElement.textContent).not.toContain('Etykieta wizualizacji');
        expect(fixture.nativeElement.querySelector('[data-label-publication]')).toBeNull();
    });
});