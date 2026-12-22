import { describe, expect, it } from 'vitest';
import {
    emailConfirmationCallbackUrl,
    isEmailConfirmationCallback,
    readAuthCallbackHashParams,
} from './auth-callback.util';

describe('auth-callback.util', () => {
    it('buduje adres callbacku potwierdzenia e-mail', () => {
        expect(emailConfirmationCallbackUrl('http://localhost:4200')).toBe(
            'http://localhost:4200/auth/callback?type=email',
        );
    });

    it('czyta parametry z fragmentu URL', () => {
        const hash = readAuthCallbackHashParams(
            '#error=access_denied&error_code=otp_expired&type=signup',
        );
        expect(hash.get('error_code')).toBe('otp_expired');
        expect(hash.get('type')).toBe('signup');
    });

    it('rozpoznaje flow e-mail po query, hash type=signup albo błędzie w hashu', () => {
        expect(isEmailConfirmationCallback('email', new URLSearchParams())).toBe(true);
        expect(isEmailConfirmationCallback(null, new URLSearchParams('type=signup'))).toBe(true);
        expect(
            isEmailConfirmationCallback(null, new URLSearchParams('error_code=otp_expired')),
        ).toBe(true);
        expect(isEmailConfirmationCallback(null, new URLSearchParams())).toBe(false);
    });
});
