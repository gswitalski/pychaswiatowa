import 'zone.js';
import 'zone.js/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
    BROWSER_TAB_HOSTNAME,
    BROWSER_TAB_STAGING,
    BrowserTabTitleService,
    BRAND_TITLE,
} from './browser-tab-title.service';
import { isLocalBrowserHost, resolveBrowserTabTitlePrefix } from './browser-tab-title-prefix';

describe('BrowserTabTitleService', () => {
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    function setup(options?: { hostname?: string; staging?: boolean }) {
        TestBed.resetTestingModule();
        const events = new Subject<NavigationEnd>();
        const setTitle = vi.fn();
        TestBed.configureTestingModule({
            providers: [
                { provide: Title, useValue: { setTitle } },
                { provide: Router, useValue: { events } },
                { provide: BROWSER_TAB_HOSTNAME, useValue: options?.hostname ?? 'localhost' },
                { provide: BROWSER_TAB_STAGING, useValue: options?.staging === true },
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

        expect(setTitle).toHaveBeenLastCalledWith(`L - ${BRAND_TITLE}`);
        expect(setTitle).toHaveBeenCalledWith('L - Żurek');
    });

    it('resetuje tytuł po opuszczeniu szczegółu, ale nie przy zmianie query', () => {
        const { events, setTitle, service } = setup();

        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(1, '/recipes/1-zurek', '/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/recipes/1-zurek?variant=2', '/recipes/1-zurek?variant=2'));
        expect(setTitle).toHaveBeenLastCalledWith('L - Żurek');

        events.next(new NavigationEnd(3, '/recipes', '/recipes'));
        expect(setTitle).toHaveBeenLastCalledWith(`L - ${BRAND_TITLE}`);
    });

    it('resetuje tytuł przy przejściu do innego szczegółu', () => {
        const { events, setTitle, service } = setup();

        events.next(new NavigationEnd(1, '/explore/recipes/1-zurek', '/explore/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/explore/recipes/2-barszcz', '/explore/recipes/2-barszcz'));

        expect(setTitle).toHaveBeenLastCalledWith(`L - ${BRAND_TITLE}`);
    });

    it('zachowuje nazwę przepisu przy przejściu ze szczegółu na cooking i resetuje poza przepisem', () => {
        const { events, setTitle, service } = setup();

        events.next(new NavigationEnd(1, '/recipes/1-zurek', '/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/recipes/1-zurek/cooking', '/recipes/1-zurek/cooking'));
        expect(setTitle).toHaveBeenLastCalledWith('L - Żurek');

        events.next(new NavigationEnd(3, '/recipes/1-zurek', '/recipes/1-zurek'));
        expect(setTitle).toHaveBeenLastCalledWith('L - Żurek');

        events.next(new NavigationEnd(4, '/recipes/1-zurek/cooking', '/recipes/1-zurek/cooking'));
        events.next(new NavigationEnd(5, '/recipes', '/recipes'));
        expect(setTitle).toHaveBeenLastCalledWith(`L - ${BRAND_TITLE}`);
    });

    it('GWT 1: lokalny host ustawia markę z przedrostkiem L', () => {
        const { setTitle } = setup({ hostname: 'localhost' });

        expect(setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
    });

    it('GWT 2: lokalna nazwa dania i tytuł książki dostają przedrostek L', () => {
        const { setTitle, service } = setup({ hostname: '127.0.0.1' });

        service.setRecipeTitle('Żurek');
        expect(setTitle).toHaveBeenLastCalledWith('L - Żurek');

        service.setRecipeTitle('Smaki lata');
        expect(setTitle).toHaveBeenLastCalledWith('L - Smaki lata');
        expect(BRAND_TITLE).toBe('PychaŚwiatowa');
    });

    it('GWT 3: prywatne IP dostaje L, host produkcyjny bez flagi zostaje bez przedrostka', () => {
        expect(setup({ hostname: '192.168.1.10' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: '10.0.0.2' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: '172.16.0.1' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: 'pychaswiatowa.pl', staging: false }).setTitle)
            .toHaveBeenCalledWith('PychaŚwiatowa');
        expect(setup({ hostname: 'localhost', staging: false }).setTitle)
            .toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: 'localhost' }).setTitle)
            .toHaveBeenCalledWith('L - PychaŚwiatowa');
    });

    it('GWT 4: publiczny host i staging ustawiają przedrostek S', () => {
        const { setTitle, service } = setup({ hostname: 'pychaswiatowa.web.app', staging: true });

        expect(setTitle).toHaveBeenCalledWith('S - PychaŚwiatowa');

        service.setRecipeTitle('Żurek');
        expect(setTitle).toHaveBeenLastCalledWith('S - Żurek');

        service.setRecipeTitle('Smaki lata');
        expect(setTitle).toHaveBeenLastCalledWith('S - Smaki lata');
    });

    it('GWT 5: produkcyjne hosty bez flagi zostawiają dotychczasowy tytuł', () => {
        expect(setup({ hostname: 'pychaswiatowa.pl', staging: false }).setTitle)
            .toHaveBeenCalledWith(BRAND_TITLE);
        expect(setup({ hostname: 'pychaswiatowa.web.app', staging: false }).setTitle)
            .toHaveBeenCalledWith(BRAND_TITLE);

        const production = setup({ hostname: 'pychaswiatowa.pl', staging: false });
        production.service.setRecipeTitle('Żurek');
        expect(production.setTitle).toHaveBeenLastCalledWith('Żurek');
    });

    it('GWT 6: serwis nie zmienia index.html i po utworzeniu ustawia tytuł z przedrostkiem', () => {
        const indexHtml = readFileSync(resolve(process.cwd(), 'src/index.html'), 'utf8');
        expect(indexHtml).toContain('<title>PychaŚwiatowa</title>');

        expect(setup({ hostname: 'localhost' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: 'staging.example', staging: true }).setTitle)
            .toHaveBeenCalledWith('S - PychaŚwiatowa');
        expect(setup({ hostname: 'pychaswiatowa.pl', staging: false }).setTitle)
            .toHaveBeenCalledWith('PychaŚwiatowa');
    });

    it('GWT 7: pusta nazwa wraca do marki z jednym przedrostkiem, także po kolejnej zmianie', () => {
        const { events, setTitle, service } = setup({ hostname: 'localhost' });

        service.setRecipeTitle('   ');
        expect(setTitle).toHaveBeenLastCalledWith('L - PychaŚwiatowa');

        service.setRecipeTitle('Żurek');
        expect(setTitle).toHaveBeenLastCalledWith('L - Żurek');
        expect(setTitle.mock.calls.at(-1)?.[0]).not.toMatch(/L - L - /);

        events.next(new NavigationEnd(1, '/recipes/1-zurek', '/recipes/1-zurek'));
        service.setRecipeTitle('Żurek');
        events.next(new NavigationEnd(2, '/recipes/1-zurek/cooking', '/recipes/1-zurek/cooking'));
        expect(setTitle).toHaveBeenLastCalledWith('L - Żurek');
        expect(setTitle.mock.calls.at(-1)?.[0]).toBe('L - Żurek');
    });

    it('GWT 8: serwis nie czyta roli i nie zmienia manifestu ani meta', () => {
        const { setTitle } = setup({ hostname: 'localhost' });
        const manifest = readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8');
        const indexHtml = readFileSync(resolve(process.cwd(), 'src/index.html'), 'utf8');

        expect(setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(manifest).toContain('"name": "Pychaswiatowa"');
        expect(manifest).toContain('"short_name": "Pychaswiatowa"');
        expect(indexHtml).toContain('<title>PychaŚwiatowa</title>');
        expect(BrowserTabTitleService.prototype.setBrandTitle.length).toBe(0);
        expect(BrowserTabTitleService.prototype.setRecipeTitle.length).toBe(1);
    });

    it('traktuje 127.0.0.1 i [::1] jako host lokalny', () => {
        expect(setup({ hostname: '127.0.0.1' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: '[::1]' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
        expect(setup({ hostname: '::1' }).setTitle).toHaveBeenCalledWith('L - PychaŚwiatowa');
    });

    it('tunel localhost przy staging nadal dostaje L', () => {
        expect(setup({ hostname: 'localhost', staging: true }).setTitle)
            .toHaveBeenCalledWith('L - PychaŚwiatowa');
    });

    it('host spoza listy bez flagi zostaje bez przedrostka', () => {
        expect(setup({ hostname: 'example.com', staging: false }).setTitle)
            .toHaveBeenCalledWith('PychaŚwiatowa');
        expect(setup({ hostname: 'kitchen.local', staging: false }).setTitle)
            .toHaveBeenCalledWith('PychaŚwiatowa');
        expect(setup({ hostname: '169.254.1.1', staging: false }).setTitle)
            .toHaveBeenCalledWith('PychaŚwiatowa');
    });
});

describe('browser tab title prefix', () => {
    it('rozpoznaje tylko hosty z listy lokalnej', () => {
        expect(isLocalBrowserHost('localhost')).toBe(true);
        expect(isLocalBrowserHost('127.0.0.1')).toBe(true);
        expect(isLocalBrowserHost('::1')).toBe(true);
        expect(isLocalBrowserHost('[::1]')).toBe(true);
        expect(isLocalBrowserHost('10.0.0.2')).toBe(true);
        expect(isLocalBrowserHost('172.16.0.1')).toBe(true);
        expect(isLocalBrowserHost('172.31.255.255')).toBe(true);
        expect(isLocalBrowserHost('192.168.1.10')).toBe(true);

        expect(isLocalBrowserHost('pychaswiatowa.pl')).toBe(false);
        expect(isLocalBrowserHost('kitchen.local')).toBe(false);
        expect(isLocalBrowserHost('169.254.1.1')).toBe(false);
        expect(isLocalBrowserHost('172.15.0.1')).toBe(false);
        expect(isLocalBrowserHost('172.32.0.1')).toBe(false);
        expect(isLocalBrowserHost('fd12:3456:789a::1')).toBe(false);
        expect(isLocalBrowserHost('')).toBe(false);
    });

    it('stawia lokalny host przed flagą staging', () => {
        expect(resolveBrowserTabTitlePrefix('localhost', true)).toBe('L - ');
        expect(resolveBrowserTabTitlePrefix('pychaswiatowa.web.app', true)).toBe('S - ');
        expect(resolveBrowserTabTitlePrefix('pychaswiatowa.pl', false)).toBe('');
    });
});
