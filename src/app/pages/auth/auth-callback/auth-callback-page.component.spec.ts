import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import type { ProfileSettingsDto } from '../../../../../shared/contracts/types';
import { AuthService } from '../../../core/services/auth.service';
import { PostAuthRedirectService } from '../../../core/services/post-auth-redirect.service';
import { ProfileSettingsApiService } from '../../../core/services/profile-settings-api.service';
import { AuthCallbackPageComponent } from './auth-callback-page.component';

interface CallbackComponentAccess {
    processCallback(): Promise<void>;
}

describe('AuthCallbackPageComponent', () => {
    let component: AuthCallbackPageComponent;
    let queryParams: Record<string, string> = {};
    let router: {
        navigate: ReturnType<typeof vi.fn>;
        navigateByUrl: ReturnType<typeof vi.fn>;
    };
    let authService: {
        exchangeCodeForSession: ReturnType<typeof vi.fn>;
        getSession: ReturnType<typeof vi.fn>;
        signOut: ReturnType<typeof vi.fn>;
    };
    let profileSettingsApi: {
        getProfileSettings: ReturnType<typeof vi.fn>;
    };
    let postAuthRedirect: {
        consume: ReturnType<typeof vi.fn>;
    };

    const profileWithoutUsername: ProfileSettingsDto = {
        id: 'user-1',
        email: 'test@example.com',
        username: '',
        marketing_consent: false,
        marketing_consent_updated_at: null,
        marketing_consent_text_version: null,
    };

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        queryParams = {};
        window.location.hash = '';
        router = { navigate: vi.fn(), navigateByUrl: vi.fn() };
        authService = {
            exchangeCodeForSession: vi.fn(),
            getSession: vi.fn(),
            signOut: vi.fn(),
        };
        profileSettingsApi = { getProfileSettings: vi.fn() };
        postAuthRedirect = { consume: vi.fn().mockReturnValue(null) };

        await TestBed.configureTestingModule({
            imports: [AuthCallbackPageComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            queryParamMap: {
                                get: (name: string) => convertToParamMap(queryParams).get(name),
                            },
                        },
                    },
                },
                { provide: Router, useValue: router },
                { provide: AuthService, useValue: authService },
                {
                    provide: ProfileSettingsApiService,
                    useValue: profileSettingsApi,
                },
                {
                    provide: PostAuthRedirectService,
                    useValue: postAuthRedirect,
                },
            ],
        }).compileComponents();

        component = TestBed.createComponent(AuthCallbackPageComponent).componentInstance;
    });

    it('powinien przekierować nowego użytkownika OAuth do uzupełnienia profilu', async () => {
        queryParams = { code: 'oauth-code' };
        authService.exchangeCodeForSession.mockResolvedValue({ success: true });
        profileSettingsApi.getProfileSettings.mockReturnValue(of(profileWithoutUsername));

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(router.navigate).toHaveBeenCalledWith(['/auth/complete-profile']);
    });

    it('powinien przekierować użytkownika z username do dashboardu', async () => {
        queryParams = { code: 'oauth-code' };
        authService.exchangeCodeForSession.mockResolvedValue({ success: true });
        profileSettingsApi.getProfileSettings.mockReturnValue(
            of({ ...profileWithoutUsername, username: 'test-user' }),
        );

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
    });

    it('powinien przekierować użytkownika OAuth na zapisany checkout', async () => {
        queryParams = { code: 'oauth-code' };
        authService.exchangeCodeForSession.mockResolvedValue({ success: true });
        profileSettingsApi.getProfileSettings.mockReturnValue(
            of({ ...profileWithoutUsername, username: 'test-user' }),
        );
        postAuthRedirect.consume.mockReturnValue('/checkout?plan=premium_yearly');

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(router.navigateByUrl).toHaveBeenCalledWith('/checkout?plan=premium_yearly');
    });

    it('powinien obsłużyć odmowę dostępu Google', async () => {
        queryParams = { error: 'access_denied' };

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { error: 'access_denied' },
        });
    });

    it('powinien przekierować na błąd profilu, gdy GET /profile się nie powiedzie', async () => {
        queryParams = { code: 'oauth-code' };
        authService.exchangeCodeForSession.mockResolvedValue({ success: true });
        profileSettingsApi.getProfileSettings.mockReturnValue(
            throwError(() => new Error('Profile unavailable')),
        );

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
            queryParams: { error: 'profile_error' },
        });
    });

    it('powinien zachować flow potwierdzania e-maila', async () => {
        queryParams = { type: 'email', code: 'email-code' };
        authService.exchangeCodeForSession.mockResolvedValue({ success: true });
        authService.signOut.mockResolvedValue(undefined);

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(authService.signOut).toHaveBeenCalledOnce();
        expect(router.navigate).toHaveBeenCalledWith(['/email-confirmed']);
    });

    it('powinien uznać hash type=signup za potwierdzenie e-maila', async () => {
        window.location.hash = '#type=signup';
        authService.getSession.mockResolvedValue({ data: { session: { access_token: 't' } } });
        authService.signOut.mockResolvedValue(undefined);

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(authService.signOut).toHaveBeenCalledOnce();
        expect(router.navigate).toHaveBeenCalledWith(['/email-confirmed']);
        expect(profileSettingsApi.getProfileSettings).not.toHaveBeenCalled();
    });

    it('powinien skierować nieważny link z błędem w hashu na stronę błędu', async () => {
        queryParams = { type: 'email' };
        window.location.hash =
            '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid';

        await (component as unknown as CallbackComponentAccess).processCallback();

        expect(router.navigate).toHaveBeenCalledWith(['/email-confirmation-invalid']);
        expect(profileSettingsApi.getProfileSettings).not.toHaveBeenCalled();
    });
});
