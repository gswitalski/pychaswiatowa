import '@angular/compiler';
import 'zone.js';
import 'zone.js/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { LegalPageComponent } from './legal-page.component';
import { LegalMarkdownViewerComponent } from './components/legal-markdown-viewer/legal-markdown-viewer.component';

describe('LegalPageComponent', () => {
    const route = {
        snapshot: {
            data: { page: 'terms', title: 'Regulamin Serwisu' },
            paramMap: convertToParamMap({}),
        },
        data: new Subject<{ page: string; title: string }>(),
    };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting(),
        );
    });

    beforeEach(() => {
        route.snapshot.data = { page: 'terms', title: 'Regulamin Serwisu' };
        route.data = new Subject<{ page: string; title: string }>();
        TestBed.configureTestingModule({
            imports: [LegalPageComponent, NoopAnimationsModule],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: route,
                },
            ],
        });
    });

    it.each([
        ['terms', '/assets/legal/terms.md'],
        ['subscription', '/assets/legal/subscription-terms.md'],
    ])('mapuje stronę %s na właściwy asset bez tworzenia nowej strony', (page, assetPath) => {
        const fixture = TestBed.createComponent(LegalPageComponent);
        route.snapshot.data = { page, title: page };
        route.data.next({ page, title: page });
        fixture.detectChanges();

        const viewer = fixture.debugElement.query(
            By.directive(LegalMarkdownViewerComponent),
        ).componentInstance as LegalMarkdownViewerComponent;

        expect(viewer.assetPath()).toBe(assetPath);
        expect(fixture.nativeElement.textContent).not.toContain('Jak tworzymy treści');
    });
});
