import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';
import { AuthResponse, User, Session } from '@supabase/supabase-js';
import { MeDto, SignUpRequestDto } from '../../../../shared/contracts/types';
import { AiCreditsService } from './ai-credits.service';
import { MeApiService } from './me-api.service';
import { SubscriptionStateService } from './subscription-state.service';
import { of, Subject, throwError } from 'rxjs';
import { CurrentUserStateService } from './current-user-state.service';

interface MockSupabaseService {
    auth: {
        signUp: ReturnType<typeof vi.fn>;
        signInWithPassword: ReturnType<typeof vi.fn>;
        signInWithOAuth: ReturnType<typeof vi.fn>;
        signOut: ReturnType<typeof vi.fn>;
        getSession: ReturnType<typeof vi.fn>;
        getUser: ReturnType<typeof vi.fn>;
        refreshSession: ReturnType<typeof vi.fn>;
        onAuthStateChange: ReturnType<typeof vi.fn>;
    };
}

describe('AuthService', () => {
    let service: AuthService;
    let mockSupabaseService: MockSupabaseService;
    let mockAiCreditsService: {
        bootstrapFromMeResponse: ReturnType<typeof vi.fn>;
        refreshCredits: ReturnType<typeof vi.fn>;
    };
    let mockMeApiService: {
        getMe: ReturnType<typeof vi.fn>;
    };
    let mockSubscriptionStateService: {
        applyMe: ReturnType<typeof vi.fn>;
        reset: ReturnType<typeof vi.fn>;
    };
    let mockCurrentUserStateService: {
        switchUser: ReturnType<typeof vi.fn>;
        applyMe: ReturnType<typeof vi.fn>;
    };

    // Inicjalizacja środowiska testowego Angular
    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    beforeEach(async () => {
        // Przygotowanie mocka SupabaseService
        mockSupabaseService = {
            auth: {
                signUp: vi.fn(),
                signInWithPassword: vi.fn(),
                signInWithOAuth: vi.fn(),
                signOut: vi.fn(),
                getSession: vi.fn(),
                getUser: vi.fn(),
                refreshSession: vi.fn(),
                onAuthStateChange: vi.fn(),
            },
        };
        mockAiCreditsService = {
            bootstrapFromMeResponse: vi.fn(),
            refreshCredits: vi.fn(),
        };
        mockMeApiService = {
            getMe: vi.fn(),
        };
        mockSubscriptionStateService = {
            applyMe: vi.fn(),
            reset: vi.fn(),
        };
        mockCurrentUserStateService = {
            switchUser: vi.fn(),
            applyMe: vi.fn(),
        };

        // Konfiguracja TestBed
        await TestBed.configureTestingModule({
            providers: [
                AuthService,
                { provide: SupabaseService, useValue: mockSupabaseService },
                { provide: AiCreditsService, useValue: mockAiCreditsService },
                { provide: MeApiService, useValue: mockMeApiService },
                {
                    provide: SubscriptionStateService,
                    useValue: mockSubscriptionStateService,
                },
                {
                    provide: CurrentUserStateService,
                    useValue: mockCurrentUserStateService,
                },
            ],
        }).compileComponents();

        service = TestBed.inject(AuthService);
        vi.clearAllMocks();
    });

    describe('signUp()', () => {
        it('powinien zarejestrować użytkownika z poprawnymi danymi', async () => {
            // Arrange
            const credentials: SignUpRequestDto = {
                email: 'test@example.com',
                password: 'password123',
                username: 'Test User',
                marketing_consent: {
                    accepted: true,
                    text_version: 'marketing-consent-pl-v1',
                },
            };

            const mockAuthResponse: AuthResponse = {
                data: {
                    user: { id: '123', email: 'test@example.com' } as User,
                    session: { access_token: 'token' } as Session,
                },
                error: null,
            };

            mockSupabaseService.auth.signUp.mockResolvedValue(mockAuthResponse);

            // Act
            const result = await service.signUp(credentials);

            // Assert
            expect(result).toEqual(mockAuthResponse);
            expect(mockSupabaseService.auth.signUp).toHaveBeenCalledWith({
                email: credentials.email,
                password: credentials.password,
                options: {
                    data: {
                        username: credentials.username,
                        marketing_consent_accepted: credentials.marketing_consent.accepted,
                        marketing_consent_text_version: credentials.marketing_consent.text_version,
                    },
                    emailRedirectTo: undefined,
                },
            });
            expect(mockSupabaseService.auth.signUp).toHaveBeenCalledTimes(1);
        });

        it('powinien rzucić błąd gdy rejestracja się nie powiedzie', async () => {
            // Arrange
            const credentials: SignUpRequestDto = {
                email: 'test@example.com',
                password: 'password123',
                username: 'Test User',
                marketing_consent: {
                    accepted: false,
                    text_version: null,
                },
            };

            const mockError = { message: 'User already exists' };
            mockSupabaseService.auth.signUp.mockResolvedValue({
                data: { user: null, session: null },
                error: mockError,
            });

            // Act & Assert
            await expect(service.signUp(credentials)).rejects.toEqual(mockError);
        });
    });

    describe('signIn()', () => {
        it('powinien zalogować użytkownika z poprawnymi danymi', async () => {
            // Arrange
            const email = 'test@example.com';
            const password = 'password123';

            const mockAuthResponse: AuthResponse = {
                data: {
                    user: { id: '123', email } as User,
                    session: { access_token: 'token' } as Session,
                },
                error: null,
            };

            mockSupabaseService.auth.signInWithPassword.mockResolvedValue(mockAuthResponse);

            // Act
            const result = await service.signIn(email, password);

            // Assert
            expect(result).toEqual(mockAuthResponse);
            expect(mockSupabaseService.auth.signInWithPassword).toHaveBeenCalledWith({
                email,
                password,
            });
        });

        it('powinien rzucić błąd gdy logowanie się nie powiedzie', async () => {
            // Arrange
            const email = 'test@example.com';
            const password = 'wrongpassword';

            const mockError = { message: 'Invalid credentials' };
            mockSupabaseService.auth.signInWithPassword.mockResolvedValue({
                data: { user: null, session: null },
                error: mockError,
            });

            // Act & Assert
            await expect(service.signIn(email, password)).rejects.toEqual(mockError);
        });
    });

    describe('signOut()', () => {
        it('powinien wylogować użytkownika poprawnie', async () => {
            // Arrange
            mockSupabaseService.auth.signOut.mockResolvedValue({ error: null });

            // Act
            await service.signOut();

            // Assert
            expect(mockSupabaseService.auth.signOut).toHaveBeenCalledTimes(1);
        });

        it('powinien rzucić błąd gdy wylogowanie się nie powiedzie', async () => {
            // Arrange
            const mockError = { message: 'Session expired' };
            mockSupabaseService.auth.signOut.mockResolvedValue({ error: mockError });

            // Act & Assert
            await expect(service.signOut()).rejects.toEqual(mockError);
        });
    });

    describe('signInWithGoogle()', () => {
        it('powinien rozpocząć logowanie Google z poprawną konfiguracją OAuth', async () => {
            mockSupabaseService.auth.signInWithOAuth.mockResolvedValue({
                data: { provider: 'google', url: 'https://accounts.google.com' },
                error: null,
            });

            await service.signInWithGoogle();

            expect(mockSupabaseService.auth.signInWithOAuth).toHaveBeenCalledWith({
                provider: 'google',
                options: {
                    redirectTo: `${window.location.origin}/auth/callback`,
                    queryParams: {
                        access_type: 'offline',
                        prompt: 'select_account',
                    },
                },
            });
        });

        it('powinien rzucić błąd zwrócony przez OAuth', async () => {
            const error = { message: 'Google provider is disabled' };
            mockSupabaseService.auth.signInWithOAuth.mockResolvedValue({
                data: { provider: 'google', url: null },
                error,
            });

            await expect(service.signInWithGoogle()).rejects.toEqual(error);
        });
    });

    describe('getSession()', () => {
        it('powinien zwrócić sesję użytkownika', async () => {
            // Arrange
            const mockSession = {
                data: {
                    session: { access_token: 'token' } as Session,
                },
                error: null,
            };

            mockSupabaseService.auth.getSession.mockResolvedValue(mockSession);

            // Act
            const result = await service.getSession();

            // Assert
            expect(result).toEqual(mockSession);
            expect(mockSupabaseService.auth.getSession).toHaveBeenCalledTimes(1);
        });
    });

    describe('refreshSession()', () => {
        it('powinien odświeżyć sesję', async () => {
            mockSupabaseService.auth.refreshSession.mockResolvedValue({
                data: { user: null, session: null },
                error: null,
            });

            await service.refreshSession();

            expect(mockSupabaseService.auth.refreshSession).toHaveBeenCalledTimes(1);
        });

        it('powinien rzucić błąd odświeżenia sesji', async () => {
            const error = { message: 'Refresh token expired' };
            mockSupabaseService.auth.refreshSession.mockResolvedValue({
                data: { user: null, session: null },
                error,
            });

            await expect(service.refreshSession()).rejects.toEqual(error);
        });
    });

    describe('initAuthState()', () => {
        it('powinien zasilić kredyty i stan subskrypcji odpowiedzią GET /me', async () => {
            const me: MeDto = {
                id: 'user-1',
                username: 'test-user',
                app_role: 'premium',
                ai_credits: {
                    draft_remaining: 10,
                    image_remaining: 5,
                    limit_type: 'monthly',
                    next_reset_at: '2026-10-01T00:00:00Z',
                },
                subscription_status: 'active',
                subscription_plan_id: 'premium_yearly',
                current_period_end: '2027-09-30T00:00:00Z',
                auto_renew: true,
                trial_ends_at: null,
                payment_method_type: 'card',
                grace_period_end: null,
            };
            const payload = btoa(JSON.stringify({ app_role: 'premium' }));
            const session = {
                access_token: `header.${payload}.signature`,
                user: { id: 'user-1' },
            } as Session;

            mockSupabaseService.auth.getSession.mockResolvedValue({
                data: { session },
                error: null,
            });
            mockSupabaseService.auth.getUser.mockResolvedValue({
                data: { user: session.user },
                error: null,
            });
            mockSupabaseService.auth.onAuthStateChange.mockReturnValue({
                data: { subscription: { unsubscribe: vi.fn() } },
            });
            mockMeApiService.getMe.mockReturnValue(of(me));

            await service.initAuthState();

            expect(service.isAuthenticated()).toBe(true);
            expect(service.userId()).toBe('user-1');
            expect(service.appRole()).toBe('premium');
            expect(mockSubscriptionStateService.reset).toHaveBeenCalledTimes(1);
            expect(mockSubscriptionStateService.applyMe).toHaveBeenCalledWith(me);
            expect(mockCurrentUserStateService.switchUser).toHaveBeenCalledWith('user-1');
            expect(mockCurrentUserStateService.applyMe).toHaveBeenCalledWith(me);
            expect(mockAiCreditsService.bootstrapFromMeResponse).toHaveBeenLastCalledWith(
                me.ai_credits,
            );
            expect(mockAiCreditsService.refreshCredits).toHaveBeenCalledTimes(1);

            const authChangeCallback =
                mockSupabaseService.auth.onAuthStateChange.mock.calls[0][0] as (
                    event: string,
                    currentSession: Session | null,
                ) => void;
            authChangeCallback('INITIAL_SESSION', session);

            expect(mockMeApiService.getMe).toHaveBeenCalledOnce();
        });

        it('powinien usunąć nieprawidłową sesję bez wywołania GET /me', async () => {
            const session = {
                access_token: 'expired-token',
                user: { id: 'user-1' },
            } as Session;

            mockSupabaseService.auth.getSession.mockResolvedValue({
                data: { session },
                error: null,
            });
            mockSupabaseService.auth.getUser.mockResolvedValue({
                data: { user: null },
                error: { message: 'Invalid JWT' },
            });
            mockSupabaseService.auth.signOut.mockResolvedValue({ error: null });
            mockSupabaseService.auth.onAuthStateChange.mockReturnValue({
                data: { subscription: { unsubscribe: vi.fn() } },
            });

            await service.initAuthState();

            expect(service.isAuthenticated()).toBe(false);
            expect(mockSupabaseService.auth.signOut).toHaveBeenCalledWith({
                scope: 'local',
            });
            expect(mockMeApiService.getMe).not.toHaveBeenCalled();
            expect(mockCurrentUserStateService.switchUser).toHaveBeenCalledWith(null);
            expect(mockCurrentUserStateService.applyMe).not.toHaveBeenCalled();
        });

        it('nie czyści nazwy ani nie stosuje odpowiedzi po błędzie GET /me', async () => {
            const session = {
                access_token: 'header.e30=.signature',
                user: { id: 'user-1' },
            } as Session;
            mockSupabaseService.auth.getSession.mockResolvedValue({
                data: { session },
                error: null,
            });
            mockSupabaseService.auth.getUser.mockResolvedValue({
                data: { user: session.user },
                error: null,
            });
            mockSupabaseService.auth.onAuthStateChange.mockReturnValue({
                data: { subscription: { unsubscribe: vi.fn() } },
            });
            mockMeApiService.getMe.mockReturnValue(
                throwError(() => ({ status: 500, message: 'GET /me failed' })),
            );
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

            await service.initAuthState();

            expect(mockCurrentUserStateService.switchUser).toHaveBeenCalledWith('user-1');
            expect(mockCurrentUserStateService.applyMe).not.toHaveBeenCalled();
            expect(consoleError).toHaveBeenCalled();
            consoleError.mockRestore();
        });

        it('przy zmianie użytkownika ignoruje spóźnioną odpowiedź poprzedniego GET /me', async () => {
            const responseA = new Subject<MeDto>();
            const responseB = new Subject<MeDto>();
            const sessionA = {
                access_token: 'header.e30=.signature',
                user: { id: 'user-a' },
            } as Session;
            const sessionB = {
                access_token: 'header.e30=.signature',
                user: { id: 'user-b' },
            } as Session;
            const meA: MeDto = {
                id: 'user-a',
                username: 'A',
                app_role: 'user',
                ai_credits: null,
                subscription_status: 'none',
                subscription_plan_id: null,
                current_period_end: null,
                auto_renew: false,
                trial_ends_at: null,
                payment_method_type: null,
                grace_period_end: null,
            };
            const meB: MeDto = { ...meA, id: 'user-b', username: 'B' };

            mockSupabaseService.auth.getSession.mockResolvedValue({
                data: { session: null },
                error: null,
            });
            mockSupabaseService.auth.onAuthStateChange.mockReturnValue({
                data: { subscription: { unsubscribe: vi.fn() } },
            });
            mockMeApiService.getMe
                .mockReturnValueOnce(responseA)
                .mockReturnValueOnce(responseB);

            await service.initAuthState();
            const authChangeCallback =
                mockSupabaseService.auth.onAuthStateChange.mock.calls[0][0] as (
                    event: string,
                    currentSession: Session | null,
                ) => void;

            authChangeCallback('SIGNED_IN', sessionA);
            authChangeCallback('SIGNED_IN', sessionB);
            responseB.next(meB);
            responseB.complete();
            responseA.next(meA);
            responseA.complete();
            await Promise.resolve();

            expect(mockCurrentUserStateService.applyMe).toHaveBeenCalledTimes(1);
            expect(mockCurrentUserStateService.applyMe).toHaveBeenCalledWith(meB);
        });
    });
});
