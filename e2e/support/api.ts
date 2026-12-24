import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
    credentialKeys,
    getCredentials,
    getSupabaseAnonKey,
    getSupabaseServiceRoleKey,
    getSupabaseUrl,
    type Role,
} from './env';
import { confirmSignupFromMailbox } from './mailpit';

/**
 * Pomocnicy API do przygotowania i sprzątania danych testowych.
 *
 * - `ApiClient` wywołuje Edge Functions jako użytkownik danej roli (JWT z logowania).
 *   Dane testowe tworzymy przez API aplikacji, nie przez SQL, więc przechodzą przez
 *   tę samą walidację i RLS co prawdziwy użytkownik.
 * - `AdminClient` używa klucza `service_role` wyłącznie lokalnie, do tworzenia i usuwania
 *   tymczasowych kont. Aplikacja frontendowa nigdy nie dostaje tego klucza.
 */

export class MissingConfigError extends Error {}

export interface ApiResponse<T> {
    status: number;
    body: T;
}

export class ApiClient {
    private constructor(
        private readonly baseUrl: string,
        private readonly anonKey: string,
        private readonly accessToken: string,
    ) {}

    static async forRole(role: Role): Promise<ApiClient> {
        const credentials = getCredentials(role);
        if (!credentials) {
            throw new MissingConfigError(`Brak danych logowania roli ${role} (${credentialKeys(role)}).`);
        }
        return ApiClient.forCredentials(credentials.email, credentials.password);
    }

    static async forCredentials(email: string, password: string): Promise<ApiClient> {
        const url = getSupabaseUrl();
        const anonKey = getSupabaseAnonKey();
        if (!anonKey) {
            throw new MissingConfigError('Brak klucza anon (E2E_SUPABASE_ANON_KEY lub environment.development.ts).');
        }
        const client = createClient(url, anonKey, { auth: { persistSession: false } });
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error || !data.session) {
            throw new Error(`Logowanie API nie powiodło się: ${error?.message ?? 'brak sesji'}`);
        }
        return new ApiClient(url, anonKey, data.session.access_token);
    }

    async request<T = unknown>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
        const response = await fetch(`${this.baseUrl}/functions/v1/${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
                apikey: this.anonKey,
                'Content-Type': 'application/json',
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        if (!text) return { status: response.status, body: null as T };
        try {
            return { status: response.status, body: JSON.parse(text) as T };
        } catch {
            return { status: response.status, body: text as T };
        }
    }
}

/**
 * Rejestruje konto przez publiczne API Auth. Przy włączonych potwierdzeniach
 * aktywuje je linkiem z lokalnego Mailpit. Nie wymaga klucza `service_role`;
 * rola to zawsze `user`. Sprzątanie konta wymaga `AdminClient` — bez klucza
 * konto zostaje w lokalnej bazie.
 */
export async function signUpUser(email: string, password: string): Promise<string> {
    const anonKey = getSupabaseAnonKey();
    if (!anonKey) {
        throw new MissingConfigError('Brak klucza anon (E2E_SUPABASE_ANON_KEY lub environment.development.ts).');
    }
    const client = createClient(getSupabaseUrl(), anonKey, { auth: { persistSession: false } });
    const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { username: email.split('@')[0], marketing_consent_accepted: false } },
    });
    if (error || !data.user) {
        throw new Error(`Rejestracja konta testowego nie powiodła się: ${error?.message ?? 'brak użytkownika'}`);
    }
    if (!data.session) {
        await confirmSignupFromMailbox(email);
    }
    return data.user.id;
}

export class AdminClient {
    readonly client: SupabaseClient;

    private constructor(client: SupabaseClient) {
        this.client = client;
    }

    static create(): AdminClient {
        const key = getSupabaseServiceRoleKey();
        if (!key) {
            throw new MissingConfigError(
                'Brak E2E_SUPABASE_SERVICE_ROLE_KEY (lokalnie: `supabase status -o env`, klucz SERVICE_ROLE_KEY).',
            );
        }
        const url = getSupabaseUrl();
        if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
            throw new MissingConfigError(`AdminClient działa tylko na lokalnym Supabase, a adres to ${url}.`);
        }
        return new AdminClient(createClient(url, key, { auth: { persistSession: false } }));
    }

    async createUser(email: string, password: string, appRole: Role = 'user'): Promise<string> {
        const { data, error } = await this.client.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { username: email.split('@')[0], marketing_consent_accepted: false },
            app_metadata: { app_role: appRole },
        });
        if (error || !data.user) {
            throw new Error(`Nie udało się utworzyć konta testowego: ${error?.message ?? 'brak użytkownika'}`);
        }
        return data.user.id;
    }

    async deleteUser(userId: string): Promise<void> {
        const { error } = await this.client.auth.admin.deleteUser(userId);
        if (error) {
            console.warn(`[e2e] Nie udało się usunąć konta ${userId}: ${error.message}`);
        }
    }
}
