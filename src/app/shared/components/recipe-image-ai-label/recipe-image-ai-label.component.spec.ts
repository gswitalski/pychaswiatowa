import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RecipeImageAiLabelComponent } from './recipe-image-ai-label.component';

describe('RecipeImageAiLabelComponent', () => {
    let fixture: ComponentFixture<RecipeImageAiLabelComponent>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(RecipeImageAiLabelComponent);
    });

    it.each([
        ['significant_modification', 'Zdjęcie zmodyfikowane z wykorzystaniem AI'],
        ['full_visualization', 'Wizualizacja potrawy wygenerowana przez AI'],
    ] as const)('pokazuje tekst dla %s', (origin, text) => {
        fixture.componentRef.setInput('origin', origin);
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain(text);
        expect(fixture.nativeElement.querySelector('img')?.getAttribute('aria-hidden')).toBe('true');
    });

    it.each([null, 'photography', 'unknown'] as const)('nie pokazuje etykiety dla %s', (origin) => {
        fixture.componentRef.setInput('origin', origin);
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('.recipe-image-ai-label')).toBeNull();
    });
});
