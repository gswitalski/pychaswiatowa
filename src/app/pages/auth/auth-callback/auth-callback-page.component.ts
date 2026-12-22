import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { PostAuthRedirectService } from '../../../core/services/post-auth-redirect.service';
import { ProfileSettingsApiService } from '../../../core/services/profile-settings-api.service';
import {
    isEmailConfirmationCallback,
    readAuthCallbackHashParams,
} from '../../../core/utils/auth-callback.util';

interface AuthCallbackState {
    isLoading: boolean;
    error: string | null;
}

@Component({
    selector: 'pych-auth-callback-page',
    standalone: true,
    imports: [MatCardModule, MatProgressSpinnerModule],
    templateUrl: './auth-callback-page.component.html',
    styleUrl: './auth-callback-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthCallbackPageComponent implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly authService = inject(AuthService);
    private readonly profileSettingsApi = inject(ProfileSettingsApiService);
    private readonly postAuthRedirect = inject(PostAuthRedirectService);

    state = signal<AuthCallbackState>({
        isLoading: true,
        error: null,
    });

    ngOnInit(): void {
        this.processCallback();
    }

    private async processCallback(): Promise<void> {
        const queryType = this.route.snapshot.queryParamMap.get('type');
        const hashParams = readAuthCallbackHashParams();
        if (isEmailConfirmationCallback(queryType, hashParams)) {
            await this.processEmailConfirmationCallback(hashParams);
            return;
        }

        await this.processOAuthCallback();
    }

    private async processEmailConfirmationCallback(
        hashParams: URLSearchParams,
    ): Promise<void> {
        try {
            const query = this.route.snapshot.queryParamMap;
            const errorCode = query.get('error_code') ?? hashParams.get('error_code');
            const errorDescription =
                query.get('error_description') ?? hashParams.get('error_description');
            const error = query.get('error') ?? hashParams.get('error');

            if (errorCode || errorDescription || error) {
                console.error('Auth callback error:', errorCode, errorDescription);
                this.redirectToEmailConfirmationError();
                return;
            }

            const code = query.get('code');
            if (code) {
                const result = await this.authService.exchangeCodeForSession(code);

                if (result.success) {
                    await this.handleEmailConfirmationSuccess();
                    return;
                }
            }

            const session = await this.authService.getSession();

            if (session.data.session) {
                await this.handleEmailConfirmationSuccess();
                return;
            }

            this.redirectToEmailConfirmationError();
        } catch {
            this.redirectToEmailConfirmationError();
        }
    }

    private async processOAuthCallback(): Promise<void> {
        const errorCode =
            this.route.snapshot.queryParamMap.get('error_code') ??
            this.route.snapshot.queryParamMap.get('error');
        const errorDescription = this.route.snapshot.queryParamMap.get('error_description');

        if (errorCode === 'access_denied') {
            this.redirectToOAuthError('access_denied');
            return;
        }

        if (errorCode || errorDescription) {
            this.redirectToOAuthError('oauth_error');
            return;
        }

        try {
            const code = this.route.snapshot.queryParamMap.get('code');
            if (code) {
                const result = await this.authService.exchangeCodeForSession(code);
                if (!result.success) {
                    this.redirectToOAuthError('timeout');
                    return;
                }

                await this.handleOAuthSuccess();
                return;
            }

            const session = await this.authService.getSession();
            if (!session.data.session) {
                this.redirectToOAuthError('oauth_error');
                return;
            }

            await this.handleOAuthSuccess();
        } catch {
            this.redirectToOAuthError('timeout');
        }
    }

    private async handleEmailConfirmationSuccess(): Promise<void> {
        await this.authService.signOut();
        this.router.navigate(['/email-confirmed']);
    }

    private async handleOAuthSuccess(): Promise<void> {
        try {
            const profile = await firstValueFrom(this.profileSettingsApi.getProfileSettings());
            if (!profile.username.trim()) {
                this.router.navigate(['/auth/complete-profile']);
                return;
            }

            const target = this.postAuthRedirect.consume() ?? '/dashboard';
            this.router.navigateByUrl(target);
        } catch {
            this.redirectToOAuthError('profile_error');
        }
    }

    private redirectToEmailConfirmationError(): void {
        this.router.navigate(['/email-confirmation-invalid']);
    }

    private redirectToOAuthError(
        error: 'access_denied' | 'oauth_error' | 'timeout' | 'profile_error',
    ): void {
        this.router.navigate(['/login'], { queryParams: { error } });
    }
}
