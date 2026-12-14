import 'zone.js';
import 'zone.js/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../../../core/services/auth.service';
import { BottomNavigationBarComponent } from './bottom-navigation-bar.component';

describe('BottomNavigationBarComponent', () => {
    let fixture: ComponentFixture<BottomNavigationBarComponent>;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [BottomNavigationBarComponent, RouterTestingModule],
            providers: [
                {
                    provide: AuthService,
                    useValue: { isAuthenticated: () => false },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(BottomNavigationBarComponent);
        fixture.detectChanges();
    });

    it('stawia książki kucharskie zaraz po odkrywaniu', () => {
        const labels = [...fixture.nativeElement.querySelectorAll('.bottom-nav__label')]
            .map((item: Element) => item.textContent?.trim());

        expect(labels[0]).toBe('Odkrywaj');
        expect(labels[1]).toBe('Książki kucharskie');
        expect(labels).toContain('Moja Pycha');
        expect(labels).toContain('Zakupy');
    });
});
