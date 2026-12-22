/** Query `type=email` odróżnia powrót z linku aktywacyjnego od callbacku Google OAuth. */
export const EMAIL_CONFIRMATION_CALLBACK_PATH = '/auth/callback?type=email';

export function emailConfirmationCallbackUrl(
    origin: string = window.location.origin,
): string {
    return `${origin}${EMAIL_CONFIRMATION_CALLBACK_PATH}`;
}

/** Parametry z fragmentu URL (GoTrue dokleja tam tokeny implicit oraz błędy linku). */
export function readAuthCallbackHashParams(
    hash: string = window.location.hash,
): URLSearchParams {
    const raw = hash.startsWith('#') ? hash.slice(1) : hash;
    return new URLSearchParams(raw);
}

export function isEmailConfirmationCallback(
    queryType: string | null,
    hash: URLSearchParams = readAuthCallbackHashParams(),
): boolean {
    const type = queryType ?? hash.get('type');
    if (type === 'email' || type === 'signup') {
        return true;
    }

    return Boolean(hash.get('error') || hash.get('error_code') || hash.get('error_description'));
}
