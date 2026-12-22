import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Konfiguracja środowiska E2E.
 *
 * Wartości pochodzą ze zmiennych procesu, a gdy ich brak, z `.env.local` w
 * katalogu głównym (ten sam plik, którego używa weryfikacja w przeglądarce).
 * Haseł nie wypisujemy w logach ani w komunikatach błędów.
 */

export type Role = 'user' | 'premium' | 'admin';

export const ROLES: readonly Role[] = ['user', 'premium', 'admin'];

const ENV_KEYS: Record<Role, { email: string; password: string }> = {
    user: { email: 'TEST_USER_EMAIL', password: 'TEST_USER_PASSWORD' },
    premium: { email: 'TEST_PREMIUM_EMAIL', password: 'TEST_PREMIUM_PASSWORD' },
    admin: { email: 'TEST_ADMIN_EMAIL', password: 'TEST_ADMIN_PASSWORD' },
};

/** Jawnie lokalne, domyślne wartości Supabase CLI; produkcyjnych kluczy tu nie wpisujemy. */
const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54331';
const LOCAL_MAILPIT_URL = 'http://127.0.0.1:54334';

let loaded = false;

function parseEnvLine(line: string): [string, string] | null {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return null;
    const separator = trimmed.indexOf('=');
    if (separator < 1) return null;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed
        .slice(separator + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
    return [key, value];
}

/** Ładuje `.env.local` do `process.env` (bez nadpisywania istniejących wartości). */
export function loadLocalEnv(): void {
    if (loaded) return;
    loaded = true;

    const file = resolve(process.cwd(), '.env.local');
    if (!existsSync(file)) return;

    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const entry = parseEnvLine(line);
        if (!entry) continue;
        const [key, value] = entry;
        if (value && process.env[key] === undefined) {
            process.env[key] = value;
        }
    }
}

export interface Credentials {
    email: string;
    password: string;
}

/** Zwraca dane logowania roli albo `null`, gdy klucze w `.env.local` są puste. */
export function getCredentials(role: Role): Credentials | null {
    loadLocalEnv();
    const keys = ENV_KEYS[role];
    const email = process.env[keys.email];
    const password = process.env[keys.password];
    if (!email || !password) return null;
    return { email, password };
}

/** Nazwy kluczy wymaganych dla roli (do komunikatów o pominięciu testu). */
export function credentialKeys(role: Role): string {
    const keys = ENV_KEYS[role];
    return `${keys.email} / ${keys.password}`;
}

export function getSupabaseUrl(): string {
    loadLocalEnv();
    return process.env['E2E_SUPABASE_URL'] || LOCAL_SUPABASE_URL;
}

/**
 * Klucz publiczny (`anon`/`publishable`) lokalnego Supabase, potrzebny do logowania
 * z poziomu API. Domyślnie czytany z `environment.development.ts` (to ten sam klucz,
 * którego używa `ng serve`); `E2E_SUPABASE_ANON_KEY` ma pierwszeństwo.
 */
export function getSupabaseAnonKey(): string | null {
    loadLocalEnv();
    const fromEnv = process.env['E2E_SUPABASE_ANON_KEY'];
    if (fromEnv) return fromEnv;

    const file = resolve(process.cwd(), 'src', 'environments', 'environment.development.ts');
    if (!existsSync(file)) return null;
    const match = readFileSync(file, 'utf8').match(/anonKey:\s*['"]([^'"]+)['"]/);
    return match ? match[1] : null;
}

/** Klucz `service_role` — tylko lokalny stos; używany wyłącznie do tworzenia i sprzątania danych. */
export function getSupabaseServiceRoleKey(): string | null {
    loadLocalEnv();
    return process.env['E2E_SUPABASE_SERVICE_ROLE_KEY'] || null;
}

export function getBaseUrl(): string {
    loadLocalEnv();
    return process.env['BASE_URL'] || 'http://localhost:4200';
}

/** Lokalna skrzynka Mailpit; E2E czyta ją tylko z localhost. */
export function getMailpitUrl(): string {
    loadLocalEnv();
    return process.env['E2E_MAILPIT_URL'] || LOCAL_MAILPIT_URL;
}

/** Ścieżka pliku `storageState` dla roli (katalog jest w `.gitignore`). */
export function authStatePath(role: Role): string {
    return resolve(process.cwd(), 'e2e', '.auth', `${role}.json`);
}

export function hasAuthState(role: Role): boolean {
    return existsSync(authStatePath(role));
}
