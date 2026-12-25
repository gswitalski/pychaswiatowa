import 'zone.js';
import 'zone.js/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BrowserTabTitleService, BRAND_TITLE } from './browser-tab-title.service';

describe('BrowserTabTitleService', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    function setup() {
        const events = new Subject<NavigationEnd>();
        const setTitle = vi.fn();
        TestBed.configureTestingModule({
            providers: [
                { provide: Title, useValue: { setTitle } },
                { provide: Router, useValue: { events } },
            ],
        });
        const service = TestBed.inject(BrowserTabTitleService);
        return { events, setTitle, service };
    }

    it('ustawia markę i normalizuje nazwę przepisu', () => {
        const { setTitle, service } = setup();

        service.setRecipeTitle('  Żurek  ');
        service.setRecipeTitle('   ');
        service.setRecipeTitle(null);

        expect(setTitle).toHaveBeenLastCalledWith(BRAND_TITLE);
        expect(setTitle).toHaveBeenCalledWith('Żurek');
    });

    it('resetuje tytuł po opuszczeniu szczegółu, ale nie przy zmianie query', () => {
        const { events, setTitle, service } = setup();

        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(1, '/recipes/1-zurek', '/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/recipes/1-zurek?variant=2', '/recipes/1-zurek?variant=2'));
        expect(setTitle).toHaveBeenLastCalledWith('Żurek');

        events.next(new NavigationEnd(3, '/recipes', '/recipes'));
        expect(setTitle).toHaveBeenLastCalledWith(BRAND_TITLE);
    });

    it('resetuje tytuł przy przejściu do innego szczegółu', () => {
        const { events, setTitle, service } = setup();

        events.next(new NavigationEnd(1, '/explore/recipes/1-zurek', '/explore/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/explore/recipes/2-barszcz', '/explore/recipes/2-barszcz'));

        expect(setTitle).toHaveBeenLastCalledWith(BRAND_TITLE);
    });

    it('zachowuje nazwę przepisu przy przejściu ze szczegółu na cooking i resetuje poza przepisem', () => {
        const { events, setTitle, service } = setup();

        events.next(new NavigationEnd(1, '/recipes/1-zurek', '/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/recipes/1-zurek/cooking', '/recipes/1-zurek/cooking'));
        expect(setTitle).toHaveBeenLastCalledWith('Żurek');

        events.next(new NavigationEnd(3, '/recipes/1-zurek', '/recipes/1-zurek'));
        expect(setTitle).toHaveBeenLastCalledWith('Żurek');

        events.next(new NavigationEnd(4, '/recipes/1-zurek/cooking', '/recipes/1-zurek/cooking'));
        events.next(new NavigationEnd(5, '/recipes', '/recipes'));
        expect(setTitle).toHaveBeenLastCalledWith(BRAND_TITLE);
    });
});
