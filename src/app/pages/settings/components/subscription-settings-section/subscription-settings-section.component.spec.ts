import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import localePl from '@angular/common/locales/pl';
import { registerLocaleData } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../../core/services/auth.service';
import { BillingService } from '../../../../core/services/billing.service';
import { SubscriptionStateService } from '../../../../core/services/subscription-state.service';
import { SubscriptionSettingsSectionComponent } from './subscription-settings-section.component';

describe('SubscriptionSettingsSectionComponent', () => {
    const ensureLoaded = vi.fn().mockResolvedValue(undefined);
    const refresh = vi.fn().mockResolvedValue(null);
    const appRole = signal<'premium' | 'user'>('premium');
    const subscription = {
        snapshot: signal({
            status: 'active' as const,
            planId: 'premium_monthly' as const,
            currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
            autoRenew: true,
            trialEndsAt: null,
            paymentMethodType: 'card' as const,
            gracePeriodEnd: null,
        }),
        refreshErrorStatus: signal<number | null>(null),
        ensureLoaded,
        refresh,
    };
    const billing = {
        cancelSubscription: vi.fn(() => of(undefined)),
        resumeSubscription: vi.fn(() => of(undefined)),
        createCustomerPortal: vi.fn(() => of({ url: 'https://stripe.example/portal' })),
    };

    beforeAll(() => {
        registerLocaleData(localePl);
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        vi.clearAllMocks();
        appRole.set('premium');
        subscription.snapshot.set({
            status: 'active',
            planId: 'premium_monthly',
            currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
            autoRenew: true,
            trialEndsAt: null,
            paymentMethodType: 'card',
            gracePeriodEnd: null,
        });
        await TestBed.configureTestingModule({
            imports: [SubscriptionSettingsSectionComponent],
            providers: [
                provideNoopAnimations(),
                { provide: AuthService, useValue: { appRole } },
                { provide: BillingService, useValue: billing },
                { provide: SubscriptionStateService, useValue: subscription },
            ],
        }).compileComponents();
    });

    it('pokazuje plan, metodę i akcję anulowania dla aktywnej subskrypcji', () => {
        const fixture = createFixture();

        expect(fixture.nativeElement.textContent).toContain('Premium — miesięczny');
        expect(fixture.nativeElement.textContent).toContain('Karta');
        expect(fixture.nativeElement.textContent).toContain('Anuluj subskrypcję');
    });

    it('pokazuje komunikat bez planu, metody i akcji dla użytkownika bez subskrypcji', () => {
        appRole.set('user');
        subscription.snapshot.set({
            ...subscription.snapshot(),
            status: null,
            planId: null,
            paymentMethodType: null,
            autoRenew: null,
            currentPeriodEnd: null,
        });
        const fixture = createFixture();

        expect(fixture.nativeElement.textContent).toContain(
            'Nie masz aktywnej płatnej subskrypcji.',
        );
        expect(fixture.nativeElement.textContent).not.toContain('Plan Premium');
        expect(fixture.nativeElement.textContent).not.toContain('Metoda płatności');
        expect(fixture.nativeElement.textContent).not.toContain('Anuluj subskrypcję');
        expect(fixture.nativeElement.textContent).not.toContain('Wznów subskrypcję');
    });

    it('nie udostępnia anulowania ani wznowienia dla zaległej płatności', () => {
        subscription.snapshot.set({
            ...subscription.snapshot(),
            status: 'past_due',
            gracePeriodEnd: new Date('2027-01-04T00:00:00Z'),
        });
        const fixture = createFixture();

        expect(fixture.nativeElement.textContent).toContain('okresu łaski');
        expect(fixture.nativeElement.textContent).not.toContain('Anuluj subskrypcję');
        expect(fixture.nativeElement.textContent).not.toContain('Wznów subskrypcję');
    });

    it('pokazuje błąd mutacji bez fałszywego sukcesu', () => {
        billing.resumeSubscription.mockReturnValueOnce(
            throwError(() => ({ message: 'Błąd API', status: 409 })),
        );
        subscription.snapshot.set({
            ...subscription.snapshot(),
            status: 'canceled',
            autoRenew: false,
            currentPeriodEnd: new Date(Date.now() + 86_400_000),
        });
        const fixture = createFixture();
        const component = fixture.componentInstance;

        component.resume();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Błąd API');
        expect(fixture.nativeElement.textContent).not.toContain('Subskrypcja została wznowiona.');
    });

    function createFixture(): ComponentFixture<SubscriptionSettingsSectionComponent> {
        const fixture = TestBed.createComponent(SubscriptionSettingsSectionComponent);
        fixture.detectChanges();
        return fixture;
    }
});
